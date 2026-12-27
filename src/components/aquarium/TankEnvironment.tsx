import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { PEBBLE_STYLE_MAP, SUBSTRATE_MAP, TANK_SIZE_MAP } from '../../data/decorations';
import { useGameStore } from '../../store/gameStore';
import type { BackdropThemeId, StandFinishId, TankFrameStyle } from '../../types/game';
import { createSampledDayNight, sampleDayNightInto } from '../../utils/dayNight';
import {
  getLiveTerrainTick,
  groundHeightAt,
  setLiveTankDimensions,
  setLiveTerrainPreset,
  TANK_FLOOR_Y,
  TANK_HEIGHT,
  TANK_TOP_Y,
  WATER_SURFACE_Y,
} from '../../utils/terrain';
import { getOakWoodTexture, getSubstrateTexture } from '../../utils/textures';
import {
  getSolarRaySlant,
  sampleWaterCurrent,
  type WaterCurrentVector,
} from '../../utils/waterPhysics';

const BUBBLE_COUNT = 64;
const MOTE_COUNT = 75;
const MAX_PEBBLE_COUNT = 100;

const _dummy = new THREE.Object3D();
const _daySample = createSampledDayNight();
const _envCurrent: WaterCurrentVector = { vx: 0, vy: 0, vz: 0 };
const _cleanTop = new THREE.Color();
const _dirtyTop = new THREE.Color('#9ab08e');
const _cleanMid = new THREE.Color();
const _dirtyMid = new THREE.Color('#687d5e');
const _cleanBot = new THREE.Color();
const _dirtyBot = new THREE.Color('#3c4b36');
const _mixTop = new THREE.Color();
const _mixMid = new THREE.Color();
const _mixBot = new THREE.Color();
const _causticCol = new THREE.Color();
const _themeTop = new THREE.Color();
const _themeMid = new THREE.Color();
const _themeBot = new THREE.Color();
const _lampTarget = new THREE.Color();
const _waterTarget = new THREE.Color();
const _edgeTarget = new THREE.Color();
const _moteTarget = new THREE.Color();
const _dayWater = new THREE.Color('#a8dede');
const _nightWater = new THREE.Color('#5e96b8');
const _dayMote = new THREE.Color('#f2f8ec');
const _nightMote = new THREE.Color('#a6daf2');

const BACKDROP_TINTS: Record<BackdropThemeId, { top: string; mid: string; bot: string }> = {
  classic_teal: { top: '#c8e8e6', mid: '#6baaa8', bot: '#2f5e5e' },
  mist_grey: { top: '#e2e6e4', mid: '#adb8b6', bot: '#687473' },
  deep_ocean: { top: '#5988a8', mid: '#2c5373', bot: '#122638' },
  botanical_slate: { top: '#94b5a6', mid: '#486e5e', bot: '#1e362c' },
};

const STAND_TINTS: Record<StandFinishId, { top: string; body: string; seam: string; trim: string; useWood: boolean }> = {
  natural_oak: { top: '#ffffff', body: '#e5dacb', seam: '#4f3b28', trim: '#b08b4c', useWood: true },
  dark_walnut: { top: '#634b39', body: '#4a372a', seam: '#261c15', trim: '#b59254', useWood: true },
  ash_white: { top: '#f0ece4', body: '#e0dbd2', seam: '#aba499', trim: '#9ca39f', useWood: false },
  sage_cabinet: { top: '#d2c8ba', body: '#5f766b', seam: '#3d4f47', trim: '#b89456', useWood: false },
};

const FRAME_COLORS: Record<Exclude<TankFrameStyle, 'rimless'>, { color: string; metalness: number; roughness: number }> = {
  matte_black: { color: '#24292b', metalness: 0.45, roughness: 0.5 },
  brushed_brass: { color: '#b8914e', metalness: 0.82, roughness: 0.28 },
  walnut_trim: { color: '#63442e', metalness: 0.08, roughness: 0.65 },
};

interface TankEnvironmentProps {
  lowQuality: boolean;
}

export function TankEnvironment({ lowQuality }: TankEnvironmentProps) {
  const substrateId = useGameStore((s) => s.conditions.substrateId);
  const cleanliness = useGameStore((s) => s.conditions.cleanliness);
  const algae = useGameStore((s) => s.conditions.algae);
  const temperature = useGameStore((s) => s.conditions.temperature);
  const showBubbles = useGameStore((s) => s.settings.showBubbles);
  const customization = useGameStore((s) => s.customization);
  const hasAerator = useGameStore((s) => s.ownedUpgrades.includes('quiet_aerator'));
  const hasLamp = useGameStore((s) => s.ownedUpgrades.includes('studio_lamp'));
  const hasBioFilter = useGameStore((s) => s.ownedUpgrades.includes('bio_filter'));
  const cleanBurstTick = useGameStore((s) => s.cleanBurstTick);

  const waterSurfaceRef = useRef<THREE.Mesh>(null);
  const shaftsGroupRef = useRef<THREE.Group>(null);
  const bubblesRef = useRef<THREE.InstancedMesh>(null);
  const pebblesRef = useRef<THREE.InstancedMesh>(null);
  const motesRef = useRef<THREE.Points>(null);
  const moteMatRef = useRef<THREE.PointsMaterial>(null);
  const edgeMatRef = useRef<THREE.LineBasicMaterial>(null);
  const lampStripMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const pendantMatARef = useRef<THREE.MeshStandardMaterial>(null);
  const pendantMatBRef = useRef<THREE.MeshStandardMaterial>(null);
  const snailARef = useRef<THREE.Group>(null);
  const snailBRef = useRef<THREE.Group>(null);
  const airStoneRef = useRef<THREE.Group>(null);
  const burstTimerRef = useRef(0);
  const prevCleanTickRef = useRef(cleanBurstTick);
  const lastTerrainTickRef = useRef(-1);

  useEffect(() => {
    if (cleanBurstTick !== prevCleanTickRef.current) {
      prevCleanTickRef.current = cleanBurstTick;
      burstTimerRef.current = 2.6;
    }
  }, [cleanBurstTick]);

  const sizeDef = TANK_SIZE_MAP[customization.tankSize] ?? TANK_SIZE_MAP.standard;
  const tankWidth = sizeDef.width;
  const tankDepth = sizeDef.depth;
  const halfW = tankWidth / 2;
  const halfD = tankDepth / 2;
  const terrainPreset = customization.terrainPreset ?? 'gentle_slope';
  const pebbleStyleId = customization.pebbleStyle ?? 'mixed_river';
  const pebbleDef = PEBBLE_STYLE_MAP[pebbleStyleId] ?? PEBBLE_STYLE_MAP.mixed_river;

  // Ensure live module bounds match rendered geometry
  setLiveTankDimensions(tankWidth, tankDepth);
  setLiveTerrainPreset(terrainPreset);

  // 1. Sculpted undulating substrate mesh + watertight 4-sided cross-section skirt
  const segX = lowQuality ? 26 : 44;
  const segZ = lowQuality ? 16 : 26;
  const { substrateGeo, causticsGeo, skirtGeo } = useMemo(() => {
    const plane = new THREE.PlaneGeometry(tankWidth - 0.08, tankDepth - 0.08, segX, segZ);
    plane.rotateX(-Math.PI / 2);
    const pos = plane.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const z = pos.getZ(i);
      pos.setY(i, groundHeightAt(x, z));
    }
    plane.computeVertexNormals();

    const caustics = plane.clone();
    const cPos = caustics.attributes.position;
    for (let i = 0; i < cPos.count; i++) {
      cPos.setY(i, cPos.getY(i) + 0.022);
    }
    caustics.computeVertexNormals();

    // Build watertight vertical sand skirt along front, back, left, and right edges
    const edgeVertCount = 2 * (segX + 1) + 2 * (segZ + 1);
    const skirtPositions = new Float32Array(edgeVertCount * 2 * 3);
    const skirtUvs = new Float32Array(edgeVertCount * 2 * 2);
    const skirtIndices: number[] = [];

    const writeSkirtStrip = (
      startOffset: number,
      count: number,
      getXZ: (i: number) => [number, number],
      uScale: number,
      flip: boolean
    ) => {
      for (let i = 0; i < count; i++) {
        const [x, z] = getXZ(i);
        const topY = groundHeightAt(x, z);
        const botY = TANK_FLOOR_Y + 0.01;
        const vTop = startOffset + i * 2;
        const vBot = vTop + 1;
        skirtPositions[vTop * 3] = x;
        skirtPositions[vTop * 3 + 1] = topY;
        skirtPositions[vTop * 3 + 2] = z;
        skirtPositions[vBot * 3] = x;
        skirtPositions[vBot * 3 + 1] = botY;
        skirtPositions[vBot * 3 + 2] = z;

        const u = (i / Math.max(1, count - 1)) * uScale;
        skirtUvs[vTop * 2] = u;
        skirtUvs[vTop * 2 + 1] = (topY - botY) * 0.9;
        skirtUvs[vBot * 2] = u;
        skirtUvs[vBot * 2 + 1] = 0;

        if (i < count - 1) {
          const a = vTop;
          const b = vBot;
          const c = vTop + 2;
          const d = vTop + 3;
          if (flip) {
            skirtIndices.push(a, c, b, b, c, d);
          } else {
            skirtIndices.push(a, b, c, b, d, c);
          }
        }
      }
      return startOffset + count * 2;
    };

    const innerHalfW = (tankWidth - 0.08) / 2;
    const innerHalfD = (tankDepth - 0.08) / 2;
    let cursor = 0;
    // Front edge (+Z)
    cursor = writeSkirtStrip(
      cursor,
      segX + 1,
      (i) => [-innerHalfW + (i / segX) * (tankWidth - 0.08), innerHalfD],
      2.0,
      false
    );
    // Back edge (-Z)
    cursor = writeSkirtStrip(
      cursor,
      segX + 1,
      (i) => [-innerHalfW + (i / segX) * (tankWidth - 0.08), -innerHalfD],
      2.0,
      true
    );
    // Left edge (-X)
    cursor = writeSkirtStrip(
      cursor,
      segZ + 1,
      (i) => [-innerHalfW, -innerHalfD + (i / segZ) * (tankDepth - 0.08)],
      1.0,
      false
    );
    // Right edge (+X)
    writeSkirtStrip(
      cursor,
      segZ + 1,
      (i) => [innerHalfW, -innerHalfD + (i / segZ) * (tankDepth - 0.08)],
      1.0,
      true
    );

    const skirt = new THREE.BufferGeometry();
    skirt.setAttribute('position', new THREE.BufferAttribute(skirtPositions, 3));
    skirt.setAttribute('uv', new THREE.BufferAttribute(skirtUvs, 2));
    skirt.setIndex(skirtIndices);
    skirt.computeVertexNormals();

    return { substrateGeo: plane, causticsGeo: caustics, skirtGeo: skirt };
  }, [segX, segZ, tankWidth, tankDepth, terrainPreset]);

  // Scattered customizable stones & pebbles across the sculpted terrain
  const pebbleGeo = useMemo(() => new THREE.DodecahedronGeometry(0.058, 1), []);
  useEffect(() => {
    const mesh = pebblesRef.current;
    if (!mesh) return;
    if (pebbleDef.count === 0 || pebbleDef.colors.length === 0) {
      mesh.count = 0;
      mesh.visible = false;
      return;
    }
    mesh.visible = true;
    const count = Math.min(MAX_PEBBLE_COUNT, pebbleDef.count);
    mesh.count = count;
    const c = new THREE.Color();
    for (let i = 0; i < count; i++) {
      const seed = (i * 9301 + 49297) % 233280;
      const r1 = seed / 233280;
      const r2 = ((seed * 7 + 13) % 233280) / 233280;
      const r3 = ((seed * 19 + 71) % 233280) / 233280;
      const x = (r1 - 0.5) * (tankWidth - 0.85);
      const z = (r2 - 0.5) * (tankDepth - 0.78);
      const y = groundHeightAt(x, z, terrainPreset) + 0.012;
      const sMult = pebbleDef.scale;
      _dummy.position.set(x, y, z);
      _dummy.rotation.set(r3 * 2, r1 * 6, r2 * 2);
      _dummy.scale.set(
        (0.8 + r3 * 1.15) * sMult,
        (0.38 + r1 * 0.34) * sMult,
        (0.72 + r2 * 0.92) * sMult
      );
      _dummy.updateMatrix();
      mesh.setMatrixAt(i, _dummy.matrix);
      c.set(pebbleDef.colors[i % pebbleDef.colors.length]);
      mesh.setColorAt(i, c);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.computeBoundingSphere();
    lastTerrainTickRef.current = getLiveTerrainTick();
  }, [substrateId, tankWidth, tankDepth, terrainPreset, pebbleDef]);

  useEffect(() => {
    return () => {
      substrateGeo.dispose();
      causticsGeo.dispose();
      skirtGeo.dispose();
    };
  }, [substrateGeo, causticsGeo, skirtGeo]);

  useEffect(() => {
    return () => {
      pebbleGeo.dispose();
    };
  }, [pebbleGeo]);

  // 2. Animated underwater caustics GLSL shader with chromatic dispersion & Beer-Lambert depth absorption
  const causticsMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uIntensity: { value: 0.24 },
        uColor: { value: new THREE.Color('#c8f2f0') },
        uWaterSurfaceY: { value: WATER_SURFACE_Y },
        uFloorY: { value: TANK_FLOOR_Y },
      },
      vertexShader: `
        varying vec2 vUv;
        varying float vWorldY;
        varying vec3 vWorldPos;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldY = wp.y;
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uIntensity;
        uniform vec3 uColor;
        uniform float uWaterSurfaceY;
        uniform float uFloorY;
        varying vec2 vUv;
        varying float vWorldY;
        varying vec3 vWorldPos;

        float causticWave(vec2 p, float t) {
          float w = 0.0;
          w += sin(p.x * 7.2 + t * 0.92 + cos(p.y * 5.8 - t * 0.72));
          w += sin(p.y * 8.1 - t * 0.8 + sin(p.x * 6.4 + t * 0.62));
          w += cos((p.x + p.y) * 5.5 + t * 0.52);
          return pow(clamp((w / 3.0) * 0.5 + 0.5, 0.0, 1.0), 4.0);
        }

        float dualCaustic(vec2 p, float t) {
          float c1 = causticWave(p, t);
          float c2 = causticWave(p * 1.38 + vec2(3.1, 1.7), t * 1.15);
          return max(c1, c2 * 0.82);
        }

        void main() {
          // Subtle world-space mapping keeps caustic scale consistent across tank sizes
          vec2 p = vWorldPos.xz * 0.34;
          // Chromatic dispersion: red/green/blue wavelengths refract slightly differently
          float cR = dualCaustic(p + vec2(0.011, 0.005), uTime);
          float cG = dualCaustic(p, uTime);
          float cB = dualCaustic(p - vec2(0.011, 0.005), uTime);
          vec3 dispersed = vec3(cR, cG, cB);

          // Beer-Lambert depth absorption: shallow mounds glow warmer & brighter, deep valleys shift cooler teal
          float depth = clamp((uWaterSurfaceY - vWorldY) / max(0.5, uWaterSurfaceY - uFloorY), 0.0, 1.0);
          vec3 absorption = exp(-vec3(1.15, 0.42, 0.24) * depth * 0.68);

          float edgeFade = smoothstep(0.0, 0.07, vUv.x) * smoothstep(1.0, 0.93, vUv.x)
                         * smoothstep(0.0, 0.09, vUv.y) * smoothstep(1.0, 0.91, vUv.y);
          float lum = max(cR, max(cG, cB));
          gl_FragColor = vec4(uColor * dispersed * absorption * 1.18, lum * uIntensity * edgeFade);
        }
      `,
    });
  }, []);

  // 3. Soft vertical aquatic backdrop gradient shader
  const backdropMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      uniforms: {
        uTopColor: { value: new THREE.Color('#c2e1e0') },
        uMidColor: { value: new THREE.Color('#6ca8a8') },
        uBotColor: { value: new THREE.Color('#346060') },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uTopColor;
        uniform vec3 uMidColor;
        uniform vec3 uBotColor;
        varying vec2 vUv;
        void main() {
          vec3 col = vUv.y > 0.45
            ? mix(uMidColor, uTopColor, smoothstep(0.45, 1.0, vUv.y))
            : mix(uBotColor, uMidColor, smoothstep(0.0, 0.45, vUv.y));
          float glow = exp(-pow((vUv.x - 0.5) * 2.1, 2.0) - pow((vUv.y - 0.92) * 2.2, 2.0));
          col += vec3(0.14, 0.18, 0.16) * glow;
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
  }, []);

  const waterSurfaceGeo = useMemo(() => {
    const g = new THREE.PlaneGeometry(tankWidth - 0.08, tankDepth - 0.08, 26, 12);
    g.rotateX(-Math.PI / 2);
    return g;
  }, [tankWidth, tankDepth]);

  // 4. Optical water surface shader (Schlick Fresnel + Snell's Window + capillary ripples)
  const waterSurfaceMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uWaterColor: { value: new THREE.Color('#a8dede') },
        uSpecColor: { value: new THREE.Color('#f4fbfc') },
        uBurst: { value: 0 },
        uOutflowPos: { value: new THREE.Vector2(3.5, -1.0) },
        uStonePos: { value: new THREE.Vector2(2.8, -0.95) },
      },
      vertexShader: `
        varying vec2 vUv;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        void main() {
          vUv = uv;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform vec3 uWaterColor;
        uniform vec3 uSpecColor;
        uniform float uBurst;
        uniform vec2 uOutflowPos;
        uniform vec2 uStonePos;
        varying vec2 vUv;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;

        void main() {
          vec3 V = normalize(cameraPosition - vWorldPos);
          vec3 N = normalize(vWorldNormal);
          if (!gl_FrontFacing) N = -N;

          // Subtle concentric ripples from the air-stone plume and lily-pipe laminar jet
          float dStone = length(vWorldPos.xz - uStonePos);
          float stoneRing = sin(dStone * 15.0 - uTime * 5.2) * exp(-dStone * 1.45);
          float dPipe = length(vWorldPos.xz - uOutflowPos);
          float pipeWave = sin(dPipe * 10.5 - uTime * 4.4) * exp(-dPipe * 0.9);
          float glint = pow(clamp(0.5 + 0.5 * (stoneRing * 0.65 + pipeWave * 0.55), 0.0, 1.0), 6.0);

          // Schlick Fresnel approximation for air-water interface (F0 = 0.02)
          float NdotV = clamp(abs(dot(N, V)), 0.0, 1.0);
          float fresnel = 0.02 + 0.98 * pow(1.0 - NdotV, 4.2);

          // Snell's window: clearer view steeply downward; brighter mirror sheen at glancing angles
          float snellClear = smoothstep(0.58, 0.92, NdotV);
          float foamRing = smoothstep(0.65, 0.95, stoneRing) * exp(-dStone * 1.8) * (0.28 + uBurst * 0.25);

          // Overhead specular highlight from lamp plane
          vec3 L = normalize(vec3(0.08, 0.96, 0.14));
          vec3 H = normalize(L + V);
          float spec = pow(max(dot(N, H), 0.0), 48.0);

          vec3 col = mix(uWaterColor, uSpecColor, clamp(fresnel * 0.72 + spec * 0.65 + glint * 0.18 + foamRing, 0.0, 1.0));
          float alpha = mix(0.2 + fresnel * 0.36, 0.14, snellClear * 0.45) + spec * 0.32 + foamRing * 0.38;
          gl_FragColor = vec4(col, clamp(alpha, 0.1, 0.68));
        }
      `,
    });
  }, []);

  // 5. Subtle Fresnel glass rim sheen for realistic crystal tank panels
  const frontGlassMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTint: { value: new THREE.Color('#e6f5f4') },
      },
      vertexShader: `
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          vWorldNormal = normalize(mat3(modelMatrix) * normal);
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 uTint;
        varying vec3 vWorldPos;
        varying vec3 vWorldNormal;
        void main() {
          vec3 V = normalize(cameraPosition - vWorldPos);
          vec3 N = normalize(vWorldNormal);
          float fresnel = pow(1.0 - clamp(abs(dot(N, V)), 0.0, 1.0), 3.4);
          gl_FragColor = vec4(uTint, 0.025 + fresnel * 0.14);
        }
      `,
    });
  }, []);

  const shaftMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
        uTime: { value: 0 },
        uOpacity: { value: 0.09 },
        uColor: { value: new THREE.Color('#d6f7f2') },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uOpacity;
        uniform vec3 uColor;
        varying vec2 vUv;
        void main() {
          float vert = smoothstep(0.0, 0.85, vUv.y) * smoothstep(1.0, 0.88, vUv.y);
          float horiz = sin(vUv.x * 3.14159);
          // Animated refracted light streaks drifting through the shaft
          float shimmer = 0.72 + 0.28 * sin(vUv.x * 16.0 - uTime * 1.15 + vUv.y * 4.0)
                               * cos(vUv.x * 9.0 + uTime * 0.78);
          float alpha = vert * pow(horiz, 1.6) * shimmer * uOpacity;
          gl_FragColor = vec4(uColor, alpha);
        }
      `,
    });
  }, []);

  const lilyPipeGeo = useMemo(() => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.9, 0),
      new THREE.Vector3(0, 0.05, 0),
      new THREE.Vector3(-0.08, -0.35, 0.08),
      new THREE.Vector3(-0.42, -0.38, 0.16),
    ]);
    return new THREE.TubeGeometry(curve, 16, 0.065, 10, false);
  }, []);

  const bubbleSeeds = useMemo(() => {
    return Array.from({ length: BUBBLE_COUNT }, (_, i) => ({
      offsetX: (Math.random() - 0.5) * 0.42 + (i > 42 ? -5.8 : 0),
      offsetZ: (Math.random() - 0.5) * 0.35 + (i > 42 ? 0.3 : 0),
      speed: 0.65 + Math.random() * 0.85,
      phase: Math.random() * 4.5,
      radius: 0.018 + Math.random() * 0.032,
      wobble: 1.5 + Math.random() * 2.5,
    }));
  }, []);

  const { motesGeo, moteBase } = useMemo(() => {
    const arr = new Float32Array(MOTE_COUNT * 3);
    const base = new Float32Array(MOTE_COUNT * 3);
    for (let i = 0; i < MOTE_COUNT; i++) {
      const x = (Math.random() - 0.5) * (tankWidth - 0.5);
      const y = -1.2 + Math.random() * 2.8;
      const z = (Math.random() - 0.5) * (tankDepth - 0.5);
      arr[i * 3] = base[i * 3] = x;
      arr[i * 3 + 1] = base[i * 3 + 1] = y;
      arr[i * 3 + 2] = base[i * 3 + 2] = z;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    return { motesGeo: geo, moteBase: base };
  }, [tankWidth, tankDepth]);

  const tankEdgesGeo = useMemo(() => {
    const box = new THREE.BoxGeometry(tankWidth, TANK_HEIGHT, tankDepth);
    const edges = new THREE.EdgesGeometry(box);
    box.dispose();
    return edges;
  }, [tankWidth, tankDepth]);

  useEffect(() => {
    return () => {
      causticsMaterial.dispose();
      backdropMaterial.dispose();
      waterSurfaceMaterial.dispose();
      frontGlassMaterial.dispose();
      shaftMaterial.dispose();
      lilyPipeGeo.dispose();
    };
  }, [
    causticsMaterial,
    backdropMaterial,
    waterSurfaceMaterial,
    frontGlassMaterial,
    shaftMaterial,
    lilyPipeGeo,
  ]);

  useEffect(() => {
    return () => {
      waterSurfaceGeo.dispose();
      motesGeo.dispose();
      tankEdgesGeo.dispose();
    };
  }, [waterSurfaceGeo, motesGeo, tankEdgesGeo]);

  const subDef = SUBSTRATE_MAP[substrateId];
  const subTex = useMemo(() => getSubstrateTexture(substrateId), [substrateId]);
  const woodTex = useMemo(() => getOakWoodTexture(), []);

  const cleanRatio = cleanliness / 100;
  const tempRatio = THREE.MathUtils.clamp((temperature - 18) / 12, 0, 1);
  const activeBubbleCount = hasAerator ? BUBBLE_COUNT : 44;

  useFrame((state, delta) => {
    const t = state.clock.elapsedTime;
    const dt = Math.min(delta, 0.05);

    if (burstTimerRef.current > 0) {
      burstTimerRef.current = Math.max(0, burstTimerRef.current - dt);
    }

    // Live 60fps in-place terrain deformation during free-roam sculpting
    const currentTerrainTick = getLiveTerrainTick();
    if (currentTerrainTick !== lastTerrainTickRef.current) {
      lastTerrainTickRef.current = currentTerrainTick;
      const sPos = substrateGeo.attributes.position as THREE.BufferAttribute;
      const cPos = causticsGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < sPos.count; i++) {
        const y = groundHeightAt(sPos.getX(i), sPos.getZ(i));
        sPos.setY(i, y);
        cPos.setY(i, y + 0.022);
      }
      sPos.needsUpdate = true;
      cPos.needsUpdate = true;
      substrateGeo.computeVertexNormals();
      causticsGeo.computeVertexNormals();

      // Keep the 4 vertical cross-section sand walls stitched flush to the sculpted top
      const kPos = skirtGeo.attributes.position as THREE.BufferAttribute;
      const kUv = skirtGeo.attributes.uv as THREE.BufferAttribute;
      const botY = TANK_FLOOR_Y + 0.01;
      for (let i = 0; i < kPos.count; i += 2) {
        const y = groundHeightAt(kPos.getX(i), kPos.getZ(i));
        kPos.setY(i, y);
        kUv.setY(i, (y - botY) * 0.9);
      }
      kPos.needsUpdate = true;
      kUv.needsUpdate = true;
      skirtGeo.computeVertexNormals();

      const mesh = pebblesRef.current;
      if (mesh && pebbleDef.count > 0 && pebbleDef.colors.length > 0) {
        const count = Math.min(MAX_PEBBLE_COUNT, pebbleDef.count);
        const sMult = pebbleDef.scale;
        for (let i = 0; i < count; i++) {
          const seed = (i * 9301 + 49297) % 233280;
          const r1 = seed / 233280;
          const r2 = ((seed * 7 + 13) % 233280) / 233280;
          const r3 = ((seed * 19 + 71) % 233280) / 233280;
          const x = (r1 - 0.5) * (tankWidth - 0.85);
          const z = (r2 - 0.5) * (tankDepth - 0.78);
          const y = groundHeightAt(x, z) + 0.012;
          _dummy.position.set(x, y, z);
          _dummy.rotation.set(r3 * 2, r1 * 6, r2 * 2);
          _dummy.scale.set(
            (0.8 + r3 * 1.15) * sMult,
            (0.38 + r1 * 0.34) * sMult,
            (0.72 + r2 * 0.92) * sMult
          );
          _dummy.updateMatrix();
          mesh.setMatrixAt(i, _dummy.matrix);
        }
        mesh.instanceMatrix.needsUpdate = true;
        mesh.computeBoundingSphere();
      }
      if (airStoneRef.current) {
        const ax = halfW - 1.35;
        const az = -halfD + 0.95;
        airStoneRef.current.position.y = groundHeightAt(ax, az) + 0.04;
      }
    }

    // Sample continuous 24h day/night cycle without React re-renders
    const hour = useGameStore.getState().settings.timeOfDay;
    sampleDayNightInto(hour, _daySample);
    const nf = _daySample.nightFactor;
    const lerpRate = Math.min(1, dt * 4);

    // Animate caustics tinted by day/night cycle & lamp upgrade
    causticsMaterial.uniforms.uTime.value = t;
    const lampBoost = hasLamp ? 1.28 : 1.0;
    causticsMaterial.uniforms.uIntensity.value =
      (0.08 + cleanRatio * 0.2) * _daySample.causticBoost * lampBoost;
    _causticCol.copy(_daySample.causticColor);
    if (customization.lampStyle === 'planted_spectrum') {
      _lampTarget.set('#f2c7eb');
      _causticCol.lerp(_lampTarget, 0.28);
    } else if (customization.lampStyle === 'lunar_blue') {
      _lampTarget.set('#78c4f5');
      _causticCol.lerp(_lampTarget, 0.42);
    } else if (customization.lampStyle === 'warm_pendant') {
      _lampTarget.set('#ffe2a8');
      _causticCol.lerp(_lampTarget, 0.3);
    }
    causticsMaterial.uniforms.uColor.value.lerp(_causticCol, lerpRate);

    // Blend chosen backdrop theme cleanly with current time-of-day
    const theme = BACKDROP_TINTS[customization.backdropTheme];
    _themeTop.set(theme.top);
    _themeMid.set(theme.mid);
    _themeBot.set(theme.bot);

    _cleanTop.copy(_daySample.backTop).lerp(_themeTop, 0.5 * (1 - nf * 0.45));
    _cleanMid.copy(_daySample.backMid).lerp(_themeMid, 0.55 * (1 - nf * 0.45));
    _cleanBot.copy(_daySample.backBot).lerp(_themeBot, 0.55 * (1 - nf * 0.45));

    _mixTop.copy(_dirtyTop).lerp(_cleanTop, cleanRatio);
    _mixMid.copy(_dirtyMid).lerp(_cleanMid, cleanRatio);
    _mixBot.copy(_dirtyBot).lerp(_cleanBot, cleanRatio);

    backdropMaterial.uniforms.uTopColor.value.lerp(nf > 0.6 ? _cleanTop : _mixTop, lerpRate);
    backdropMaterial.uniforms.uMidColor.value.lerp(nf > 0.6 ? _cleanMid : _mixMid, lerpRate);
    backdropMaterial.uniforms.uBotColor.value.lerp(nf > 0.6 ? _cleanBot : _mixBot, lerpRate);

    shaftMaterial.uniforms.uTime.value = t;
    shaftMaterial.uniforms.uOpacity.value =
      (0.03 + cleanRatio * 0.075) * THREE.MathUtils.lerp(lampBoost, 0.55, nf);
    shaftMaterial.uniforms.uColor.value.lerp(_causticCol, lerpRate);
    if (shaftsGroupRef.current) {
      const targetSlant = getSolarRaySlant(hour);
      shaftsGroupRef.current.rotation.z = THREE.MathUtils.lerp(
        shaftsGroupRef.current.rotation.z,
        targetSlant,
        lerpRate * 0.8
      );
    }

    // Update Snell's Window water surface optics
    _waterTarget.copy(_dayWater).lerp(_nightWater, nf);
    waterSurfaceMaterial.uniforms.uTime.value = t;
    waterSurfaceMaterial.uniforms.uWaterColor.value.lerp(_waterTarget, lerpRate);
    waterSurfaceMaterial.uniforms.uSpecColor.value.lerp(_causticCol, lerpRate * 0.65);
    waterSurfaceMaterial.uniforms.uBurst.value = burstTimerRef.current > 0 ? 1 : 0;
    waterSurfaceMaterial.uniforms.uOutflowPos.value.set(halfW - 0.56, -halfD + 1.29);
    waterSurfaceMaterial.uniforms.uStonePos.value.set(halfW - 1.35, -halfD + 0.95);
    frontGlassMaterial.uniforms.uTint.value.lerp(_waterTarget, lerpRate * 0.5);

    if (moteMatRef.current) {
      _moteTarget.copy(_dayMote).lerp(_nightMote, nf);
      moteMatRef.current.color.lerp(_moteTarget, lerpRate);
    }
    if (edgeMatRef.current) {
      _edgeTarget.set('#9fc2c0').lerp(_nightWater, nf * 0.7);
      edgeMatRef.current.color.lerp(_edgeTarget, lerpRate);
    }

    // Update overhead lamp emissive tint based on lamp style & night intensity
    const lampEmissive = _daySample.lampIntensity * (hasLamp ? 1.25 : 1.0);
    if (customization.lampStyle === 'planted_spectrum') {
      _lampTarget.set('#f2b8e8');
    } else if (customization.lampStyle === 'lunar_blue') {
      _lampTarget.set('#78c4ff');
    } else if (customization.lampStyle === 'warm_pendant') {
      _lampTarget.set('#ffd48c');
    } else {
      _lampTarget.copy(_daySample.lampColor);
    }
    if (lampStripMatRef.current) {
      lampStripMatRef.current.color.copy(_lampTarget);
      lampStripMatRef.current.emissive.copy(_lampTarget);
      lampStripMatRef.current.emissiveIntensity = lampEmissive;
    }
    if (pendantMatARef.current) {
      pendantMatARef.current.color.copy(_lampTarget);
      pendantMatARef.current.emissive.copy(_lampTarget);
      pendantMatARef.current.emissiveIntensity = lampEmissive * 1.15;
    }
    if (pendantMatBRef.current) {
      pendantMatBRef.current.color.copy(_lampTarget);
      pendantMatBRef.current.emissive.copy(_lampTarget);
      pendantMatBRef.current.emissiveIntensity = lampEmissive * 1.15;
    }

    if (waterSurfaceRef.current) {
      const pos = waterSurfaceGeo.attributes.position;
      const amp = burstTimerRef.current > 0 ? 0.044 : 0.022;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i);
        const z = pos.getZ(i);
        const wave =
          Math.sin(x * 1.45 + t * 1.7) * Math.cos(z * 1.8 + t * 1.3) * amp +
          Math.sin(x * 2.8 - t * 2.2) * (amp * 0.4);
        pos.setY(i, wave);
      }
      pos.needsUpdate = true;
      waterSurfaceGeo.computeVertexNormals();
    }

    if (bubblesRef.current && showBubbles) {
      const burstBoost = burstTimerRef.current > 0 ? 2.1 : 1.0;
      const baseOriginX = halfW - 1.35;
      const baseOriginZ = -halfD + 0.95;
      for (let i = 0; i < BUBBLE_COUNT; i++) {
        if (i >= activeBubbleCount) {
          _dummy.position.set(0, -50, 0);
          _dummy.scale.setScalar(0.001);
          _dummy.updateMatrix();
          bubblesRef.current.setMatrixAt(i, _dummy.matrix);
          continue;
        }
        const seed = bubbleSeeds[i];
        const cycleLen = WATER_SURFACE_Y - -1.42;
        const progress = ((t * seed.speed * burstBoost + seed.phase) % cycleLen) / cycleLen;
        const by = -1.42 + progress * cycleLen;
        // Sample water current so rising bubbles bow sideways inside the lily-pipe outflow!
        const bFlow = sampleWaterCurrent(baseOriginX + seed.offsetX, by, baseOriginZ + seed.offsetZ, {
          hasBioFilter,
          hasAerator,
          tankWidth,
          tankDepth,
          out: _envCurrent,
        });
        const driftScale = 0.65 * progress * (0.6 + progress);
        const bx = THREE.MathUtils.clamp(
          baseOriginX +
            seed.offsetX +
            bFlow.vx * driftScale +
            Math.sin(t * seed.wobble + seed.phase) * 0.08 * (0.4 + progress),
          -halfW + 0.25,
          halfW - 0.25
        );
        const bz = THREE.MathUtils.clamp(
          baseOriginZ +
            seed.offsetZ +
            bFlow.vz * driftScale +
            Math.cos(t * seed.wobble * 0.8 + seed.phase) * 0.06,
          -halfD + 0.25,
          halfD - 0.25
        );
        const s = seed.radius * (0.75 + progress * 0.55) * (burstTimerRef.current > 0 ? 1.3 : 1);
        _dummy.position.set(bx, by, bz);
        _dummy.scale.setScalar(s);
        _dummy.updateMatrix();
        bubblesRef.current.setMatrixAt(i, _dummy.matrix);
      }
      bubblesRef.current.instanceMatrix.needsUpdate = true;
    }

    if (motesRef.current) {
      const pos = motesGeo.attributes.position as THREE.BufferAttribute;
      const maxX = halfW - 0.28;
      const maxZ = halfD - 0.28;
      for (let i = 0; i < MOTE_COUNT; i++) {
        let mx = pos.getX(i);
        let my = pos.getY(i);
        let mz = pos.getZ(i);
        const flow = sampleWaterCurrent(mx, my, mz, {
          hasBioFilter,
          hasAerator,
          tankWidth,
          tankDepth,
          out: _envCurrent,
        });
        mx += (flow.vx * 0.95 + Math.sin(t * 0.35 + i) * 0.03) * dt;
        my += (flow.vy * 0.85 + Math.cos(t * 0.28 + i * 1.3) * 0.025) * dt;
        mz += (flow.vz * 0.85 + Math.sin(t * 0.22 + i * 0.7) * 0.02) * dt;

        // Softly wrap motes inside the water column so gyre drift never drains one side
        if (mx < -maxX) mx = maxX - 0.08;
        if (mx > maxX) mx = -maxX + 0.08;
        if (mz < -maxZ) mz = maxZ - 0.08;
        if (mz > maxZ) mz = -maxZ + 0.08;
        if (my < TANK_FLOOR_Y + 0.45 || my > WATER_SURFACE_Y - 0.14) {
          mx = moteBase[i * 3];
          my = moteBase[i * 3 + 1];
          mz = moteBase[i * 3 + 2];
        }
        pos.setXYZ(i, mx, my, mz);
      }
      pos.needsUpdate = true;
    }

    // Cozy animated Nerite snails slowly meandering along the sandy floor
    if (snailARef.current) {
      const sx = -1.2 + Math.sin(t * 0.09) * 1.1;
      const sz = 0.85 + Math.cos(t * 0.07) * 0.42;
      const sy = groundHeightAt(sx, sz) + 0.04;
      const heading = Math.atan2(Math.cos(t * 0.09) * 1.1 * 0.09, -Math.sin(t * 0.07) * 0.42 * 0.07);
      snailARef.current.position.set(sx, sy, sz);
      snailARef.current.rotation.y = heading;
    }
    if (snailBRef.current) {
      const sx = 1.65 + Math.cos(t * 0.08 + 1.2) * 0.9;
      const sz = 0.95 + Math.sin(t * 0.065 + 1.2) * 0.35;
      const sy = groundHeightAt(sx, sz) + 0.04;
      const heading = Math.atan2(-Math.sin(t * 0.08 + 1.2) * 0.9 * 0.08, Math.cos(t * 0.065 + 1.2) * 0.35 * 0.065);
      snailBRef.current.position.set(sx, sy, sz);
      snailBRef.current.rotation.y = heading;
    }
  });

  const algaeRatio = Math.max(0, Math.min(1, (algae - 10) / 90));
  const murkOpacity = Math.max(0, (0.9 - cleanRatio) * 0.24 + algaeRatio * 0.1);
  const murkColor = algaeRatio > 0.35 ? '#587846' : '#6f8054';
  const algaeFilmOpacity = Math.max(0, (algae - 16) / 84) * 0.2;
  const standCfg = STAND_TINTS[customization.standFinish];
  const frameCfg =
    customization.frameStyle === 'rimless' ? null : FRAME_COLORS[customization.frameStyle];

  return (
    <group name="tank_environment">
      {/* Aquatic Backglass Gradient Panel */}
      <mesh position={[0, 0, -halfD - 0.03]}>
        <planeGeometry args={[tankWidth - 0.04, TANK_HEIGHT - 0.04]} />
        <primitive object={backdropMaterial} attach="material" />
      </mesh>

      {/* Sculpted Sand/Gravel Substrate */}
      <mesh geometry={substrateGeo} receiveShadow>
        <meshStandardMaterial map={subTex} roughness={subDef.roughness} metalness={0.02} />
      </mesh>

      {/* Watertight vertical cross-section sand walls reaching flush to the glass floor */}
      <mesh geometry={skirtGeo} receiveShadow>
        <meshStandardMaterial
          map={subTex}
          color={subDef.grainColorB}
          roughness={Math.min(1, subDef.roughness + 0.05)}
          metalness={0.01}
          side={THREE.DoubleSide}
        />
      </mesh>

      {/* Scattered Customizable Stones & Pebbles */}
      <instancedMesh
        ref={pebblesRef}
        args={[pebbleGeo, undefined, MAX_PEBBLE_COUNT]}
        receiveShadow
      >
        <meshStandardMaterial color="#ffffff" roughness={0.68} />
      </instancedMesh>

      {/* Sealed bottom sand floor cap */}
      <mesh position={[0, TANK_FLOOR_Y + 0.015, 0]} receiveShadow>
        <boxGeometry args={[tankWidth - 0.08, 0.03, tankDepth - 0.08]} />
        <meshStandardMaterial color={subDef.grainColorB} roughness={0.96} />
      </mesh>

      {/* Animated Underwater Caustics */}
      <mesh geometry={causticsGeo} renderOrder={2}>
        <primitive object={causticsMaterial} attach="material" />
      </mesh>

      {/* Two cozy animated Nerite Snails */}
      <group ref={snailARef} scale={1.15}>
        <NeriteSnail shellColor="#b57a3f" stripeColor="#3d2b1d" />
      </group>
      <group ref={snailBRef} scale={0.95}>
        <NeriteSnail shellColor="#9c8a56" stripeColor="#352d1d" />
      </group>

      {/* Soft Volumetric Daylight Shafts (angled by solar elevation) */}
      {!lowQuality && (
        <group ref={shaftsGroupRef} position={[0, 0.25, -0.55]} renderOrder={3}>
          <mesh position={[-1.9, 0, 0]} rotation={[0, 0, -0.08]}>
            <planeGeometry args={[1.65, 3.3]} />
            <primitive object={shaftMaterial} attach="material" />
          </mesh>
          <mesh position={[0.1, 0, -0.15]} rotation={[0, 0, 0.02]}>
            <planeGeometry args={[2.1, 3.3]} />
            <primitive object={shaftMaterial} attach="material" />
          </mesh>
          <mesh position={[2.0, 0, 0.1]} rotation={[0, 0, 0.09]}>
            <planeGeometry args={[1.5, 3.3]} />
            <primitive object={shaftMaterial} attach="material" />
          </mesh>
        </group>
      )}

      {/* Subtle Beer-Lambert Turbidity & Chlorophyll Absorption Overlay */}
      {murkOpacity > 0.005 && (
        <mesh position={[0, -0.15, 0]} renderOrder={4}>
          <boxGeometry args={[tankWidth - 0.1, WATER_SURFACE_Y - TANK_FLOOR_Y - 0.1, tankDepth - 0.1]} />
          <meshBasicMaterial color={murkColor} transparent opacity={murkOpacity} depthWrite={false} />
        </mesh>
      )}

      {/* Subtle Green Algae Film on glass edges when algae builds up */}
      {algaeFilmOpacity > 0.006 && (
        <group renderOrder={7}>
          <mesh position={[0, -0.05, halfD - 0.015]}>
            <planeGeometry args={[tankWidth - 0.08, TANK_HEIGHT - 0.18]} />
            <meshBasicMaterial color="#6a8a52" transparent opacity={algaeFilmOpacity * 0.65} depthWrite={false} />
          </mesh>
          <mesh position={[-halfW + 0.015, -0.05, 0]} rotation={[0, Math.PI / 2, 0]}>
            <planeGeometry args={[tankDepth - 0.08, TANK_HEIGHT - 0.18]} />
            <meshBasicMaterial color="#5c7d44" transparent opacity={algaeFilmOpacity} depthWrite={false} />
          </mesh>
          <mesh position={[halfW - 0.015, -0.05, 0]} rotation={[0, -Math.PI / 2, 0]}>
            <planeGeometry args={[tankDepth - 0.08, TANK_HEIGHT - 0.18]} />
            <meshBasicMaterial color="#5c7d44" transparent opacity={algaeFilmOpacity} depthWrite={false} />
          </mesh>
        </group>
      )}

      {/* Optical Top Water Surface (Fresnel + Snell's Window + Capillary Ripples) */}
      <mesh
        ref={waterSurfaceRef}
        geometry={waterSurfaceGeo}
        position={[0, WATER_SURFACE_Y, 0]}
        renderOrder={5}
      >
        <primitive object={waterSurfaceMaterial} attach="material" />
      </mesh>

      {/* Air stone diffuser tucked neatly behind back-right corner */}
      <group
        ref={airStoneRef}
        position={[
          halfW - 1.35,
          groundHeightAt(halfW - 1.35, -halfD + 0.95) + 0.04,
          -halfD + 0.95,
        ]}
      >
        <mesh>
          <cylinderGeometry args={[0.14, 0.16, 0.09, 12]} />
          <meshStandardMaterial color={hasAerator ? '#3c5459' : '#586366'} roughness={0.85} />
        </mesh>
        <mesh position={[0, 0.05, 0]}>
          <cylinderGeometry args={[0.095, 0.095, 0.032, 12]} />
          <meshStandardMaterial
            color={hasAerator ? '#cbe8ec' : '#b4c8c9'}
            roughness={0.5}
          />
        </mesh>
      </group>

      {/* Glass Lily-Pipe Filter Outflow (upper right edge) */}
      <group position={[halfW - 0.12, TANK_TOP_Y - 0.02, -halfD + 1.12]}>
        <mesh geometry={lilyPipeGeo}>
          <meshPhysicalMaterial
            color={hasBioFilter ? '#d8f2ee' : '#e6f2f2'}
            roughness={0.08}
            transparent
            opacity={0.45}
            clearcoat={1}
          />
        </mesh>
        {/* Flared glass bell lip */}
        <mesh position={[-0.45, -0.38, 0.17]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.14, 0.065, 0.22, 14, 1, true]} />
          <meshPhysicalMaterial
            color="#e2f7f5"
            roughness={0.06}
            transparent
            opacity={0.42}
            side={THREE.DoubleSide}
          />
        </mesh>
        {/* Filter intake tube with subtle slotted strainer */}
        <mesh position={[-0.12, -1.15, -0.32]}>
          <cylinderGeometry args={[0.052, 0.052, 2.3, 10]} />
          <meshPhysicalMaterial color="#d2ebe9" roughness={0.12} transparent opacity={0.42} />
        </mesh>
        {hasBioFilter && (
          <mesh position={[-0.12, -2.18, -0.32]}>
            <cylinderGeometry args={[0.095, 0.095, 0.28, 12]} />
            <meshStandardMaterial color="#2b3838" roughness={0.92} />
          </mesh>
        )}
      </group>

      {/* Hanging Glass Thermometer (front-left edge) reacting dynamically to temperature */}
      <group position={[-halfW + 0.18, 0.85, halfD - 0.22]}>
        {/* Glass cylinder body */}
        <mesh>
          <cylinderGeometry args={[0.042, 0.042, 1.05, 10]} />
          <meshPhysicalMaterial color="#edf7f7" roughness={0.08} transparent opacity={0.55} />
        </mesh>
        {/* Bottom bulb */}
        <mesh position={[0, -0.52, 0]}>
          <sphereGeometry args={[0.062, 10, 10]} />
          <meshStandardMaterial color="#c94b3b" roughness={0.25} />
        </mesh>
        {/* Dynamic crimson thermometer column */}
        <mesh position={[0, -0.45 + tempRatio * 0.36, 0]}>
          <cylinderGeometry args={[0.015, 0.015, 0.16 + tempRatio * 0.72, 6]} />
          <meshStandardMaterial color="#c94b3b" roughness={0.2} />
        </mesh>
        {/* Suction mount */}
        <mesh position={[-0.08, 0.25, 0]} rotation={[0, 0, Math.PI / 2]}>
          <cylinderGeometry args={[0.055, 0.055, 0.08, 10]} />
          <meshStandardMaterial color="#2d3332" roughness={0.8} />
        </mesh>
      </group>

      {/* Instanced Rising Air Bubbles */}
      {showBubbles && (
        <instancedMesh
          ref={bubblesRef}
          args={[undefined, undefined, BUBBLE_COUNT]}
          frustumCulled={false}
          renderOrder={6}
        >
          <sphereGeometry args={[1, 8, 8]} />
          <meshPhysicalMaterial
            color="#e8fafc"
            roughness={0.05}
            metalness={0.08}
            transparent
            opacity={0.55}
            depthWrite={false}
          />
        </instancedMesh>
      )}

      {/* Gentle Floating Motes */}
      <points ref={motesRef} geometry={motesGeo} renderOrder={4}>
        <pointsMaterial
          ref={moteMatRef}
          color="#f2f8ec"
          size={0.036}
          transparent
          opacity={0.42}
          depthWrite={false}
          sizeAttenuation
        />
      </points>

      {/* Rimless Crystal Glass Tank Panels */}
      <group name="glass_panels" renderOrder={8}>
        <mesh position={[-halfW, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[tankDepth, TANK_HEIGHT]} />
          <meshPhysicalMaterial
            color="#d8eeec"
            transparent
            opacity={0.14}
            roughness={0.05}
            clearcoat={1}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh position={[halfW, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
          <planeGeometry args={[tankDepth, TANK_HEIGHT]} />
          <meshPhysicalMaterial
            color="#d8eeec"
            transparent
            opacity={0.14}
            roughness={0.05}
            clearcoat={1}
            depthWrite={false}
            side={THREE.DoubleSide}
          />
        </mesh>
        <mesh position={[0, 0, halfD]}>
          <planeGeometry args={[tankWidth, TANK_HEIGHT]} />
          <primitive object={frontGlassMaterial} attach="material" />
        </mesh>
      </group>

      {/* Crisp mitered glass rim edges */}
      <lineSegments geometry={tankEdgesGeo} renderOrder={9}>
        <lineBasicMaterial ref={edgeMatRef} color="#9fc2c0" transparent opacity={0.58} />
      </lineSegments>

      {/* Optional Architectural Frame Trim (Obsidian / Brass / Walnut) */}
      {frameCfg && (
        <group name="tank_frame_trim" renderOrder={10}>
          {[TANK_TOP_Y + 0.03, TANK_FLOOR_Y - 0.02].map((ry) => (
            <group key={ry} position={[0, ry, 0]}>
              <mesh position={[0, 0, halfD + 0.02]}>
                <boxGeometry args={[tankWidth + 0.12, 0.08, 0.06]} />
                <meshStandardMaterial {...frameCfg} />
              </mesh>
              <mesh position={[0, 0, -halfD - 0.02]}>
                <boxGeometry args={[tankWidth + 0.12, 0.08, 0.06]} />
                <meshStandardMaterial {...frameCfg} />
              </mesh>
              <mesh position={[-halfW - 0.02, 0, 0]}>
                <boxGeometry args={[0.06, 0.08, tankDepth + 0.1]} />
                <meshStandardMaterial {...frameCfg} />
              </mesh>
              <mesh position={[halfW + 0.02, 0, 0]}>
                <boxGeometry args={[0.06, 0.08, tankDepth + 0.1]} />
                <meshStandardMaterial {...frameCfg} />
              </mesh>
            </group>
          ))}
          {[
            [-halfW - 0.02, halfD + 0.02],
            [halfW + 0.02, halfD + 0.02],
            [-halfW - 0.02, -halfD - 0.02],
            [halfW + 0.02, -halfD - 0.02],
          ].map(([cx, cz], idx) => (
            <mesh key={idx} position={[cx, 0, cz]}>
              <boxGeometry args={[0.065, TANK_HEIGHT + 0.1, 0.065]} />
              <meshStandardMaterial {...frameCfg} />
            </mesh>
          ))}
        </group>
      )}

      {/* Waterline meniscus accent strip */}
      <mesh position={[0, WATER_SURFACE_Y, halfD + 0.005]} renderOrder={9}>
        <planeGeometry args={[tankWidth, 0.032]} />
        <meshBasicMaterial color="#d8f2f2" transparent opacity={0.5} depthWrite={false} />
      </mesh>

      {/* Crafted Credenza Stand & Cozy Studio Props */}
      <group name="oak_stand" position={[0, TANK_FLOOR_Y, 0]}>
        <mesh position={[0, -0.025, 0]}>
          <boxGeometry args={[tankWidth + 0.06, 0.05, tankDepth + 0.06]} />
          <meshStandardMaterial color="#2b302f" roughness={0.85} />
        </mesh>
        <mesh position={[0, -0.14, 0]} receiveShadow>
          <boxGeometry args={[tankWidth + 0.56, 0.18, tankDepth + 0.42]} />
          <meshStandardMaterial
            map={standCfg.useWood ? woodTex : null}
            color={standCfg.top}
            roughness={standCfg.useWood ? 0.62 : 0.72}
            metalness={0.04}
          />
        </mesh>
        <mesh position={[0, -0.24, tankDepth / 2 + 0.18]}>
          <boxGeometry args={[tankWidth + 0.52, 0.028, 0.03]} />
          <meshStandardMaterial color={standCfg.trim} metalness={0.78} roughness={0.28} />
        </mesh>
        {/* Cabinet body with dual doors & brass pulls */}
        <mesh position={[0, -1.62, 0]} receiveShadow>
          <boxGeometry args={[tankWidth + 0.28, 2.76, tankDepth + 0.14]} />
          <meshStandardMaterial
            map={standCfg.useWood ? woodTex : null}
            color={standCfg.body}
            roughness={0.68}
          />
        </mesh>
        <mesh position={[0, -1.62, tankDepth / 2 + 0.08]}>
          <boxGeometry args={[0.025, 2.65, 0.02]} />
          <meshStandardMaterial color={standCfg.seam} roughness={0.8} />
        </mesh>
        {[-0.22, 0.22].map((px) => (
          <mesh key={px} position={[px, -1.25, tankDepth / 2 + 0.11]}>
            <cylinderGeometry args={[0.028, 0.028, 0.14, 8]} />
            <meshStandardMaterial color={standCfg.trim} metalness={0.82} roughness={0.26} />
          </mesh>
        ))}

        {/* Small cozy ceramic fish-food jar resting beside the tank */}
        <group position={[halfW + 0.95, 0.02, -0.5]}>
          <mesh position={[0, 0.28, 0]} castShadow>
            <cylinderGeometry args={[0.22, 0.24, 0.56, 16]} />
            <meshStandardMaterial color="#f0ebe1" roughness={0.45} />
          </mesh>
          <mesh position={[0, 0.59, 0]}>
            <cylinderGeometry args={[0.19, 0.21, 0.1, 14]} />
            <meshStandardMaterial color="#9e7a52" roughness={0.75} />
          </mesh>
          <mesh position={[0, 0.28, 0.23]} rotation={[0, 0, 0]}>
            <planeGeometry args={[0.24, 0.16]} />
            <meshStandardMaterial color="#d8c3a0" roughness={0.85} />
          </mesh>
        </group>
      </group>

      {/* Customizable Overhead Aquascape Lighting Fixture */}
      <group name="overhead_light" position={[0, TANK_TOP_Y + 0.68, -0.1]}>
        {customization.lampStyle === 'warm_pendant' ? (
          <group>
            {[-1.85, 1.85].map((px, idx) => (
              <group key={px} position={[px, 0.18, 0]}>
                {/* Hanging brass cord */}
                <mesh position={[0, 1.25, 0]}>
                  <cylinderGeometry args={[0.016, 0.016, 2.5, 6]} />
                  <meshStandardMaterial color="#3c3530" roughness={0.6} />
                </mesh>
                {/* Brushed brass bell shade */}
                <mesh castShadow>
                  <cylinderGeometry args={[0.18, 0.56, 0.42, 20]} />
                  <meshStandardMaterial color="#b8914e" metalness={0.82} roughness={0.28} />
                </mesh>
                {/* Glowing warm dome bulb */}
                <mesh position={[0, -0.2, 0]}>
                  <sphereGeometry args={[0.18, 12, 10]} />
                  <meshStandardMaterial
                    ref={idx === 0 ? pendantMatARef : pendantMatBRef}
                    color="#ffd48c"
                    emissive="#ffd48c"
                    emissiveIntensity={1.6}
                    roughness={0.18}
                  />
                </mesh>
              </group>
            ))}
          </group>
        ) : (
          <group>
            <mesh castShadow>
              <boxGeometry args={[tankWidth - (hasLamp ? 0.45 : 0.85), 0.1, 0.42]} />
              <meshStandardMaterial
                color={
                  customization.lampStyle === 'planted_spectrum'
                    ? '#2f2d36'
                    : customization.lampStyle === 'lunar_blue'
                    ? '#242e38'
                    : '#3c4444'
                }
                metalness={0.72}
                roughness={0.32}
              />
            </mesh>
            <mesh position={[0, -0.052, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <planeGeometry args={[tankWidth - (hasLamp ? 0.65 : 1.05), 0.26]} />
              <meshStandardMaterial
                ref={lampStripMatRef}
                color="#fff8e3"
                emissive="#fff8e3"
                emissiveIntensity={1.55}
                roughness={0.2}
              />
            </mesh>
            {[-halfW + 1.05, halfW - 1.05].map((wx) => (
              <mesh key={wx} position={[wx, 1.4, 0]}>
                <cylinderGeometry args={[0.01, 0.01, 2.8, 6]} />
                <meshStandardMaterial color="#7d8485" metalness={0.85} roughness={0.25} />
              </mesh>
            ))}
          </group>
        )}

        {/* Discreet side heater tube mounted inside rear-left corner */}
        <group position={[-halfW + 0.38, -1.95, -halfD + 0.42]}>
          <mesh>
            <cylinderGeometry args={[0.06, 0.06, 1.75, 10]} />
            <meshStandardMaterial color="#2b3133" roughness={0.38} metalness={0.3} />
          </mesh>
          <mesh position={[0, 0.82, 0]}>
            <cylinderGeometry args={[0.072, 0.072, 0.16, 10]} />
            <meshStandardMaterial color="#1d2224" roughness={0.45} />
          </mesh>
          <mesh position={[0, 0.56, 0]}>
            <cylinderGeometry args={[0.064, 0.064, 0.07, 10]} />
            <meshStandardMaterial
              color="#d97b42"
              emissive="#d96b34"
              emissiveIntensity={0.45 + tempRatio * 0.85}
            />
          </mesh>
        </group>
      </group>
    </group>
  );
}

function NeriteSnail({ shellColor, stripeColor }: { shellColor: string; stripeColor: string }) {
  return (
    <group>
      {/* Soft snail body */}
      <mesh position={[0, 0.018, 0.02]}>
        <boxGeometry args={[0.065, 0.028, 0.14]} />
        <meshStandardMaterial color="#594e3f" roughness={0.82} />
      </mesh>
      {/* Spiral shell */}
      <mesh position={[0, 0.065, -0.01]} rotation={[0.15, 0, Math.PI / 2]}>
        <sphereGeometry args={[0.068, 12, 10]} />
        <meshStandardMaterial color={shellColor} roughness={0.42} />
      </mesh>
      {/* Accent shell band */}
      <mesh position={[0, 0.068, -0.01]} rotation={[0.15, 0, 0]}>
        <torusGeometry args={[0.064, 0.01, 6, 14]} />
        <meshStandardMaterial color={stripeColor} roughness={0.5} />
      </mesh>
    </group>
  );
}
