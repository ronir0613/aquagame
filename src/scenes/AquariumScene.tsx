import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import { OrbitControls } from '@react-three/drei';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';
import { DECORATION_MAP, TANK_SIZE_MAP } from '../data/decorations';
import { CAMERA_PRESET_MAP } from '../data/gameplay';
import { useGameStore } from '../store/gameStore';
import { worldEffects } from '../systems/EffectsSystem';
import { feedingSystem } from '../systems/FeedingSystem';
import { createSampledDayNight, sampleDayNightInto } from '../utils/dayNight';
import {
  applyTerrainBrush,
  clampPlacementPosition,
  groundHeightAt,
  TANK_HEIGHT,
  WATER_SURFACE_Y,
} from '../utils/terrain';
import { detectSoftwareGl, isWebGLAvailable } from '../utils/webgl';
import { DecorationsLayer } from '../components/aquarium/DecorationsLayer';
import { FishSchool } from '../components/aquarium/FishSchool';
import { FoodParticles } from '../components/aquarium/FoodParticles';
import { RoomCompanions } from '../components/aquarium/RoomCompanions';
import { RoomEnvironment as HomeRoomEnvironment } from '../components/aquarium/RoomEnvironment';
import { TankEnvironment } from '../components/aquarium/TankEnvironment';
import { WorldEffects } from '../components/aquarium/WorldEffects';

const _targetVec = new THREE.Vector3();
const _camGoalVec = new THREE.Vector3();
const _daySample = createSampledDayNight();
const _lampOverride = new THREE.Color();

function StudioEnvironment({ intensity }: { intensity: number }) {
  const { gl, scene } = useThree();

  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const envTarget = pmrem.fromScene(room, 0.04);
    scene.environment = envTarget.texture;
    scene.environmentIntensity = intensity;
    room.dispose();
    pmrem.dispose();

    return () => {
      scene.environment = null;
      envTarget.dispose();
    };
  }, [gl, scene]);

  useEffect(() => {
    scene.environmentIntensity = intensity;
  }, [scene, intensity]);

  return null;
}

function SceneRig({
  lowQuality,
  isSoftwareGl,
}: {
  lowQuality: boolean;
  isSoftwareGl: boolean;
}) {
  const interactionMode = useGameStore((s) => s.interactionMode);
  const placingType = useGameStore((s) => s.placingDecorationType);
  const movingDecorationId = useGameStore((s) => s.movingDecorationId);
  const decorations = useGameStore((s) => s.decorations);
  const lightingMood = useGameStore((s) => s.settings.lightingMood);
  const cameraPreset = useGameStore((s) => s.cameraPreset);
  const cameraTriggerTick = useGameStore((s) => s.cameraTriggerTick);
  const followFishId = useGameStore((s) => s.followFishId);
  const photoRequestTick = useGameStore((s) => s.photoRequestTick);
  const photoScale = useGameStore((s) => s.photoScale);
  const tankSize = useGameStore((s) => s.customization.tankSize);
  const sizeDef = TANK_SIZE_MAP[tankSize] ?? TANK_SIZE_MAP.standard;
  const tankWidth = sizeDef.width;
  const tankDepth = sizeDef.depth;
  const halfW = tankWidth / 2;
  const halfD = tankDepth / 2;
  const distScale = tankWidth / 8.4;

  const consumeFoodDrop = useGameStore((s) => s.consumeFoodDrop);
  const confirmPlacement = useGameStore((s) => s.confirmPlacement);
  const commitCustomTerrain = useGameStore((s) => s.commitCustomTerrain);
  const selectFish = useGameStore((s) => s.selectFish);
  const pushToast = useGameStore((s) => s.pushToast);

  const controlsRef = useRef<OrbitControlsImpl>(null);
  const bgRef = useRef<THREE.Color>(null);
  const fogRef = useRef<THREE.Fog>(null);
  const hemiLightRef = useRef<THREE.HemisphereLight>(null);
  const keyLightRef = useRef<THREE.DirectionalLight>(null);
  const fillLightRef = useRef<THREE.DirectionalLight>(null);
  const backPointRef = useRef<THREE.PointLight>(null);
  const lampPointRef = useRef<THREE.PointLight>(null);
  const sculptBrushRef = useRef<THREE.Mesh>(null);
  const sculptingRef = useRef(false);
  const sculptPointRef = useRef<{ x: number; z: number } | null>(null);
  const flattenTargetYRef = useRef<number | undefined>(undefined);
  const sculptDirtyRef = useRef(false);
  const transitioningRef = useRef(false);
  const prevPhotoTickRef = useRef(photoRequestTick);
  const [ghostPos, setGhostPos] = useState<{ x: number; z: number; valid: boolean } | null>(null);
  const { size, camera, gl, scene } = useThree();

  // High-resolution lossless PNG snapshot exporter (1x / 2x HD / 4K)
  useEffect(() => {
    if (photoRequestTick === prevPhotoTickRef.current) return;
    prevPhotoTickRef.current = photoRequestTick;
    const prevPixelRatio = gl.getPixelRatio();
    try {
      const targetScale = photoScale === 4 ? Math.min(3.5, Math.max(prevPixelRatio, 3)) : photoScale === 2 ? Math.max(prevPixelRatio, 2) : prevPixelRatio;
      const maxDim = Math.max(size.width * targetScale, size.height * targetScale);
      const safeScale = maxDim > 4096 ? (4096 / Math.max(size.width, size.height)) : targetScale;
      gl.setPixelRatio(safeScale);
      gl.setSize(size.width, size.height, false);
      gl.render(scene, camera);
      const dataUrl = gl.domElement.toDataURL('image/png');
      const link = document.createElement('a');
      const resLabel = photoScale === 4 ? '4k' : photoScale === 2 ? 'hd' : 'std';
      link.download = `fish-out-${lightingMood}-${resLabel}-${Date.now()}.png`;
      link.href = dataUrl;
      link.click();
      pushToast(
        `${resLabel.toUpperCase()} Snapshot saved`,
        `${Math.round(size.width * safeScale)}×${Math.round(size.height * safeScale)} PNG downloaded.`,
        'success'
      );
    } catch {
      pushToast('Snapshot unavailable', 'Try 1× or 2× HD resolution on this device.', 'warning');
    } finally {
      gl.setPixelRatio(prevPixelRatio);
      gl.setSize(size.width, size.height, false);
    }
  }, [photoRequestTick, photoScale, gl, scene, camera, size.width, size.height, lightingMood, pushToast]);

  // Smooth camera preset transition trigger
  useEffect(() => {
    transitioningRef.current = true;
  }, [cameraPreset, cameraTriggerTick]);

  // Responsive framing on orientation/viewport or tank size change
  useEffect(() => {
    const isPortrait = size.height > size.width;
    if (cameraPreset === 'front' && !followFishId) {
      const baseZ = isPortrait ? 16.2 : 13.0;
      camera.position.set(-0.2, 1.35 + (distScale - 1) * 0.9, Math.min(22.5, baseZ * distScale));
      camera.updateProjectionMatrix();
      if (controlsRef.current) {
        controlsRef.current.target.set(-0.15, -0.22, 0);
        controlsRef.current.update();
      }
    }
  }, [size.width, size.height, camera, cameraPreset, followFishId, distScale]);

  useEffect(() => {
    if (interactionMode !== 'decorate' || !placingType) {
      setGhostPos(null);
    }
    if (interactionMode !== 'sculpt') {
      sculptingRef.current = false;
      sculptPointRef.current = null;
      flattenTargetYRef.current = undefined;
      if (sculptBrushRef.current) sculptBrushRef.current.visible = false;
    }
  }, [interactionMode, placingType]);

  // Ensure sculpt strokes commit cleanly if pointer is released outside canvas
  useEffect(() => {
    const onGlobalUp = () => {
      if (sculptingRef.current) {
        sculptingRef.current = false;
        flattenTargetYRef.current = undefined;
        if (sculptDirtyRef.current) {
          sculptDirtyRef.current = false;
          commitCustomTerrain();
        }
      }
    };
    window.addEventListener('pointerup', onGlobalUp);
    window.addEventListener('pointercancel', onGlobalUp);
    return () => {
      window.removeEventListener('pointerup', onGlobalUp);
      window.removeEventListener('pointercancel', onGlobalUp);
    };
  }, [commitCustomTerrain]);

  const checkPlacementValid = useMemo(() => {
    return (x: number, z: number) => {
      if (!placingType) return false;
      const def = DECORATION_MAP[placingType];
      if (!def) return false;
      const clamped = clampPlacementPosition(x, z, def.footprintRadius);
      const blocked = decorations.some((other) => {
        if (other.id === movingDecorationId) return false;
        const otherDef = DECORATION_MAP[other.typeId];
        if (!otherDef) return false;
        const minDist = (def.footprintRadius + otherDef.footprintRadius) * 0.56;
        return Math.hypot(clamped.x - other.x, clamped.z - other.z) < minDist;
      });
      return !blocked;
    };
  }, [placingType, decorations, movingDecorationId]);

  const handleFeedTap = (e: ThreeEvent<PointerEvent>) => {
    if (interactionMode !== 'feed') return;
    e.stopPropagation();
    const foodType = useGameStore.getState().selectedFoodType;
    const ok = consumeFoodDrop(foodType);
    if (!ok) return;
    const x = THREE.MathUtils.clamp(e.point.x, -halfW + 0.5, halfW - 0.5);
    const z = THREE.MathUtils.clamp(e.point.z, -halfD + 0.5, halfD - 0.5);
    feedingSystem.dropFoodBurst(x, z, 4, foodType);
  };

  const handleDecorMove = (e: ThreeEvent<PointerEvent>) => {
    if (interactionMode !== 'decorate' || !placingType) return;
    e.stopPropagation();
    const def = DECORATION_MAP[placingType];
    if (!def) return;
    const clamped = clampPlacementPosition(e.point.x, e.point.z, def.footprintRadius);
    setGhostPos({
      x: clamped.x,
      z: clamped.z,
      valid: checkPlacementValid(clamped.x, clamped.z),
    });
  };

  const handleDecorClick = (e: ThreeEvent<PointerEvent>) => {
    if (interactionMode !== 'decorate' || !placingType) return;
    e.stopPropagation();
    const def = DECORATION_MAP[placingType];
    if (!def) return;
    const clamped = clampPlacementPosition(e.point.x, e.point.z, def.footprintRadius);
    if (!checkPlacementValid(clamped.x, clamped.z)) {
      pushToast('Space occupied', 'Move to an open patch of sand.', 'warning');
      return;
    }
    confirmPlacement(clamped.x, clamped.z);
    setGhostPos(null);
  };

  const applySculptPoint = (x: number, z: number, strengthMult = 1) => {
    const storeState = useGameStore.getState();
    const changed = applyTerrainBrush(
      x,
      z,
      storeState.terrainBrush,
      storeState.terrainBrushSize,
      0.065 * strengthMult,
      flattenTargetYRef.current
    );
    if (changed) {
      sculptDirtyRef.current = true;
    }
  };

  const handleSculptDown = (e: ThreeEvent<PointerEvent>) => {
    if (interactionMode !== 'sculpt') return;
    e.stopPropagation();
    const x = THREE.MathUtils.clamp(e.point.x, -halfW + 0.12, halfW - 0.12);
    const z = THREE.MathUtils.clamp(e.point.z, -halfD + 0.12, halfD - 0.12);
    sculptingRef.current = true;
    sculptPointRef.current = { x, z };
    flattenTargetYRef.current = groundHeightAt(x, z);
    applySculptPoint(x, z, 1.15);
  };

  const handleSculptMove = (e: ThreeEvent<PointerEvent>) => {
    if (interactionMode !== 'sculpt') return;
    e.stopPropagation();
    const x = THREE.MathUtils.clamp(e.point.x, -halfW + 0.12, halfW - 0.12);
    const z = THREE.MathUtils.clamp(e.point.z, -halfD + 0.12, halfD - 0.12);
    sculptPointRef.current = { x, z };
    if (sculptingRef.current) {
      applySculptPoint(x, z, 0.72);
    }
  };

  const handleSculptUp = () => {
    sculptingRef.current = false;
    flattenTargetYRef.current = undefined;
    if (sculptDirtyRef.current) {
      sculptDirtyRef.current = false;
      commitCustomTerrain();
    }
  };

  // Smooth continuous 24h day/night lighting + camera preset transitions & Follow-Fish cam
  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const storeState = useGameStore.getState();
    sampleDayNightInto(storeState.settings.timeOfDay, _daySample);
    const nf = _daySample.nightFactor;
    const lampStyle = storeState.customization.lampStyle;

    if (bgRef.current) {
      bgRef.current.copy(_daySample.bgColor);
    }
    if (fogRef.current) {
      fogRef.current.color.copy(_daySample.bgColor);
    }
    scene.environmentIntensity = _daySample.envIntensity;
    gl.toneMappingExposure = _daySample.exposure;

    if (hemiLightRef.current) {
      hemiLightRef.current.color.copy(_daySample.hemiSky);
      hemiLightRef.current.groundColor.copy(_daySample.hemiGround);
      hemiLightRef.current.intensity = _daySample.hemiIntensity;
    }
    if (keyLightRef.current) {
      keyLightRef.current.position.set(
        _daySample.keyPos[0] + Math.sin(t * 0.25) * 0.32,
        _daySample.keyPos[1],
        _daySample.keyPos[2]
      );
      keyLightRef.current.color.copy(_daySample.keyColor);
      keyLightRef.current.intensity = _daySample.keyIntensity;
    }
    if (fillLightRef.current) {
      fillLightRef.current.color.copy(_daySample.fillColor);
      fillLightRef.current.intensity = _daySample.fillIntensity;
    }
    if (backPointRef.current) {
      backPointRef.current.color.copy(_daySample.causticColor);
      backPointRef.current.intensity = THREE.MathUtils.lerp(1.1, 1.9, nf);
    }
    if (lampPointRef.current) {
      if (lampStyle === 'planted_spectrum') _lampOverride.set('#f2c0ea');
      else if (lampStyle === 'lunar_blue') _lampOverride.set('#78c4ff');
      else if (lampStyle === 'warm_pendant') _lampOverride.set('#ffd48c');
      else _lampOverride.copy(_daySample.lampColor);
      lampPointRef.current.color.copy(_lampOverride);
      lampPointRef.current.intensity = THREE.MathUtils.lerp(3.2, 2.35, nf);
    }

    // Continuous smooth sculpting while holding cursor/finger in place + glowing brush contour ring
    if (storeState.interactionMode === 'sculpt') {
      const sp = sculptPointRef.current;
      if (sculptingRef.current && sp) {
        applySculptPoint(sp.x, sp.z, dt * 11.5);
      }
      if (sculptBrushRef.current) {
        if (sp) {
          sculptBrushRef.current.visible = true;
          sculptBrushRef.current.position.set(sp.x, groundHeightAt(sp.x, sp.z) + 0.055, sp.z);
          sculptBrushRef.current.scale.setScalar(storeState.terrainBrushSize);
          const mat = sculptBrushRef.current.material as THREE.MeshBasicMaterial;
          mat.color.set(
            storeState.terrainBrush === 'raise'
              ? '#2c9c87'
              : storeState.terrainBrush === 'lower'
              ? '#d47c4a'
              : storeState.terrainBrush === 'smooth'
              ? '#6ea8c9'
              : '#c9a646'
          );
        } else {
          sculptBrushRef.current.visible = false;
        }
      }
    }

    const controls = controlsRef.current;
    if (!controls) return;

    if (followFishId) {
      const fp = worldEffects.fishPositions.get(followFishId);
      if (fp) {
        _targetVec.set(fp.x, fp.y, fp.z);
        controls.target.lerp(_targetVec, Math.min(1, dt * 4.5));
        _camGoalVec.set(
          THREE.MathUtils.clamp(fp.x * 0.85, -3.2, 3.2),
          THREE.MathUtils.clamp(fp.y + 0.55, -0.4, 2.2),
          Math.max(4.6, fp.z + 4.9)
        );
        camera.position.lerp(_camGoalVec, Math.min(1, dt * 2.8));
        controls.update();
      }
      return;
    }

    if (transitioningRef.current) {
      const preset = CAMERA_PRESET_MAP[cameraPreset];
      const isPortrait = size.height > size.width;
      const portraitMult = isPortrait && cameraPreset === 'front' ? 1.42 : 1;
      const sizeMult = cameraPreset === 'closeup' ? 1 : distScale;
      _camGoalVec.set(
        preset.position[0] * sizeMult,
        preset.position[1] + (sizeMult - 1) * 0.7,
        Math.min(23.5, preset.position[2] * portraitMult * sizeMult)
      );
      _targetVec.set(preset.target[0], preset.target[1], preset.target[2]);

      camera.position.lerp(_camGoalVec, Math.min(1, dt * 4.8));
      controls.target.lerp(_targetVec, Math.min(1, dt * 4.8));
      controls.update();

      if (camera.position.distanceTo(_camGoalVec) < 0.04) {
        transitioningRef.current = false;
      }
    }
  });

  return (
    <>
      <color ref={bgRef} attach="background" args={['#e5e1d7']} />
      <fog ref={fogRef} attach="fog" args={['#e5e1d7', 22, 46]} />
      <StudioEnvironment intensity={0.72} />

      <hemisphereLight ref={hemiLightRef} args={['#dff0ee', '#b59d7e', 1.1]} />
      <directionalLight
        ref={keyLightRef}
        position={[2.6, 8.2, 4.5]}
        intensity={2.1}
        color="#fff6e3"
        castShadow={!isSoftwareGl && !lowQuality}
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-9.0}
        shadow-camera-right={9.0}
        shadow-camera-top={6.5}
        shadow-camera-bottom={-6.5}
        shadow-camera-near={1}
        shadow-camera-far={24}
        shadow-bias={-0.0005}
        shadow-normalBias={0.02}
      />
      <directionalLight
        ref={fillLightRef}
        position={[-6, 3.5, 4]}
        intensity={0.68}
        color="#cde4ec"
      />
      <pointLight
        ref={backPointRef}
        position={[0, 2.5, -2.5]}
        intensity={1.1}
        distance={10}
        color="#c8f2f0"
      />
      <pointLight
        ref={lampPointRef}
        position={[0, 2.45, 0.2]}
        intensity={3.2}
        distance={12}
        color="#fff8e3"
      />

      <HomeRoomEnvironment />
      <RoomCompanions />
      <TankEnvironment lowQuality={lowQuality} />
      <DecorationsLayer ghostPos={ghostPos} />
      <FoodParticles />
      <FishSchool onFishSelect={selectFish} />
      <WorldEffects />

      {interactionMode === 'feed' && (
        <group>
          <mesh
            position={[0, WATER_SURFACE_Y, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            onPointerDown={handleFeedTap}
          >
            <planeGeometry args={[tankWidth, tankDepth]} />
            <meshBasicMaterial visible={false} />
          </mesh>
          <mesh position={[0, 0, halfD + 0.02]} onPointerDown={handleFeedTap}>
            <planeGeometry args={[tankWidth, TANK_HEIGHT]} />
            <meshBasicMaterial visible={false} />
          </mesh>
        </group>
      )}

      {interactionMode === 'decorate' && placingType && (
        <mesh
          position={[0, -1.42, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          onPointerMove={handleDecorMove}
          onPointerDown={handleDecorClick}
        >
          <planeGeometry args={[tankWidth, tankDepth]} />
          <meshBasicMaterial visible={false} />
        </mesh>
      )}

      {interactionMode === 'sculpt' && (
        <group>
          <mesh
            position={[0, -1.35, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            onPointerDown={handleSculptDown}
            onPointerMove={handleSculptMove}
            onPointerUp={handleSculptUp}
            onPointerOut={() => {
              if (!sculptingRef.current) {
                sculptPointRef.current = null;
              }
            }}
          >
            <planeGeometry args={[tankWidth, tankDepth]} />
            <meshBasicMaterial visible={false} />
          </mesh>
          <mesh ref={sculptBrushRef} rotation={[-Math.PI / 2, 0, 0]} visible={false} renderOrder={12}>
            <ringGeometry args={[0.88, 1.0, 40]} />
            <meshBasicMaterial color="#2c9c87" transparent opacity={0.92} depthWrite={false} />
          </mesh>
        </group>
      )}

      <OrbitControls
        ref={controlsRef}
        enableDamping={!isSoftwareGl}
        dampingFactor={0.07}
        enablePan={false}
        minDistance={4.8}
        maxDistance={26}
        minPolarAngle={Math.PI * 0.16}
        maxPolarAngle={Math.PI * 0.58}
        minAzimuthAngle={-Math.PI * 0.42}
        maxAzimuthAngle={Math.PI * 0.42}
        enabled={interactionMode !== 'decorate' && interactionMode !== 'sculpt'}
        onStart={() => {
          transitioningRef.current = false;
        }}
        target={[-0.15, -0.22, 0]}
      />
    </>
  );
}

export function AquariumScene() {
  const lowQuality = useGameStore((s) => s.settings.lowQuality);
  const interactionMode = useGameStore((s) => s.interactionMode);
  const lightingMood = useGameStore((s) => s.settings.lightingMood);
  const [contextLost, setContextLost] = useState(false);

  const webglSupported = useMemo(() => isWebGLAvailable(), []);
  const isSoftwareGl = useMemo(() => detectSoftwareGl(), []);

  if (!webglSupported || contextLost) {
    return (
      <div className="w-full h-full flex flex-col items-center justify-center bg-[#dce5e4] text-[#192422] px-6 text-center">
        <div className="font-display text-2xl mb-2">Fish Out</div>
        <p className="text-sm text-[#4a5956] max-w-sm mb-4">
          {contextLost
            ? 'The 3D view paused unexpectedly. Reloading will restore your saved aquarium.'
            : 'WebGL is unavailable in this browser. Enable hardware acceleration or try a modern browser to swim inside Fish Out.'}
        </p>
        {contextLost && (
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="min-h-[40px] px-5 rounded-xl bg-[#1d615c] text-[#f7f5f0] text-sm font-medium cursor-pointer"
          >
            Reload aquarium
          </button>
        )}
      </div>
    );
  }

  return (
    <div
      className={`w-full h-full relative ${
        lightingMood === 'moonlight' ? 'bg-[#1f2b33]' : 'bg-[#e5e1d7]'
      } ${
        interactionMode === 'feed'
          ? 'cursor-crosshair'
          : interactionMode === 'decorate' || interactionMode === 'sculpt'
          ? 'cursor-cell'
          : 'cursor-grab active:cursor-grabbing'
      }`}
    >
      <Canvas
        shadows={!isSoftwareGl && !lowQuality}
        dpr={isSoftwareGl || lowQuality ? 1 : [1, 2]}
        camera={{ fov: 38, near: 0.2, far: 80, position: [-0.2, 1.35, 13.0] }}
        gl={{
          antialias: !isSoftwareGl && !lowQuality,
          powerPreference: 'high-performance',
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: 1.08,
        }}
        onCreated={({ gl }) => {
          gl.outputColorSpace = THREE.SRGBColorSpace;
          const canvas = gl.domElement;
          canvas.addEventListener('webglcontextlost', (e) => {
            e.preventDefault();
            setContextLost(true);
          });
          canvas.addEventListener('webglcontextrestored', () => {
            setContextLost(false);
          });
        }}
      >
        <SceneRig lowQuality={lowQuality} isSoftwareGl={isSoftwareGl} />
      </Canvas>
    </div>
  );
}
