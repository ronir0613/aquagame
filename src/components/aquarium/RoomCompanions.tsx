import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { useGameStore } from '../../store/gameStore';
import type { RoomCatId } from '../../types/game';
import { createSampledDayNight, sampleDayNightInto } from '../../utils/dayNight';
import { TANK_FLOOR_Y, TANK_WIDTH } from '../../utils/terrain';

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
  const petRoomCat = useGameStore((s) => s.petRoomCat);

  const lampShadeMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const lampLightRef = useRef<THREE.PointLight>(null);
  const steamARef = useRef<THREE.Mesh>(null);
  const steamBRef = useRef<THREE.Mesh>(null);
  const steamCRef = useRef<THREE.Mesh>(null);
  const happyTimerRef = useRef(0);

  useFrame((state) => {
    const t = state.clock.elapsedTime;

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
    happyTimerRef.current = 1.8;
    petRoomCat();
  };

  const showCozy = roomProps === 'cozy_desk' || roomProps === 'collector';
  const showCollector = roomProps === 'collector';

  return (
    <group name="room_companions">
      {/* BUNDLED CC0 3D CAT ASSET ON A COZY WOODEN SIDE PERCH (flush beside left credenza) */}
      {roomCat !== 'none' && (
        <group position={[-5.24, 0, 0.42]} onClick={handleCatClick}>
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

      {/* COZY EXTERIOR HOME PROPS & TOYS */}
      {showCozy && (
        <group>
          {/* Yarn ball & tiny wooden mouse toy right on the front edge of the cat perch */}
          <group position={[-4.82, PERCH_Y, 1.12]}>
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
            <group position={[-0.4, 0.075, 0.02]} rotation={[0, 0.55, 0]}>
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

          {/* Steaming ceramic tea mug resting on right credenza ledge */}
          <group position={[TANK_WIDTH / 2 + 0.56, TANK_FLOOR_Y + 0.02, 0.65]}>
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
          <group position={[5.42, 0, -0.32]}>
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
          <group position={[-TANK_WIDTH / 2 - 0.65, TANK_FLOOR_Y + 0.02, 0.35]} rotation={[0, 0.55, 0]}>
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
          <group position={[TANK_WIDTH / 2 + 0.48, TANK_FLOOR_Y + 0.02, -1.02]}>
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
          <group position={[4.55, 3.35, -0.4]}>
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
    </group>
  );
}
