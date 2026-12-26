import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { TANK_SIZE_MAP } from '../../data/decorations';
import { useGameStore } from '../../store/gameStore';
import type { RoomCatId } from '../../types/game';
import { createSampledDayNight, sampleDayNightInto } from '../../utils/dayNight';
import { TANK_FLOOR_Y } from '../../utils/terrain';

const FLOOR_Y = TANK_FLOOR_Y - 3.02;
const PERCH_Y = TANK_FLOOR_Y - 0.14;
const PERCH_H = PERCH_Y - FLOOR_Y;
const CUSHION_TOP_Y = 0.22;
const MODEL_CACHE_NAME = 'fish-out-cat-models-v2';
const GLTF_MAGIC = 0x46546c67; // "glTF" little-endian
const _daySample = createSampledDayNight();

/**
 * Bundled CC0 1.0 3D cat assets from https://github.com/mintdotgg/free-3d-models
 * See /public/models/ATTRIBUTION.md for individual source links and license.
 * Local bundled /models/*.glb is tried first (100% offline PWA / APK);
 * if a dev proxy returns 429 or an HTML auth redirect, we seamlessly fall back
 * to the exact immutable CORS-enabled CC0 CDN binary and cache it locally.
 */
const CAT_MODEL_CONFIG: Record<
  Exclude<RoomCatId, 'none'>,
  {
    localUrl: string;
    fallbackUrl: string;
    targetHeight: number;
    maxFootprint: number;
    rotationY: number;
  }
> = {
  ginger: {
    localUrl: '/models/orange-tabby-cat.glb',
    fallbackUrl:
      'https://cdn.mint.gg/owned-artifacts/6800f9c2e05640f40ff45c10cf75dc0788ba6476bbc899399d1c9dffd2ad47ca',
    targetHeight: 1.48,
    maxFootprint: 1.24,
    rotationY: 0.72,
  },
  tuxedo: {
    localUrl: '/models/tuxedo-cat.glb',
    fallbackUrl:
      'https://cdn.mint.gg/owned-artifacts/12a2089cf2043a477642c37599b56f17e982357ecc9e7410837c67bf68094039',
    targetHeight: 1.42,
    maxFootprint: 1.32,
    rotationY: 0.85,
  },
  cream: {
    localUrl: '/models/ragdoll-cat.glb',
    fallbackUrl:
      'https://cdn.mint.gg/owned-artifacts/01b1954d6e4512aae49119b352a504bd5f373652a70bcfaae06d806c93c0ae1b',
    targetHeight: 1.4,
    maxFootprint: 1.32,
    rotationY: 0.85,
  },
  calico: {
    localUrl: '/models/calico-cat.glb',
    fallbackUrl:
      'https://cdn.mint.gg/owned-artifacts/198fdcd5b27ca156cd5d71287225b81ceb5ebec15a20182191223cc6f13cdfd6',
    targetHeight: 1.44,
    maxFootprint: 1.32,
    rotationY: 0.82,
  },
};

const _gltfLoader = new GLTFLoader();
const _parsedModelCache = new Map<string, THREE.Group>();
const _inFlightLoads = new Map<string, Promise<THREE.Group | null>>();

function isGlbBuffer(buffer: ArrayBuffer): boolean {
  if (buffer.byteLength < 20) return false;
  return new DataView(buffer).getUint32(0, true) === GLTF_MAGIC;
}

function parseGltfBuffer(buffer: ArrayBuffer): Promise<THREE.Group> {
  return new Promise((resolve, reject) => {
    _gltfLoader.parse(
      buffer,
      '',
      (gltf) => resolve(gltf.scene),
      (err) => reject(err)
    );
  });
}

async function readCachedGlb(cacheKey: string): Promise<ArrayBuffer | null> {
  if (typeof caches === 'undefined') return null;
  try {
    const cache = await caches.open(MODEL_CACHE_NAME);
    const cached = await cache.match(cacheKey);
    if (!cached || !cached.ok) return null;
    const buffer = await cached.arrayBuffer();
    return isGlbBuffer(buffer) ? buffer : null;
  } catch {
    return null;
  }
}

async function writeCachedGlb(cacheKey: string, buffer: ArrayBuffer): Promise<void> {
  if (typeof caches === 'undefined' || !isGlbBuffer(buffer)) return;
  try {
    const cache = await caches.open(MODEL_CACHE_NAME);
    await cache.put(
      cacheKey,
      new Response(buffer.slice(0), {
        status: 200,
        headers: { 'Content-Type': 'model/gltf-binary' },
      })
    );
  } catch {
    // Ignore storage quota errors
  }
}

async function tryFetchGlb(url: string, isExternal: boolean): Promise<ArrayBuffer | null> {
  try {
    const res = await fetch(url, {
      mode: isExternal ? 'cors' : 'same-origin',
      credentials: isExternal ? 'omit' : 'same-origin',
      cache: isExternal ? 'force-cache' : 'default',
    });
    if (!res.ok) return null;
    const buffer = await res.arrayBuffer();
    return isGlbBuffer(buffer) ? buffer : null;
  } catch {
    return null;
  }
}

function loadCatModelCached(localUrl: string, fallbackUrl: string): Promise<THREE.Group | null> {
  const existing = _parsedModelCache.get(localUrl);
  if (existing) return Promise.resolve(existing);

  const pending = _inFlightLoads.get(localUrl);
  if (pending) return pending;

  const task = (async () => {
    try {
      // 1. Instant hit from browser Cache API (validates glTF magic header)
      let buffer = await readCachedGlb(localUrl);

      // 2. Try local bundled /models/*.glb (offline PWA / APK / standard hosting)
      if (!buffer) {
        buffer = await tryFetchGlb(localUrl, false);
        if (buffer) await writeCachedGlb(localUrl, buffer);
      }

      // 3. If dev preview proxy returned 429 or HTML auth redirect, use immutable CC0 CDN
      if (!buffer) {
        buffer = await tryFetchGlb(fallbackUrl, true);
        if (buffer) await writeCachedGlb(localUrl, buffer);
      }

      if (!buffer) return null;
      const scene = await parseGltfBuffer(buffer);
      _parsedModelCache.set(localUrl, scene);
      return scene;
    } catch {
      return null;
    } finally {
      _inFlightLoads.delete(localUrl);
    }
  })();

  _inFlightLoads.set(localUrl, task);
  return task;
}

function LoadedCatModel({
  catId,
  happyTimerRef,
}: {
  catId: Exclude<RoomCatId, 'none'>;
  happyTimerRef: { current: number };
}) {
  const cfg = CAT_MODEL_CONFIG[catId];
  const [sourceScene, setSourceScene] = useState<THREE.Group | null>(
    () => _parsedModelCache.get(cfg.localUrl) ?? null
  );
  const animGroupRef = useRef<THREE.Group>(null);
  const revealRef = useRef(_parsedModelCache.has(cfg.localUrl) ? 1 : 0);

  useEffect(() => {
    let active = true;
    const cached = _parsedModelCache.get(cfg.localUrl);
    if (cached) {
      setSourceScene(cached);
      revealRef.current = 1;
      return;
    }

    setSourceScene(null);
    revealRef.current = 0;
    loadCatModelCached(cfg.localUrl, cfg.fallbackUrl).then((loaded) => {
      if (active && loaded) {
        setSourceScene(loaded);
      }
    });

    return () => {
      active = false;
      document.body.style.cursor = 'auto';
    };
  }, [cfg.localUrl, cfg.fallbackUrl]);

  const normalized = useMemo(() => {
    if (!sourceScene) return null;

    const cloned = sourceScene.clone(true);
    cloned.updateMatrixWorld(true);

    const box = new THREE.Box3().setFromObject(cloned);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const safeY = Math.max(size.y, 0.001);
    const safeXZ = Math.max(size.x, size.z, 0.001);
    const scale = Math.min(cfg.targetHeight / safeY, cfg.maxFootprint / safeXZ);

    cloned.traverse((child) => {
      if (child instanceof THREE.Mesh) {
        child.castShadow = true;
        child.receiveShadow = true;
        const materials = Array.isArray(child.material) ? child.material : [child.material];
        for (const mat of materials) {
          if (mat instanceof THREE.MeshStandardMaterial) {
            mat.envMapIntensity = 0.72;
          }
        }
      }
    });

    // Center horizontally and sit paws/belly flush on y = 0 in wrapper space
    cloned.position.set(-center.x * scale, -box.min.y * scale, -center.z * scale);
    cloned.scale.setScalar(scale);

    return cloned;
  }, [sourceScene, cfg.targetHeight, cfg.maxFootprint]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    if (happyTimerRef.current > 0) {
      happyTimerRef.current = Math.max(0, happyTimerRef.current - dt);
    }
    const g = animGroupRef.current;
    if (!g || !normalized) return;

    // Gentle pop-in scale when the GLB finishes loading
    revealRef.current = THREE.MathUtils.damp(revealRef.current, 1, 9, dt);

    const happy = happyTimerRef.current;
    const isHappy = happy > 0;
    const hop = isHappy ? Math.abs(Math.sin(happy * 9.5)) * 0.14 * Math.min(happy, 1) : 0;
    const breath = Math.sin(t * (isHappy ? 5.2 : 1.9)) * (isHappy ? 0.032 : 0.014);
    const s = Math.max(0.001, revealRef.current);

    g.position.y = CUSHION_TOP_Y + hop;
    g.scale.set(s * (1 - breath * 0.35), s * (1 + breath), s * (1 - breath * 0.35));
    g.rotation.y = cfg.rotationY + (isHappy ? Math.sin(t * 7.5) * 0.16 : Math.sin(t * 0.65) * 0.04);
  });

  if (!normalized) return null;

  return (
    <group
      ref={animGroupRef}
      position={[0, CUSHION_TOP_Y, 0]}
      rotation={[0, cfg.rotationY, 0]}
      onPointerOver={() => {
        document.body.style.cursor = 'pointer';
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'auto';
      }}
    >
      <primitive object={normalized} />
    </group>
  );
}

/**
 * Exterior room companion & cozy tactile props framing the aquarium.
 * Uses real CC0 3D GLB cat models from github.com/mintdotgg/free-3d-models
 * (click to pet for purr audio, hearts & +3 coins!), plus yarn ball, wooden toy mouse,
 * steaming tea mug, vintage field guides, warm brass desk lamp reacting to day/night,
 * and collector shelf accents.
 */
export function RoomCompanions() {
  const roomCat = useGameStore((s) => s.customization.roomCat ?? 'ginger');
  const roomProps = useGameStore((s) => s.customization.roomProps ?? 'cozy_desk');
  const catToys = useGameStore((s) => s.customization.catToys ?? 'basic_yarn');
  const tankSize = useGameStore((s) => s.customization.tankSize);
  const petRoomCat = useGameStore((s) => s.petRoomCat);
  const playWithCatToy = useGameStore((s) => s.playWithCatToy);

  const sizeDef = TANK_SIZE_MAP[tankSize] ?? TANK_SIZE_MAP.standard;
  const tankWidth = sizeDef.width;
  const halfW = tankWidth / 2;
  const leftPerchX = -(halfW + 1.04);
  const rightTableX = halfW + 1.22;

  const lampShadeMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const lampLightRef = useRef<THREE.PointLight>(null);
  const steamARef = useRef<THREE.Mesh>(null);
  const steamBRef = useRef<THREE.Mesh>(null);
  const steamCRef = useRef<THREE.Mesh>(null);
  const bellSwingRef = useRef<THREE.Group>(null);
  const featherWandRef = useRef<THREE.Group>(null);
  const yarnRef = useRef<THREE.Group>(null);
  const happyTimerRef = useRef(0);
  const toyBounceRef = useRef(0);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    if (toyBounceRef.current > 0) {
      toyBounceRef.current = Math.max(0, toyBounceRef.current - dt);
    }

    // Warm desk lamp responds smoothly to day/night cycle
    const hour = useGameStore.getState().settings.timeOfDay;
    sampleDayNightInto(hour, _daySample);
    const nf = _daySample.nightFactor;
    if (lampShadeMatRef.current) {
      lampShadeMatRef.current.emissiveIntensity = 0.25 + nf * 1.45;
    }
    if (lampLightRef.current) {
      lampLightRef.current.intensity = 0.2 + nf * 2.1;
    }

    // Subtle playful sway on interactive cat toys
    const boost = toyBounceRef.current;
    if (bellSwingRef.current) {
      bellSwingRef.current.rotation.z =
        Math.sin(t * (boost > 0 ? 11.5 : 1.6)) * (0.08 + boost * 0.42);
    }
    if (featherWandRef.current) {
      featherWandRef.current.rotation.z =
        -0.25 + Math.sin(t * (boost > 0 ? 13 : 2.1)) * (0.07 + boost * 0.36);
    }
    if (yarnRef.current) {
      yarnRef.current.position.y =
        boost > 0 ? Math.abs(Math.sin(boost * 12)) * 0.12 : 0;
      yarnRef.current.rotation.z = boost > 0 ? Math.sin(boost * 14) * 0.35 : 0;
    }

    // Rising gentle steam wisps above the ceramic tea mug
    const steamNodes = [steamARef.current, steamBRef.current, steamCRef.current];
    steamNodes.forEach((node, idx) => {
      if (!node) return;
      const cycle = (t * 0.45 + idx * 0.33) % 1;
      node.position.y = 0.42 + cycle * 0.55;
      node.position.x = Math.sin(t * 1.6 + idx * 2.1) * 0.045;
      const s = 0.55 + cycle * 0.9;
      node.scale.setScalar(s);
      const mat = node.material as THREE.MeshBasicMaterial;
      mat.opacity = Math.sin(cycle * Math.PI) * 0.24;
    });
  });

  const handleCatClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    happyTimerRef.current = 1.9;
    petRoomCat();
  };

  const handleToyClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    toyBounceRef.current = 1.6;
    happyTimerRef.current = 2.1;
    playWithCatToy();
  };

  const showCozy = roomProps !== 'minimal';
  const showCollector =
    roomProps === 'collector' || roomProps === 'zen_corner' || roomProps === 'atelier';
  const showBotanical = roomProps === 'botanical' || roomProps === 'atelier';
  const showZen = roomProps === 'zen_corner';
  const showAtelier = roomProps === 'atelier';

  return (
    <group name="room_companions">
      {/* BUNDLED CC0 3D CAT ASSET ON A COZY WOODEN SIDE PERCH (shifts with tank width) */}
      {roomCat !== 'none' && (
        <group position={[leftPerchX, 0, 0.42]} onClick={handleCatClick}>
          {/* Grounded wooden perch stand with slim tapered legs (clears credenza edge at -4.48) */}
          <mesh position={[0, PERCH_Y - 0.08, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.48, 0.16, 1.82]} />
            <meshStandardMaterial color="#b89872" roughness={0.68} />
          </mesh>
          {[
            [-0.56, -0.72],
            [0.56, -0.72],
            [-0.56, 0.72],
            [0.56, 0.72],
          ].map(([lx, lz], i) => (
            <mesh key={i} position={[lx, FLOOR_Y + PERCH_H / 2 - 0.06, lz]} castShadow>
              <cylinderGeometry args={[0.068, 0.048, PERCH_H - 0.04, 10]} />
              <meshStandardMaterial color="#9e7d58" roughness={0.74} />
            </mesh>
          ))}

          {/* Plush quilted linen cushion on top of perch */}
          <group position={[0, PERCH_Y, -0.05]}>
            <mesh position={[0, 0.11, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[0.64, 0.7, 0.22, 24]} />
              <meshStandardMaterial color="#ebe2d2" roughness={0.95} />
            </mesh>
            <mesh position={[0, 0.22, 0]}>
              <torusGeometry args={[0.58, 0.045, 8, 28]} />
              <meshStandardMaterial color="#cbbba2" roughness={0.95} />
            </mesh>
            {/* Soft contact shadow disc grounding the cat on the cushion */}
            <mesh position={[0, CUSHION_TOP_Y + 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[0.48, 20]} />
              <meshBasicMaterial color="#6e5c48" transparent opacity={0.22} depthWrite={false} />
            </mesh>

            {/* Real CC0 .glb cat model loaded locally with magic-byte check & CORS CDN fallback */}
            <LoadedCatModel key={roomCat} catId={roomCat} happyTimerRef={happyTimerRef} />
          </group>
        </group>
      )}

      {/* INTERACTIVE CAT TOYS (click any toy to play, trigger meow & hearts!) */}
      <group
        position={[leftPerchX + 0.42, PERCH_Y, 1.12]}
        onClick={handleToyClick}
        onPointerOver={() => {
          document.body.style.cursor = 'pointer';
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'auto';
        }}
      >
        <group ref={yarnRef}>
          {/* Coral Yarn Ball */}
          <mesh position={[0, 0.13, 0]} castShadow>
            <sphereGeometry args={[0.13, 16, 12]} />
            <meshStandardMaterial color="#c96b54" roughness={0.96} />
          </mesh>
          <mesh position={[0, 0.13, 0]} rotation={[0.6, 0.4, 0]}>
            <torusGeometry args={[0.126, 0.013, 6, 18]} />
            <meshStandardMaterial color="#b35942" roughness={0.96} />
          </mesh>
          <mesh position={[0, 0.13, 0]} rotation={[-0.5, 1.2, 0.3]}>
            <torusGeometry args={[0.126, 0.012, 6, 18]} />
            <meshStandardMaterial color="#d9876e" roughness={0.96} />
          </mesh>
          {/* Tiny wooden toy mouse */}
          <group position={[-0.42, 0.075, 0.02]} rotation={[0, 0.55, 0]}>
            <mesh scale={[1.4, 0.85, 0.85]} castShadow>
              <sphereGeometry args={[0.078, 10, 8]} />
              <meshStandardMaterial color="#a69580" roughness={0.8} />
            </mesh>
            <mesh position={[0.068, 0.05, 0.04]}>
              <sphereGeometry args={[0.026, 8, 8]} />
              <meshStandardMaterial color="#d4a69e" roughness={0.8} />
            </mesh>
            <mesh position={[0.068, 0.05, -0.04]}>
              <sphereGeometry args={[0.026, 8, 8]} />
              <meshStandardMaterial color="#d4a69e" roughness={0.8} />
            </mesh>
            <mesh position={[-0.14, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <cylinderGeometry args={[0.008, 0.008, 0.14, 5]} />
              <meshStandardMaterial color="#d4a69e" roughness={0.8} />
            </mesh>
          </group>
        </group>

        {/* Catnip fish plush for feather_playset / luxury_catio */}
        {(catToys === 'feather_playset' || catToys === 'luxury_catio') && (
          <group position={[-0.78, 0.08, -0.18]} rotation={[0, -0.45, 0]}>
            <mesh scale={[1.6, 0.72, 0.75]} castShadow>
              <sphereGeometry args={[0.1, 12, 10]} />
              <meshStandardMaterial color="#4a9e95" roughness={0.92} />
            </mesh>
            <mesh position={[-0.18, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <coneGeometry args={[0.075, 0.14, 4]} />
              <meshStandardMaterial color="#3c7f77" roughness={0.9} />
            </mesh>
          </group>
        )}
      </group>

      {/* Floor Scratching Post / Feather Playset / Luxury Cat Tree beside left perch */}
      {(catToys === 'scratch_tower' ||
        catToys === 'feather_playset' ||
        catToys === 'luxury_catio') && (
        <group
          position={[leftPerchX - 1.18, FLOOR_Y, -0.25]}
          onClick={handleToyClick}
          onPointerOver={() => {
            document.body.style.cursor = 'pointer';
          }}
          onPointerOut={() => {
            document.body.style.cursor = 'auto';
          }}
        >
          {/* Weighted plush base */}
          <mesh position={[0, 0.09, 0]} castShadow receiveShadow>
            <boxGeometry args={[1.05, 0.18, 1.05]} />
            <meshStandardMaterial color="#dfd4c2" roughness={0.92} />
          </mesh>
          {/* Sisal scratching column */}
          <mesh position={[0, 1.05, 0]} castShadow>
            <cylinderGeometry args={[0.13, 0.14, 1.8, 14]} />
            <meshStandardMaterial color="#c9b086" roughness={0.96} />
          </mesh>
          {/* Top plush platform */}
          <mesh position={[0, 1.98, 0]} castShadow receiveShadow>
            <cylinderGeometry args={[0.42, 0.44, 0.14, 18]} />
            <meshStandardMaterial color="#ebe2d2" roughness={0.95} />
          </mesh>
          {/* Swinging dangling brass bell ball */}
          <group ref={bellSwingRef} position={[0.36, 1.92, 0.12]}>
            <mesh position={[0, -0.24, 0]}>
              <cylinderGeometry args={[0.008, 0.008, 0.48, 5]} />
              <meshStandardMaterial color="#8f7556" roughness={0.8} />
            </mesh>
            <mesh position={[0, -0.5, 0]} castShadow>
              <sphereGeometry args={[0.085, 12, 10]} />
              <meshStandardMaterial color="#d4a04a" metalness={0.78} roughness={0.28} />
            </mesh>
          </group>

          {/* Spring feather wand teaser */}
          {(catToys === 'feather_playset' || catToys === 'luxury_catio') && (
            <group ref={featherWandRef} position={[-0.32, 0.18, 0.34]} rotation={[0, 0, -0.25]}>
              <mesh position={[0, 0.42, 0]}>
                <cylinderGeometry args={[0.012, 0.016, 0.85, 6]} />
                <meshStandardMaterial color="#5d6363" metalness={0.6} roughness={0.35} />
              </mesh>
              <mesh position={[0.02, 0.88, 0]} rotation={[0.1, 0, -0.2]}>
                <coneGeometry args={[0.085, 0.28, 7]} />
                <meshStandardMaterial color="#4a9e95" roughness={0.85} />
              </mesh>
              <mesh position={[-0.03, 0.84, 0.04]} rotation={[-0.2, 0.3, 0.25]}>
                <coneGeometry args={[0.065, 0.22, 6]} />
                <meshStandardMaterial color="#e09a68" roughness={0.85} />
              </mesh>
            </group>
          )}

          {/* Extra deluxe condo box + high lounge tier for luxury_catio */}
          {catToys === 'luxury_catio' && (
            <group>
              <mesh position={[-0.28, 0.56, -0.18]} castShadow receiveShadow>
                <boxGeometry args={[0.78, 0.76, 0.78]} />
                <meshStandardMaterial color="#9c7858" roughness={0.88} />
              </mesh>
              <mesh position={[-0.28, 0.52, 0.22]}>
                <circleGeometry args={[0.24, 16]} />
                <meshStandardMaterial color="#3b2f24" roughness={0.96} />
              </mesh>
              {/* Tall second lounge post */}
              <mesh position={[0.32, 1.55, -0.26]} castShadow>
                <cylinderGeometry args={[0.095, 0.1, 2.75, 12]} />
                <meshStandardMaterial color="#c9b086" roughness={0.96} />
              </mesh>
              <mesh position={[0.32, 2.98, -0.26]} castShadow>
                <cylinderGeometry args={[0.46, 0.42, 0.18, 20]} />
                <meshStandardMaterial color="#ebe2d2" roughness={0.95} />
              </mesh>
              <mesh position={[0.32, 3.09, -0.26]}>
                <torusGeometry args={[0.42, 0.065, 8, 22]} />
                <meshStandardMaterial color="#cbbba2" roughness={0.95} />
              </mesh>
            </group>
          )}
        </group>
      )}

      {/* COZY EXTERIOR HOME PROPS */}
      {showCozy && (
        <group>
          {/* Steaming ceramic tea mug resting on right credenza ledge */}
          <group position={[halfW + 0.56, TANK_FLOOR_Y + 0.02, 0.65]}>
            <mesh position={[0, 0.17, 0]} castShadow>
              <cylinderGeometry args={[0.15, 0.135, 0.34, 16]} />
              <meshStandardMaterial color="#f0ece3" roughness={0.35} />
            </mesh>
            <mesh position={[0.16, 0.17, 0]} rotation={[0, 0, Math.PI / 2]}>
              <torusGeometry args={[0.09, 0.022, 8, 14, Math.PI]} />
              <meshStandardMaterial color="#f0ece3" roughness={0.35} />
            </mesh>
            <mesh position={[0, 0.31, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <circleGeometry args={[0.13, 14]} />
              <meshStandardMaterial color="#6e8c58" roughness={0.22} />
            </mesh>
            {/* Subtle rising steam wisps */}
            <mesh ref={steamARef} position={[0, 0.48, 0]}>
              <sphereGeometry args={[0.06, 8, 8]} />
              <meshBasicMaterial color="#ffffff" transparent opacity={0.18} depthWrite={false} />
            </mesh>
            <mesh ref={steamBRef} position={[0.03, 0.62, 0]}>
              <sphereGeometry args={[0.075, 8, 8]} />
              <meshBasicMaterial color="#ffffff" transparent opacity={0.14} depthWrite={false} />
            </mesh>
            <mesh ref={steamCRef} position={[-0.02, 0.78, 0]}>
              <sphereGeometry args={[0.085, 8, 8]} />
              <meshBasicMaterial color="#ffffff" transparent opacity={0.1} depthWrite={false} />
            </mesh>
          </group>

          {/* Matching right side-table holding vintage hardcover books & warm brass table lamp */}
          <group position={[rightTableX, 0, -0.32]}>
            <mesh position={[0, PERCH_Y - 0.08, 0]} castShadow receiveShadow>
              <boxGeometry args={[1.58, 0.14, 1.62]} />
              <meshStandardMaterial color="#b89872" roughness={0.68} />
            </mesh>
            {[
              [-0.6, -0.62],
              [0.6, -0.62],
              [-0.6, 0.62],
              [0.6, 0.62],
            ].map(([lx, lz], i) => (
              <mesh key={i} position={[lx, FLOOR_Y + PERCH_H / 2 - 0.06, lz]} castShadow>
                <cylinderGeometry args={[0.065, 0.048, PERCH_H - 0.04, 10]} />
                <meshStandardMaterial color="#9e7d58" roughness={0.74} />
              </mesh>
            ))}

            {/* Three stacked field guide books */}
            <group position={[-0.2, PERCH_Y, 0.2]}>
              <mesh position={[0, 0.08, 0]} castShadow receiveShadow>
                <boxGeometry args={[0.88, 0.16, 0.64]} />
                <meshStandardMaterial color="#3f5e56" roughness={0.85} />
              </mesh>
              <mesh position={[0.04, 0.22, -0.02]} rotation={[0, 0.14, 0]} castShadow>
                <boxGeometry args={[0.8, 0.13, 0.58]} />
                <meshStandardMaterial color="#a66c49" roughness={0.85} />
              </mesh>
              <mesh position={[-0.03, 0.34, 0.02]} rotation={[0, -0.1, 0]} castShadow>
                <boxGeometry args={[0.72, 0.11, 0.54]} />
                <meshStandardMaterial color="#d4c7b0" roughness={0.85} />
              </mesh>
            </group>

            {/* Warm brass table reading lamp reacting to day/night */}
            <group position={[0.24, PERCH_Y, -0.34]}>
              <mesh position={[0, 0.05, 0]} castShadow>
                <cylinderGeometry args={[0.28, 0.32, 0.1, 18]} />
                <meshStandardMaterial color="#9e7f48" metalness={0.78} roughness={0.32} />
              </mesh>
              <mesh position={[0, 0.95, 0]}>
                <cylinderGeometry args={[0.036, 0.048, 1.8, 10]} />
                <meshStandardMaterial color="#9e7f48" metalness={0.78} roughness={0.32} />
              </mesh>
              <mesh position={[0, 1.95, 0]} castShadow>
                <cylinderGeometry args={[0.34, 0.62, 0.58, 20]} />
                <meshStandardMaterial
                  ref={lampShadeMatRef}
                  color="#f5e7c9"
                  emissive="#ffca7a"
                  emissiveIntensity={0.3}
                  roughness={0.75}
                />
              </mesh>
              <pointLight
                ref={lampLightRef}
                position={[0, 1.6, 0.25]}
                color="#ffd28a"
                intensity={0.35}
                distance={7}
              />
            </group>
          </group>
        </group>
      )}

      {/* COLLECTOR EXTRA EXTERIOR DECOR */}
      {showCollector && (
        <group>
          {/* Sculpted Ceramic Koi Figurine beside left edge of tank */}
          <group position={[-halfW - 0.65, TANK_FLOOR_Y + 0.02, 0.35]} rotation={[0, 0.55, 0]}>
            <mesh position={[0, 0.06, 0]} castShadow>
              <cylinderGeometry args={[0.24, 0.28, 0.12, 16]} />
              <meshStandardMaterial color="#3c4240" roughness={0.65} />
            </mesh>
            <mesh position={[0, 0.26, 0]} scale={[1.3, 0.85, 0.7]} castShadow>
              <sphereGeometry args={[0.16, 12, 10]} />
              <meshStandardMaterial color="#f5f0e6" roughness={0.28} />
            </mesh>
            <mesh position={[0.06, 0.32, 0.06]} scale={[0.9, 0.7, 0.65]}>
              <sphereGeometry args={[0.09, 10, 8]} />
              <meshStandardMaterial color="#d4683f" roughness={0.28} />
            </mesh>
            <mesh position={[-0.22, 0.26, 0]} rotation={[0, Math.PI / 2, 0]}>
              <coneGeometry args={[0.09, 0.18, 4]} />
              <meshStandardMaterial color="#d4683f" roughness={0.32} />
            </mesh>
          </group>

          {/* Mini Terracotta Succulent next to food jar */}
          <group position={[halfW + 0.48, TANK_FLOOR_Y + 0.02, -1.02]}>
            <mesh position={[0, 0.14, 0]} castShadow>
              <cylinderGeometry args={[0.18, 0.13, 0.28, 12]} />
              <meshStandardMaterial color="#b86b4b" roughness={0.82} />
            </mesh>
            {[0, 1, 2, 3, 4, 5].map((i) => {
              const a = (i / 6) * Math.PI * 2;
              return (
                <mesh
                  key={i}
                  position={[Math.cos(a) * 0.09, 0.32, Math.sin(a) * 0.09]}
                  rotation={[Math.sin(a) * 0.45, -a, Math.cos(a) * 0.45]}
                >
                  <boxGeometry args={[0.08, 0.035, 0.14]} />
                  <meshStandardMaterial color="#5c8a66" roughness={0.78} />
                </mesh>
              );
            })}
          </group>

          {/* Hanging Brass Zen Wind Bell on right */}
          <group position={[halfW + 0.35, 3.35, -0.4]}>
            <mesh position={[0, 0.7, 0]}>
              <cylinderGeometry args={[0.008, 0.008, 1.4, 5]} />
              <meshStandardMaterial color="#6e5a44" roughness={0.8} />
            </mesh>
            <mesh position={[0, 0, 0]} castShadow>
              <coneGeometry args={[0.18, 0.32, 16, 1, true]} />
              <meshStandardMaterial color="#c49a4c" metalness={0.84} roughness={0.26} side={THREE.DoubleSide} />
            </mesh>
            <mesh position={[0, -0.35, 0]}>
              <boxGeometry args={[0.06, 0.28, 0.012]} />
              <meshStandardMaterial color="#dfd4be" roughness={0.9} />
            </mesh>
          </group>
        </group>
      )}

      {/* BOTANICAL NOOK (tall fiddle-leaf fig, hanging pothos, brass watering can) */}
      {showBotanical && (
        <group>
          {/* Tall floor fiddle-leaf fig plant on the far right */}
          <group position={[rightTableX + 1.38, FLOOR_Y, -0.75]}>
            <mesh position={[0, 0.42, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[0.38, 0.28, 0.84, 16]} />
              <meshStandardMaterial color="#c97e59" roughness={0.86} />
            </mesh>
            <mesh position={[0, 0.82, 0]}>
              <cylinderGeometry args={[0.34, 0.34, 0.06, 14]} />
              <meshStandardMaterial color="#423326" roughness={0.98} />
            </mesh>
            <mesh position={[0, 1.85, 0]} castShadow>
              <cylinderGeometry args={[0.04, 0.065, 2.2, 8]} />
              <meshStandardMaterial color="#6b513b" roughness={0.9} />
            </mesh>
            {[0, 1, 2, 3, 4, 5, 6].map((i) => {
              const a = i * 1.15;
              const y = 1.65 + i * 0.24;
              return (
                <mesh
                  key={i}
                  position={[Math.cos(a) * 0.32, y, Math.sin(a) * 0.32]}
                  rotation={[0.35 + (i % 2) * 0.2, -a, 0.25]}
                  scale={[1.15, 0.12, 0.78]}
                  castShadow
                >
                  <sphereGeometry args={[0.38, 10, 8]} />
                  <meshStandardMaterial color={i % 2 === 0 ? '#4d7c54' : '#639463'} roughness={0.7} />
                </mesh>
              );
            })}
          </group>

          {/* Hanging macrame pothos planter on the left */}
          <group position={[-halfW - 0.65, 3.05, -0.75]}>
            <mesh position={[0, 0.85, 0]}>
              <cylinderGeometry args={[0.01, 0.01, 1.7, 5]} />
              <meshStandardMaterial color="#d9cfb8" roughness={0.95} />
            </mesh>
            <mesh castShadow>
              <sphereGeometry args={[0.28, 16, 12, 0, Math.PI * 2, Math.PI * 0.42, Math.PI * 0.58]} />
              <meshStandardMaterial color="#ebe2d2" roughness={0.5} side={THREE.DoubleSide} />
            </mesh>
            {[0, 1, 2, 3, 4].map((i) => {
              const a = (i / 5) * Math.PI * 2;
              return (
                <mesh
                  key={i}
                  position={[Math.cos(a) * 0.24, -0.18 - (i % 2) * 0.22, Math.sin(a) * 0.24]}
                  rotation={[0.5, a, 0.3]}
                  scale={[1.2, 0.16, 0.75]}
                >
                  <sphereGeometry args={[0.16, 8, 6]} />
                  <meshStandardMaterial color="#588f60" roughness={0.72} />
                </mesh>
              );
            })}
          </group>

          {/* Vintage brushed brass watering can on right table */}
          <group position={[rightTableX + 0.36, PERCH_Y, 0.46]} rotation={[0, -0.5, 0]}>
            <mesh position={[0, 0.16, 0]} castShadow>
              <cylinderGeometry args={[0.11, 0.13, 0.32, 14]} />
              <meshStandardMaterial color="#c49a4c" metalness={0.82} roughness={0.28} />
            </mesh>
            <mesh position={[0.2, 0.18, 0]} rotation={[0, 0, -0.78]}>
              <cylinderGeometry args={[0.02, 0.032, 0.34, 8]} />
              <meshStandardMaterial color="#c49a4c" metalness={0.82} roughness={0.28} />
            </mesh>
          </group>
        </group>
      )}

      {/* ZEN SANCTUARY (glowing shoji floor lantern, woven cushions, bonsai) */}
      {showZen && (
        <group>
          {/* Glowing paper shoji floor lantern */}
          <group position={[rightTableX + 1.32, FLOOR_Y, 0.22]}>
            <mesh position={[0, 0.08, 0]} castShadow>
              <boxGeometry args={[0.64, 0.16, 0.64]} />
              <meshStandardMaterial color="#5c422c" roughness={0.8} />
            </mesh>
            <mesh position={[0, 0.68, 0]} castShadow>
              <boxGeometry args={[0.5, 1.05, 0.5]} />
              <meshStandardMaterial
                color="#fff1d1"
                emissive="#ffcf82"
                emissiveIntensity={0.62}
                roughness={0.88}
              />
            </mesh>
            <mesh position={[0, 1.24, 0]} castShadow>
              <boxGeometry args={[0.58, 0.08, 0.58]} />
              <meshStandardMaterial color="#5c422c" roughness={0.8} />
            </mesh>
          </group>

          {/* Stacked woven tatami floor cushions */}
          <group position={[leftPerchX + 0.2, FLOOR_Y, 1.55]}>
            <mesh position={[0, 0.09, 0]} castShadow receiveShadow>
              <cylinderGeometry args={[0.58, 0.62, 0.18, 22]} />
              <meshStandardMaterial color="#8f9e85" roughness={0.96} />
            </mesh>
            <mesh position={[0.08, 0.25, -0.04]} castShadow receiveShadow>
              <cylinderGeometry args={[0.52, 0.56, 0.14, 22]} />
              <meshStandardMaterial color="#d9c6a3" roughness={0.96} />
            </mesh>
          </group>

          {/* Tabletop ceramic bonsai beside right glass */}
          <group position={[rightTableX - 0.18, PERCH_Y + 0.38, 0.2]}>
            <mesh position={[0, 0.07, 0]} castShadow>
              <boxGeometry args={[0.48, 0.14, 0.34]} />
              <meshStandardMaterial color="#4a5e5c" roughness={0.65} />
            </mesh>
            <mesh position={[-0.04, 0.28, 0]} rotation={[0, 0, -0.22]}>
              <cylinderGeometry args={[0.032, 0.055, 0.38, 8]} />
              <meshStandardMaterial color="#5e432e" roughness={0.92} />
            </mesh>
            <mesh position={[0.08, 0.46, 0]} scale={[1.3, 0.65, 0.9]} castShadow>
              <sphereGeometry args={[0.2, 12, 10]} />
              <meshStandardMaterial color="#4b7553" roughness={0.88} />
            </mesh>
            <mesh position={[-0.14, 0.38, 0.04]} scale={[1.0, 0.55, 0.8]}>
              <sphereGeometry args={[0.14, 10, 8]} />
              <meshStandardMaterial color="#5e8a62" roughness={0.88} />
            </mesh>
          </group>
        </group>
      )}

      {/* GRAND ATELIER (framed wall diptych, glass terrarium dome, runner rug, brass arc lamp) */}
      {showAtelier && (
        <group>
          {/* Woven studio runner rug grounding the entire aquarium corner */}
          <mesh position={[0, FLOOR_Y + 0.015, 0.9]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
            <planeGeometry args={[tankWidth + 4.4, 3.6]} />
            <meshStandardMaterial color="#dfd4c2" roughness={0.98} />
          </mesh>
          <mesh position={[0, FLOOR_Y + 0.02, 0.9]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[tankWidth + 3.9, 3.1]} />
            <meshStandardMaterial color="#c9bba4" roughness={0.98} />
          </mesh>

          {/* Botanical diptych framed wall art behind right & left sides */}
          {[-halfW - 0.55, halfW + 0.55].map((wx, idx) => (
            <group key={wx} position={[wx, 2.35, -3.55]}>
              <mesh castShadow>
                <boxGeometry args={[1.35, 1.75, 0.06]} />
                <meshStandardMaterial color="#59402c" roughness={0.62} />
              </mesh>
              <mesh position={[0, 0, 0.035]}>
                <planeGeometry args={[1.15, 1.55]} />
                <meshStandardMaterial color="#f2ece0" roughness={0.92} />
              </mesh>
              <mesh position={[0, 0.05, 0.04]} scale={[0.9, 1.2, 1]}>
                <circleGeometry args={[0.32, 16]} />
                <meshStandardMaterial color={idx === 0 ? '#5c8a6e' : '#b87654'} roughness={0.9} />
              </mesh>
            </group>
          ))}

          {/* Glass bell terrarium dome sitting on the right credenza corner */}
          <group position={[halfW + 0.92, TANK_FLOOR_Y + 0.02, 0.12]}>
            <mesh position={[0, 0.04, 0]}>
              <cylinderGeometry args={[0.26, 0.28, 0.08, 16]} />
              <meshStandardMaterial color="#59402c" roughness={0.75} />
            </mesh>
            <mesh position={[0, 0.16, 0]}>
              <sphereGeometry args={[0.14, 10, 8]} />
              <meshStandardMaterial color="#54825c" roughness={0.85} />
            </mesh>
            <mesh position={[0, 0.26, 0]}>
              <cylinderGeometry args={[0.24, 0.24, 0.36, 18]} />
              <meshPhysicalMaterial
                color="#e8f5f2"
                transparent
                opacity={0.28}
                roughness={0.05}
                clearcoat={1}
                depthWrite={false}
              />
            </mesh>
          </group>
        </group>
      )}
    </group>
  );
}
