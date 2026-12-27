import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type * as THREE from 'three';
import { DECORATION_MAP } from '../../data/decorations';
import { useGameStore } from '../../store/gameStore';
import type { PlacedDecoration } from '../../types/game';
import { createSampledDayNight, sampleDayNightInto } from '../../utils/dayNight';
import { getLiveTerrainTick, groundHeightAt } from '../../utils/terrain';
import { sampleWaterCurrent, type WaterCurrentVector } from '../../utils/waterPhysics';
import { buildDecoration } from './decorationGeometry';

const _daySample = createSampledDayNight();
const _plantCurrent: WaterCurrentVector = { vx: 0, vy: 0, vz: 0 };

interface SingleDecorationProps {
  dec: PlacedDecoration;
  isHidden?: boolean;
  isSelected?: boolean;
  canSelect?: boolean;
  onSelect?: (id: string) => void;
}

function SingleDecoration({
  dec,
  isHidden,
  isSelected,
  canSelect,
  onSelect,
}: SingleDecorationProps) {
  const build = useMemo(() => buildDecoration(dec.typeId), [dec.typeId]);
  const def = DECORATION_MAP[dec.typeId];
  const terrainPreset = useGameStore((s) => s.customization.terrainPreset);
  const tankSize = useGameStore((s) => s.customization.tankSize);
  const terrainVersion = useGameStore((s) => s.terrainVersion);
  const groupRef = useRef<THREE.Group>(null);
  const lastTickRef = useRef(-1);
  const baseY = useMemo(
    () => groundHeightAt(dec.x, dec.z),
    [dec.x, dec.z, terrainPreset, tankSize, terrainVersion]
  );

  useEffect(() => {
    return () => {
      build.disposables.geometries.forEach((g) => g.dispose());
      build.disposables.materials.forEach((m) => m.dispose());
    };
  }, [build]);

  useFrame((state) => {
    const t = state.clock.elapsedTime;
    const liveTick = getLiveTerrainTick();
    if (groupRef.current && liveTick !== lastTickRef.current) {
      lastTickRef.current = liveTick;
      groupRef.current.position.y = groundHeightAt(dec.x, dec.z) - 0.03;
    }
    if (def?.sways && build.swayTargets.length > 0) {
      const store = useGameStore.getState();
      const flow = sampleWaterCurrent(dec.x, groundHeightAt(dec.x, dec.z) + def.height * 0.55, dec.z, {
        hasBioFilter: store.ownedUpgrades.includes('bio_filter'),
        hasAerator: store.ownedUpgrades.includes('quiet_aerator'),
        out: _plantCurrent,
      });
      const flowMag = Math.min(1.8, Math.hypot(flow.vx, flow.vz) * 10);
      const swayAmp = 0.04 + flowMag * 0.048;
      const swayBias = Math.max(-0.14, Math.min(0.14, flow.vx * 0.75));
      const phase = dec.x * 0.9 + dec.z * 0.7;
      for (let i = 0; i < build.swayTargets.length; i++) {
        const obj = build.swayTargets[i];
        obj.rotation.z = swayBias + Math.sin(t * (1.1 + flowMag * 0.35) + phase + i * 0.45) * swayAmp;
      }
    }

    if (build.pointLights.length > 0 || build.glowMaterials.length > 0) {
      const hour = useGameStore.getState().settings.timeOfDay;
      sampleDayNightInto(hour, _daySample);
      const nf = _daySample.nightFactor;
      const pulse = 0.95 + Math.sin(t * 1.8 + dec.x) * 0.05;
      const lightScale = (0.28 + nf * 1.15) * pulse;
      const emissiveScale = (0.48 + nf * 1.25) * pulse;

      for (let i = 0; i < build.pointLights.length; i++) {
        const entry = build.pointLights[i];
        entry.light.intensity = entry.baseIntensity * lightScale;
      }
      for (let i = 0; i < build.glowMaterials.length; i++) {
        build.glowMaterials[i].emissiveIntensity = emissiveScale;
      }
    }
  });

  if (isHidden) return null;

  const hitRadius = Math.max(0.45, (def?.footprintRadius ?? 0.5) * 0.92);
  const hitHeight = Math.max(0.55, (def?.height ?? 0.8) * 0.85);

  return (
    <group
      ref={groupRef}
      position={[dec.x, baseY - 0.03, dec.z]}
      rotation={[0, dec.rotationY, 0]}
      scale={[dec.scale, dec.scale, dec.scale]}
    >
      <primitive object={build.group} />

      {/* Crisp selection / arrange affordance ring on the sand */}
      {isSelected && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.07, 0]}>
          <ringGeometry args={[hitRadius * 0.78, hitRadius * 0.96, 28]} />
          <meshBasicMaterial color="#1d615c" transparent opacity={0.9} depthWrite={false} />
        </mesh>
      )}

      {/* Generous invisible hit proxy in Arrange mode for effortless mobile/desktop picking */}
      {canSelect && (
        <mesh
          position={[0, hitHeight * 0.45, 0]}
          onPointerDown={(e) => {
            e.stopPropagation();
            onSelect?.(dec.id);
          }}
        >
          <cylinderGeometry args={[hitRadius * 0.72, hitRadius * 0.78, hitHeight, 8]} />
          <meshBasicMaterial transparent opacity={0} depthWrite={false} />
        </mesh>
      )}
    </group>
  );
}

interface DecorationsLayerProps {
  ghostPos: { x: number; z: number; valid: boolean } | null;
}

export function DecorationsLayer({ ghostPos }: DecorationsLayerProps) {
  const decorations = useGameStore((s) => s.decorations);
  const interactionMode = useGameStore((s) => s.interactionMode);
  const placingType = useGameStore((s) => s.placingDecorationType);
  const placingRotation = useGameStore((s) => s.placingRotation);
  const movingDecorationId = useGameStore((s) => s.movingDecorationId);
  const selectedDecorationId = useGameStore((s) => s.selectedDecorationId);
  const selectDecoration = useGameStore((s) => s.selectDecoration);

  const ghostBuild = useMemo(() => {
    if (!placingType) return null;
    return buildDecoration(placingType);
  }, [placingType]);

  const ghostRef = useRef<THREE.Group | null>(null);

  useEffect(() => {
    return () => {
      if (!ghostBuild) return;
      ghostBuild.disposables.geometries.forEach((g) => g.dispose());
      ghostBuild.disposables.materials.forEach((m) => m.dispose());
    };
  }, [ghostBuild]);

  const def = placingType ? DECORATION_MAP[placingType] : null;
  const ghostY = ghostPos ? groundHeightAt(ghostPos.x, ghostPos.z) : 0;

  return (
    <group name="decorations_layer">
      {decorations.map((dec) => (
        <SingleDecoration
          key={dec.id}
          dec={dec}
          isHidden={dec.id === movingDecorationId && Boolean(ghostPos)}
          isSelected={interactionMode === 'arrange' && dec.id === selectedDecorationId}
          canSelect={interactionMode === 'arrange'}
          onSelect={selectDecoration}
        />
      ))}

      {ghostBuild && ghostPos && def && (
        <group
          ref={ghostRef}
          position={[ghostPos.x, ghostY - 0.02, ghostPos.z]}
          rotation={[0, placingRotation, 0]}
        >
          <primitive object={ghostBuild.group} />
          {/* Footprint placement validity ring */}
          <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.06, 0]}>
            <ringGeometry args={[def.footprintRadius * 0.72, def.footprintRadius * 0.88, 28]} />
            <meshBasicMaterial
              color={ghostPos.valid ? '#2c9c87' : '#d15a47'}
              transparent
              opacity={0.85}
              depthWrite={false}
            />
          </mesh>
        </group>
      )}
    </group>
  );
}
