import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { SUBSTRATE_MAP } from '../../data/decorations';
import { useGameStore } from '../../store/gameStore';
import type { BackdropThemeId, StandFinishId, TankFrameStyle } from '../../types/game';
import { createSampledDayNight, sampleDayNightInto } from '../../utils/dayNight';
import {
  groundHeightAt,
  TANK_DEPTH,
  TANK_FLOOR_Y,
  TANK_HALF_D,
  TANK_HALF_W,
  TANK_HEIGHT,
  TANK_TOP_Y,
  TANK_WIDTH,
  WATER_SURFACE_Y,
} from '../../utils/terrain';
import { getOakWoodTexture, getSubstrateTexture } from '../../utils/textures';

const BUBBLE_COUNT = 64;
const MOTE_COUNT = 75;
const MICRO_PEBBLE_COUNT = 54;

const _dummy = new THREE.Object3D();
const _daySample = createSampledDayNight();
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
  const waterMatRef = useRef<THREE.MeshPhysicalMaterial>(null);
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
  const burstTimerRef = useRef(0);
  const prevCleanTickRef = useRef(cleanBurstTick);

  useEffect(() => {
    if (cleanBurstTick !== prevCleanTickRef.current) {
      prevCleanTickRef.current = cleanBurstTick;
      burstTimerRef.current = 2.6;
    }
  }, [cleanBurstTick]);

  // 1. Sculpted undulating substrate mesh matching groundHeightAt(x, z)
  const { substrateGeo, causticsGeo } = useMemo(() => {
    const segX = lowQuality ? 24 : 40;
    const segZ = lowQuality ? 14 : 24;
    const plane = new THREE.PlaneGeometry(TANK_WIDTH - 0.08, TANK_DEPTH - 0.08, segX, segZ);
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

    return { substrateGeo: plane, causticsGeo: caustics };
  }, [lowQuality]);

  // Scattered tiny river pebbles across the substrate
  const pebbleGeo = useMemo(() => new THREE.DodecahedronGeometry(0.055, 1), []);
  useEffect(() => {
    if (!pebblesRef.current) return;
    const palette = ['#b5a182', '#7e7d74', '#9c866a', '#6d736e', '#c9b698'];
    const c = new THREE.Color();
    for (let i = 0; i < MICRO_PEBBLE_COUNT; i++) {
      const seed = (i * 9301 + 49297) % 233280;
      const r1 = seed / 233280;
      const r2 = ((seed * 7 + 13) % 233280) / 233280;
      const r3 = ((seed * 19 + 71) % 233280) / 233280;
      const x = (r1 - 0.5) * (TANK_WIDTH - 0.9);
      const z = (r2 - 0.5) * (TANK_DEPTH - 0.8);
      const y = groundHeightAt(x, z) + 0.01;
      _dummy.position.set(x, y, z);
      _dummy.rotation.set(r3 * 2, r1 * 6, r2 * 2);
      _dummy.scale.set(0.8 + r3 * 1.1, 0.38 + r1 * 0.32, 0.7 + r2 * 0.9);
      _dummy.updateMatrix();
      pebblesRef.current.setMatrixAt(i, _dummy.matrix);
      c.set(palette[i % palette.length]);
      pebblesRef.current.setColorAt(i, c);
    }
    pebblesRef.current.instanceMatrix.needsUpdate = true;
    if (pebblesRef.current.instanceColor) pebblesRef.current.instanceColor.needsUpdate = true;
    pebblesRef.current.computeBoundingSphere();
  }, [substrateId]);

  useEffect(() => {
    return () => {
      substrateGeo.dispose();
      causticsGeo.dispose();
      pebbleGeo.dispose();
    };
  }, [substrateGeo, causticsGeo, pebbleGeo]);

  // 2. Animated underwater caustics GLSL shader
  const causticsMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uTime: { value: 0 },
        uIntensity: { value: 0.24 },
        uColor: { value: new THREE.Color('#c8f2f0') },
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
        uniform float uIntensity;
        uniform vec3 uColor;
        varying vec2 vUv;

        float causticWave(vec2 p, float t) {
          float w = 0.0;
          w += sin(p.x * 7.2 + t * 0.9 + cos(p.y * 5.8 - t * 0.7));
          w += sin(p.y * 8.1 - t * 0.8 + sin(p.x * 6.4 + t * 0.6));
          w += cos((p.x + p.y) * 5.5 + t * 0.5);
          return pow(clamp((w / 3.0) * 0.5 + 0.5, 0.0, 1.0), 4.0);
        }

        void main() {
          vec2 p = vUv * vec2(2.6, 1.4);
          float c1 = causticWave(p, uTime);
          float c2 = causticWave(p * 1.35 + vec2(3.1, 1.7), uTime * 1.15);
          float pattern = max(c1, c2 * 0.85);
          float edgeFade = smoothstep(0.0, 0.08, vUv.x) * smoothstep(1.0, 0.92, vUv.x)
                         * smoothstep(0.0, 0.1, vUv.y) * smoothstep(1.0, 0.9, vUv.y);
          gl_FragColor = vec4(uColor, pattern * uIntensity * edgeFade);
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
    const g = new THREE.PlaneGeometry(TANK_WIDTH - 0.08, TANK_DEPTH - 0.08, 24, 12);
    g.rotateX(-Math.PI / 2);
    return g;
  }, []);

  const shaftMaterial = useMemo(() => {
    return new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      uniforms: {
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
        uniform float uOpacity;
        uniform vec3 uColor;
        varying vec2 vUv;
        void main() {
          float vert = smoothstep(0.0, 0.85, vUv.y) * smoothstep(1.0, 0.88, vUv.y);
          float horiz = sin(vUv.x * 3.14159);
          float alpha = vert * pow(horiz, 1.6) * uOpacity;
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
      const x = (Math.random() - 0.5) * (TANK_WIDTH - 0.5);
      const y = -1.2 + Math.random() * 2.8;
      const z = (Math.random() - 0.5) * (TANK_DEPTH - 0.5);
      arr[i * 3] = base[i * 3] = x;
      arr[i * 3 + 1] = base[i * 3 + 1] = y;
      arr[i * 3 + 2] = base[i * 3 + 2] = z;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    return { motesGeo: geo, moteBase: base };
  }, []);

  const tankEdgesGeo = useMemo(() => {
    const box = new THREE.BoxGeometry(TANK_WIDTH, TANK_HEIGHT, TANK_DEPTH);
    const edges = new THREE.EdgesGeometry(box);
    box.dispose();
    return edges;
  }, []);

  useEffect(() => {
    return () => {
      causticsMaterial.dispose();
      backdropMaterial.dispose();
      waterSurfaceGeo.dispose();
      shaftMaterial.dispose();
      lilyPipeGeo.dispose();
      motesGeo.dispose();
      tankEdgesGeo.dispose();
    };
  }, [causticsMaterial, backdropMaterial, waterSurfaceGeo, shaftMaterial, lilyPipeGeo, motesGeo, tankEdgesGeo]);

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

    shaftMaterial.uniforms.uOpacity.value =
      (0.03 + cleanRatio * 0.07) * THREE.MathUtils.lerp(lampBoost, 0.55, nf);
    shaftMaterial.uniforms.uColor.value.lerp(_causticCol, lerpRate);

    if (waterMatRef.current) {
      _waterTarget.copy(_dayWater).lerp(_nightWater, nf);
      waterMatRef.current.color.lerp(_waterTarget, lerpRate);
    }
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
      const baseOriginX = 2.85;
      const baseOriginZ = -0.95;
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
        const bx =
          baseOriginX + seed.offsetX + Math.sin(t * seed.wobble + seed.phase) * 0.08 * (0.4 + progress);
        const bz = baseOriginZ + seed.offsetZ + Math.cos(t * seed.wobble * 0.8 + seed.phase) * 0.06;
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
      for (let i = 0; i < MOTE_COUNT; i++) {
        const bx = moteBase[i * 3];
        const by = moteBase[i * 3 + 1];
        const bz = moteBase[i * 3 + 2];
        pos.setXYZ(
          i,
          bx + Math.sin(t * 0.35 + i) * 0.14,
          by + Math.cos(t * 0.28 + i * 1.3) * 0.1,
          bz + Math.sin(t * 0.22 + i * 0.7) * 0.08
        );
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

  const murkOpacity = Math.max(0, (0.9 - cleanRatio) * 0.25);
  const algaeFilmOpacity = Math.max(0, (algae - 16) / 84) * 0.2;
  const standCfg = STAND_TINTS[customization.standFinish];
  const frameCfg =
    customization.frameStyle === 'rimless' ? null : FRAME_COLORS[customization.frameStyle];

  return (
    <group name="tank_environment">
      {/* Aquatic Backglass Gradient Panel */}
      <mesh position={[0, 0, -TANK_HALF_D - 0.03]}>
        <planeGeometry args={[TANK_WIDTH - 0.04, TANK_HEIGHT - 0.04]} />
        <primitive object={backdropMaterial} attach="material" />
      </mesh>

      {/* Sculpted Sand/Gravel Substrate */}
      <mesh geometry={substrateGeo} receiveShadow>
        <meshStandardMaterial map={subTex} roughness={subDef.roughness} metalness={0.02} />
      </mesh>

      {/* Scattered Micro-Pebbles for rich handcrafted texture */}
      <instancedMesh
        ref={pebblesRef}
        args={[pebbleGeo, undefined, MICRO_PEBBLE_COUNT]}
        receiveShadow
      >
        <meshStandardMaterial color="#ffffff" roughness={0.72} />
      </instancedMesh>

      {/* Solid substrate bed underneath */}
      <mesh position={[0, TANK_FLOOR_Y + 0.32, 0]} receiveShadow>
        <boxGeometry args={[TANK_WIDTH - 0.08, 0.62, TANK_DEPTH - 0.08]} />
        <meshStandardMaterial color={subDef.grainColorB} roughness={0.95} />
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

      {/* Soft Volumetric Daylight Shafts */}
      {!lowQuality && (
        <group position={[0, 0.25, -0.55]} renderOrder={3}>
          <mesh position={[-1.9, 0, 0]} rotation={[0, 0, -0.14]}>
            <planeGeometry args={[1.65, 3.3]} />
            <primitive object={shaftMaterial} attach="material" />
          </mesh>
          <mesh position={[0.1, 0, -0.15]} rotation={[0, 0, 0.06]}>
            <planeGeometry args={[2.1, 3.3]} />
            <primitive object={shaftMaterial} attach="material" />
          </mesh>
          <mesh position={[2.0, 0, 0.1]} rotation={[0, 0, 0.12]}>
            <planeGeometry args={[1.5, 3.3]} />
            <primitive object={shaftMaterial} attach="material" />
          </mesh>
        </group>
      )}

      {/* Subtle Water Murkiness Overlay */}
      {murkOpacity > 0.005 && (
        <mesh position={[0, -0.15, 0]} renderOrder={4}>
          <boxGeometry args={[TANK_WIDTH - 0.1, WATER_SURFACE_Y - TANK_FLOOR_Y - 0.1, TANK_DEPTH - 0.1]} />
          <meshBasicMaterial color="#6f8054" transparent opacity={murkOpacity} depthWrite={false} />
        </mesh>
      )}

      {/* Subtle Green Algae Film on glass edges when algae builds up */}
      {algaeFilmOpacity > 0.006 && (
        <group renderOrder={7}>
          <mesh position={[0, -0.05, TANK_HALF_D - 0.015]}>
            <planeGeometry args={[TANK_WIDTH - 0.08, TANK_HEIGHT - 0.18]} />
            <meshBasicMaterial color="#6a8a52" transparent opacity={algaeFilmOpacity * 0.65} depthWrite={false} />
          </mesh>
          <mesh position={[-TANK_HALF_W + 0.015, -0.05, 0]} rotation={[0, Math.PI / 2, 0]}>
            <planeGeometry args={[TANK_DEPTH - 0.08, TANK_HEIGHT - 0.18]} />
            <meshBasicMaterial color="#5c7d44" transparent opacity={algaeFilmOpacity} depthWrite={false} />
          </mesh>
          <mesh position={[TANK_HALF_W - 0.015, -0.05, 0]} rotation={[0, -Math.PI / 2, 0]}>
            <planeGeometry args={[TANK_DEPTH - 0.08, TANK_HEIGHT - 0.18]} />
            <meshBasicMaterial color="#5c7d44" transparent opacity={algaeFilmOpacity} depthWrite={false} />
          </mesh>
        </group>
      )}

      {/* Top Water Surface */}
      <mesh
        ref={waterSurfaceRef}
        geometry={waterSurfaceGeo}
        position={[0, WATER_SURFACE_Y, 0]}
        renderOrder={5}
      >
        <meshPhysicalMaterial
          ref={waterMatRef}
          color="#a8dede"
          roughness={0.08}
          metalness={0.05}
          transparent
          opacity={0.34}
          clearcoat={1}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>

      {/* Air stone diffuser tucked neatly behind back-right boulder */}
      <group position={[2.85, groundHeightAt(2.85, -0.95) + 0.04, -0.95]}>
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
      <group position={[TANK_HALF_W - 0.12, TANK_TOP_Y - 0.02, -0.78]}>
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
      <group position={[-TANK_HALF_W + 0.18, 0.85, TANK_HALF_D - 0.22]}>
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
        <mesh position={[-TANK_HALF_W, 0, 0]} rotation={[0, Math.PI / 2, 0]}>
          <planeGeometry args={[TANK_DEPTH, TANK_HEIGHT]} />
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
        <mesh position={[TANK_HALF_W, 0, 0]} rotation={[0, -Math.PI / 2, 0]}>
          <planeGeometry args={[TANK_DEPTH, TANK_HEIGHT]} />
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
        <mesh position={[0, 0, TANK_HALF_D]}>
          <planeGeometry args={[TANK_WIDTH, TANK_HEIGHT]} />
          <meshPhysicalMaterial
            color="#e6f5f4"
            transparent
            opacity={0.055}
            roughness={0.04}
            metalness={0.06}
            clearcoat={0.9}
            depthWrite={false}
          />
        </mesh>
      </group>

      {/* Crisp mitered glass rim edges */}
      <lineSegments geometry={tankEdgesGeo} renderOrder={9}>
        <lineBasicMaterial ref={edgeMatRef} color="#9fc2c0" transparent opacity={0.58} />
      </lineSegments>

      {/* Optional Architectural Frame Trim (Obsidian / Brass / Walnut) */}
      {frameCfg && (
        <group name="tank_frame_trim" renderOrder={10}>
          {/* Top & bottom front/back rails */}
          {[TANK_TOP_Y + 0.03, TANK_FLOOR_Y - 0.02].map((ry) => (
            <group key={ry} position={[0, ry, 0]}>
              <mesh position={[0, 0, TANK_HALF_D + 0.02]}>
                <boxGeometry args={[TANK_WIDTH + 0.12, 0.08, 0.06]} />
                <meshStandardMaterial {...frameCfg} />
              </mesh>
              <mesh position={[0, 0, -TANK_HALF_D - 0.02]}>
                <boxGeometry args={[TANK_WIDTH + 0.12, 0.08, 0.06]} />
                <meshStandardMaterial {...frameCfg} />
              </mesh>
              <mesh position={[-TANK_HALF_W - 0.02, 0, 0]}>
                <boxGeometry args={[0.06, 0.08, TANK_DEPTH + 0.1]} />
                <meshStandardMaterial {...frameCfg} />
              </mesh>
              <mesh position={[TANK_HALF_W + 0.02, 0, 0]}>
                <boxGeometry args={[0.06, 0.08, TANK_DEPTH + 0.1]} />
                <meshStandardMaterial {...frameCfg} />
              </mesh>
            </group>
          ))}
          {/* Four slim vertical corner posts */}
          {[
            [-TANK_HALF_W - 0.02, TANK_HALF_D + 0.02],
            [TANK_HALF_W + 0.02, TANK_HALF_D + 0.02],
            [-TANK_HALF_W - 0.02, -TANK_HALF_D - 0.02],
            [TANK_HALF_W + 0.02, -TANK_HALF_D - 0.02],
          ].map(([cx, cz], idx) => (
            <mesh key={idx} position={[cx, 0, cz]}>
              <boxGeometry args={[0.065, TANK_HEIGHT + 0.1, 0.065]} />
              <meshStandardMaterial {...frameCfg} />
            </mesh>
          ))}
        </group>
      )}

      {/* Waterline meniscus accent strip */}
      <mesh position={[0, WATER_SURFACE_Y, TANK_HALF_D + 0.005]} renderOrder={9}>
        <planeGeometry args={[TANK_WIDTH, 0.032]} />
        <meshBasicMaterial color="#d8f2f2" transparent opacity={0.5} depthWrite={false} />
      </mesh>

      {/* Crafted Credenza Stand & Cozy Studio Props */}
      <group name="oak_stand" position={[0, TANK_FLOOR_Y, 0]}>
        <mesh position={[0, -0.025, 0]}>
          <boxGeometry args={[TANK_WIDTH + 0.06, 0.05, TANK_DEPTH + 0.06]} />
          <meshStandardMaterial color="#2b302f" roughness={0.85} />
        </mesh>
        <mesh position={[0, -0.14, 0]} receiveShadow>
          <boxGeometry args={[TANK_WIDTH + 0.56, 0.18, TANK_DEPTH + 0.42]} />
          <meshStandardMaterial
            map={standCfg.useWood ? woodTex : null}
            color={standCfg.top}
            roughness={standCfg.useWood ? 0.62 : 0.72}
            metalness={0.04}
          />
        </mesh>
        <mesh position={[0, -0.24, TANK_DEPTH / 2 + 0.18]}>
          <boxGeometry args={[TANK_WIDTH + 0.52, 0.028, 0.03]} />
          <meshStandardMaterial color={standCfg.trim} metalness={0.78} roughness={0.28} />
        </mesh>
        {/* Cabinet body with dual doors & brass pulls */}
        <mesh position={[0, -1.62, 0]} receiveShadow>
          <boxGeometry args={[TANK_WIDTH + 0.28, 2.76, TANK_DEPTH + 0.14]} />
          <meshStandardMaterial
            map={standCfg.useWood ? woodTex : null}
            color={standCfg.body}
            roughness={0.68}
          />
        </mesh>
        <mesh position={[0, -1.62, TANK_DEPTH / 2 + 0.08]}>
          <boxGeometry args={[0.025, 2.65, 0.02]} />
          <meshStandardMaterial color={standCfg.seam} roughness={0.8} />
        </mesh>
        {/* Subtle door pulls */}
        {[-0.22, 0.22].map((px) => (
          <mesh key={px} position={[px, -1.25, TANK_DEPTH / 2 + 0.11]}>
            <cylinderGeometry args={[0.028, 0.028, 0.14, 8]} />
            <meshStandardMaterial color={standCfg.trim} metalness={0.82} roughness={0.26} />
          </mesh>
        ))}

        {/* Small cozy ceramic fish-food jar resting beside the tank */}
        <group position={[TANK_WIDTH / 2 + 0.95, 0.02, -0.5]}>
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
              <boxGeometry args={[TANK_WIDTH - (hasLamp ? 0.45 : 0.85), 0.1, 0.42]} />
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
              <planeGeometry args={[TANK_WIDTH - (hasLamp ? 0.65 : 1.05), 0.26]} />
              <meshStandardMaterial
                ref={lampStripMatRef}
                color="#fff8e3"
                emissive="#fff8e3"
                emissiveIntensity={1.55}
                roughness={0.2}
              />
            </mesh>
            {[-3.15, 3.15].map((wx) => (
              <mesh key={wx} position={[wx, 1.4, 0]}>
                <cylinderGeometry args={[0.01, 0.01, 2.8, 6]} />
                <meshStandardMaterial color="#7d8485" metalness={0.85} roughness={0.25} />
              </mesh>
            ))}
          </group>
        )}

        {/* Discreet side heater tube mounted inside rear-left corner */}
        <group position={[-3.82, -1.95, -1.48]}>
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
