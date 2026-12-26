import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useGameStore } from '../../store/gameStore';
import type { RoomThemeId } from '../../types/game';
import { createSampledDayNight, sampleDayNightInto } from '../../utils/dayNight';
import { TANK_FLOOR_Y } from '../../utils/terrain';
import { getOakWoodTexture } from '../../utils/textures';

const _daySample = createSampledDayNight();
const _wallDay = new THREE.Color();
const _wallNight = new THREE.Color();
const _floorDay = new THREE.Color();
const _floorNight = new THREE.Color();
const _skyDay = new THREE.Color();
const _skyGolden = new THREE.Color('#ffd39e');
const _skyNight = new THREE.Color('#1f354d');
const _temp = new THREE.Color();

const ROOM_PALETTE: Record<
  RoomThemeId,
  { wallDay: string; wallNight: string; floorDay: string; floorNight: string; skyDay: string }
> = {
  sunlit_studio: {
    wallDay: '#eae4d8',
    wallNight: '#283138',
    floorDay: '#d4ccbe',
    floorNight: '#1c242b',
    skyDay: '#d8ebf2',
  },
  kyoto_tea: {
    wallDay: '#e6dcc5',
    wallNight: '#2a241e',
    floorDay: '#c9bc99',
    floorNight: '#262118',
    skyDay: '#f7efd8',
  },
  loft_library: {
    wallDay: '#6d5544',
    wallNight: '#241b16',
    floorDay: '#4f3b2c',
    floorNight: '#18120e',
    skyDay: '#c2d8e8',
  },
  conservatory: {
    wallDay: '#d9e3da',
    wallNight: '#202e28',
    floorDay: '#b88263',
    floorNight: '#2d201a',
    skyDay: '#cbe5eb',
  },
  coastal_loft: {
    wallDay: '#edf2f2',
    wallNight: '#212e38',
    floorDay: '#d4cbb8',
    floorNight: '#1f262b',
    skyDay: '#b8deed',
  },
};

const FLOOR_Y = TANK_FLOOR_Y - 3.02;
const WALL_Z = -4.8;

/**
 * Procedural 3D home interior rooms framing the aquarium.
 * Players can purchase and swap rooms from Decor -> Style.
 * Walls, floors, windows, and warm shoji/sconce accents react smoothly to the 24h day/night cycle.
 */
export function RoomEnvironment() {
  const roomTheme = useGameStore((s) => s.customization.roomTheme);
  const wallMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const floorMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const windowMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const shojiMatRef = useRef<THREE.MeshStandardMaterial>(null);
  const sconceMatRef = useRef<THREE.MeshStandardMaterial>(null);

  const woodTex = getOakWoodTexture();
  const palette = ROOM_PALETTE[roomTheme];

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.05);
    const lerp = Math.min(1, dt * 4);
    const hour = useGameStore.getState().settings.timeOfDay;
    sampleDayNightInto(hour, _daySample);
    const nf = _daySample.nightFactor;

    if (wallMatRef.current) {
      _wallDay.set(palette.wallDay);
      _wallNight.set(palette.wallNight);
      _temp.copy(_wallDay).lerp(_wallNight, nf);
      wallMatRef.current.color.lerp(_temp, lerp);
    }
    if (floorMatRef.current) {
      _floorDay.set(palette.floorDay);
      _floorNight.set(palette.floorNight);
      _temp.copy(_floorDay).lerp(_floorNight, nf);
      floorMatRef.current.color.lerp(_temp, lerp);
    }
    if (windowMatRef.current) {
      _skyDay.set(palette.skyDay);
      const goldenFactor = Math.max(0, 1 - Math.abs(hour - 18.2) / 2.2);
      _temp.copy(_skyDay).lerp(_skyGolden, goldenFactor * 0.72).lerp(_skyNight, nf * 0.92);
      windowMatRef.current.color.copy(_temp);
      windowMatRef.current.emissive.copy(_temp);
      windowMatRef.current.emissiveIntensity = THREE.MathUtils.lerp(0.55, 0.25, nf);
    }
    if (shojiMatRef.current) {
      _temp.set('#f5ecd8').lerp(new THREE.Color('#ffd394'), nf * 0.7);
      shojiMatRef.current.emissive.copy(_temp);
      shojiMatRef.current.emissiveIntensity = 0.22 + nf * 0.58;
    }
    if (sconceMatRef.current) {
      sconceMatRef.current.emissiveIntensity = 0.3 + nf * 1.45;
    }
  });

  return (
    <group name="room_environment">
      {/* Continuous room floor */}
      <mesh position={[0, FLOOR_Y, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[52, 38]} />
        <meshStandardMaterial ref={floorMatRef} color={palette.floorDay} roughness={0.92} />
      </mesh>

      {/* Main architectural back wall */}
      <mesh position={[0, FLOOR_Y + 7.2, WALL_Z]} receiveShadow>
        <planeGeometry args={[36, 15]} />
        <meshStandardMaterial ref={wallMatRef} color={palette.wallDay} roughness={0.92} />
      </mesh>

      {/* Baseboard trim */}
      <mesh position={[0, FLOOR_Y + 0.22, WALL_Z + 0.08]}>
        <boxGeometry args={[34, 0.44, 0.14]} />
        <meshStandardMaterial
          color={
            roomTheme === 'loft_library'
              ? '#36261c'
              : roomTheme === 'conservatory'
              ? '#4f6354'
              : roomTheme === 'kyoto_tea'
              ? '#6e5239'
              : '#c9c2b4'
          }
          roughness={0.8}
        />
      </mesh>

      {/* SUNLIT STUDIO */}
      {roomTheme === 'sunlit_studio' && (
        <group>
          {/* Tall daylight window on left */}
          <group position={[-7.2, 2.2, WALL_Z + 0.08]}>
            <mesh>
              <planeGeometry args={[4.2, 5.8]} />
              <meshStandardMaterial
                ref={windowMatRef}
                color="#d8ebf2"
                emissive="#d8ebf2"
                emissiveIntensity={0.5}
                roughness={0.2}
              />
            </mesh>
            {/* Window frame & mullions */}
            <mesh position={[0, 2.95, 0.06]}>
              <boxGeometry args={[4.5, 0.16, 0.16]} />
              <meshStandardMaterial color="#f5f1e8" roughness={0.65} />
            </mesh>
            <mesh position={[0, -2.95, 0.06]}>
              <boxGeometry args={[4.6, 0.2, 0.22]} />
              <meshStandardMaterial color="#f5f1e8" roughness={0.65} />
            </mesh>
            <mesh position={[-2.15, 0, 0.06]}>
              <boxGeometry args={[0.16, 6.0, 0.16]} />
              <meshStandardMaterial color="#f5f1e8" roughness={0.65} />
            </mesh>
            <mesh position={[2.15, 0, 0.06]}>
              <boxGeometry args={[0.16, 6.0, 0.16]} />
              <meshStandardMaterial color="#f5f1e8" roughness={0.65} />
            </mesh>
            <mesh position={[0, 0, 0.05]}>
              <boxGeometry args={[0.1, 5.8, 0.1]} />
              <meshStandardMaterial color="#f5f1e8" roughness={0.65} />
            </mesh>
            <mesh position={[0, 0.4, 0.05]}>
              <boxGeometry args={[4.2, 0.1, 0.1]} />
              <meshStandardMaterial color="#f5f1e8" roughness={0.65} />
            </mesh>
          </group>

          {/* Minimalist oak shelf & small ceramics on right */}
          <group position={[7.0, 2.1, WALL_Z + 0.32]}>
            <mesh>
              <boxGeometry args={[3.4, 0.14, 0.62]} />
              <meshStandardMaterial map={woodTex} roughness={0.68} />
            </mesh>
            <mesh position={[-0.9, 0.34, 0]}>
              <cylinderGeometry args={[0.2, 0.24, 0.54, 12]} />
              <meshStandardMaterial color="#ebe5d8" roughness={0.55} />
            </mesh>
            <mesh position={[0.2, 0.24, 0]}>
              <cylinderGeometry args={[0.18, 0.18, 0.34, 12]} />
              <meshStandardMaterial color="#b88462" roughness={0.72} />
            </mesh>
            <mesh position={[0.9, 0.38, 0]}>
              <sphereGeometry args={[0.24, 10, 8]} />
              <meshStandardMaterial color="#4e784d" roughness={0.92} />
            </mesh>
          </group>

          {/* Potted floor plant on right */}
          <PottedPlant position={[6.9, FLOOR_Y, -3.5]} scale={1.15} potColor="#d9d1c3" />
        </group>
      )}

      {/* KYOTO TEA ROOM */}
      {roomTheme === 'kyoto_tea' && (
        <group>
          {/* Cedar Shoji Sliding Screen Wall */}
          {[-7.4, -2.5, 2.5, 7.4].map((sx) => (
            <group key={sx} position={[sx, 1.5, WALL_Z + 0.12]}>
              <mesh>
                <planeGeometry args={[4.4, 7.8]} />
                <meshStandardMaterial
                  ref={sx === -2.5 ? shojiMatRef : undefined}
                  color="#f5ecd8"
                  emissive="#f5ecd8"
                  emissiveIntensity={0.28}
                  roughness={0.85}
                />
              </mesh>
              {/* Vertical timber frame */}
              {[-2.2, -0.75, 0.75, 2.2].map((lx) => (
                <mesh key={lx} position={[lx, 0, 0.05]}>
                  <boxGeometry args={[0.11, 7.9, 0.1]} />
                  <meshStandardMaterial color="#6e4e34" roughness={0.78} />
                </mesh>
              ))}
              {/* Horizontal kumiko lattice bars */}
              {[-3.2, -1.6, 0, 1.6, 3.2].map((ly) => (
                <mesh key={ly} position={[0, ly, 0.05]}>
                  <boxGeometry args={[4.5, 0.09, 0.08]} />
                  <meshStandardMaterial color="#6e4e34" roughness={0.78} />
                </mesh>
              ))}
            </group>
          ))}

          {/* Woven Tatami floor border rug */}
          <mesh position={[0, FLOOR_Y + 0.01, -0.8]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[14.5, 7.2]} />
            <meshStandardMaterial color="#bcae86" roughness={0.96} />
          </mesh>

          {/* Tall ceramic bamboo floor vase */}
          <group position={[-6.8, FLOOR_Y, -3.2]}>
            <mesh position={[0, 0.72, 0]}>
              <cylinderGeometry args={[0.36, 0.44, 1.44, 16]} />
              <meshStandardMaterial color="#424542" roughness={0.55} />
            </mesh>
            {[-0.08, 0.04, 0.12].map((bx, i) => (
              <mesh key={i} position={[bx, 2.25, 0]} rotation={[0, 0, (i - 1) * 0.08]}>
                <cylinderGeometry args={[0.04, 0.055, 2.4 + i * 0.35, 7]} />
                <meshStandardMaterial color="#587d48" roughness={0.75} />
              </mesh>
            ))}
          </group>
        </group>
      )}

      {/* LOFT LIBRARY */}
      {roomTheme === 'loft_library' && (
        <group>
          {/* Flanking dark walnut bookshelves */}
          {[-7.4, 7.4].map((bx) => (
            <group key={bx} position={[bx, FLOOR_Y + 3.8, WALL_Z + 0.55]}>
              <mesh>
                <boxGeometry args={[3.6, 7.6, 0.95]} />
                <meshStandardMaterial color="#3b2b20" roughness={0.78} />
              </mesh>
              {[-2.4, -0.8, 0.8, 2.4].map((sy) => (
                <group key={sy} position={[0, sy, 0.16]}>
                  <mesh>
                    <boxGeometry args={[3.35, 0.14, 0.85]} />
                    <meshStandardMaterial color="#523b2c" roughness={0.72} />
                  </mesh>
                  {/* Muted hardcover books */}
                  {[-1.2, -0.85, -0.45, -0.1, 0.35, 0.72, 1.1].map((kx, ki) => (
                    <mesh key={ki} position={[kx, 0.42 + (ki % 3) * 0.08, 0.14]}>
                      <boxGeometry args={[0.26, 0.68 + (ki % 3) * 0.16, 0.46]} />
                      <meshStandardMaterial
                        color={
                          ['#8c4a3a', '#44635c', '#c7b89c', '#3e4f66', '#9e7c4c'][
                            (ki + (bx > 0 ? 2 : 0)) % 5
                          ]
                        }
                        roughness={0.85}
                      />
                    </mesh>
                  ))}
                </group>
              ))}
            </group>
          ))}

          {/* Warm brass wall sconce above bookshelf */}
          <group position={[-7.4, 4.4, WALL_Z + 1.12]}>
            <mesh>
              <sphereGeometry args={[0.22, 12, 10]} />
              <meshStandardMaterial
                ref={sconceMatRef}
                color="#ffe1a8"
                emissive="#ffbd6b"
                emissiveIntensity={0.85}
              />
            </mesh>
          </group>

          {/* Subtle framed botanical print centered above the tank */}
          <group position={[0, 4.35, WALL_Z + 0.09]}>
            <mesh>
              <boxGeometry args={[2.5, 1.8, 0.08]} />
              <meshStandardMaterial color="#8f6b48" roughness={0.6} />
            </mesh>
            <mesh position={[0, 0, 0.045]}>
              <planeGeometry args={[2.22, 1.52]} />
              <meshStandardMaterial color="#e8e1d0" roughness={0.9} />
            </mesh>
            <mesh position={[0, 0, 0.055]}>
              <circleGeometry args={[0.42, 18]} />
              <meshStandardMaterial color="#5c7d65" roughness={0.9} />
            </mesh>
          </group>
        </group>
      )}

      {/* CONSERVATORY GREENHOUSE */}
      {roomTheme === 'conservatory' && (
        <group>
          {/* Sage iron glass atrium panels */}
          <mesh position={[0, 2.2, WALL_Z + 0.05]}>
            <planeGeometry args={[24, 9.6]} />
            <meshStandardMaterial
              ref={windowMatRef}
              color="#cbe5eb"
              emissive="#cbe5eb"
              emissiveIntensity={0.5}
              roughness={0.22}
            />
          </mesh>
          {[-9, -6, -3, 0, 3, 6, 9].map((mx) => (
            <mesh key={mx} position={[mx, 2.2, WALL_Z + 0.14]}>
              <boxGeometry args={[0.18, 9.8, 0.18]} />
              <meshStandardMaterial color="#4f6b58" metalness={0.3} roughness={0.58} />
            </mesh>
          ))}
          {[-1.2, 1.6, 4.4].map((my) => (
            <mesh key={my} position={[0, my, WALL_Z + 0.14]}>
              <boxGeometry args={[24.2, 0.16, 0.18]} />
              <meshStandardMaterial color="#4f6b58" metalness={0.3} roughness={0.58} />
            </mesh>
          ))}

          {/* Twin lush terracotta potted plants */}
          <PottedPlant position={[-6.8, FLOOR_Y, -3.2]} scale={1.2} potColor="#b56c4c" />
          <PottedPlant position={[6.8, FLOOR_Y, -3.2]} scale={1.1} potColor="#b56c4c" />
        </group>
      )}

      {/* COASTAL LOFT */}
      {roomTheme === 'coastal_loft' && (
        <group>
          {/* Subtle whitewashed horizontal shiplap planks */}
          {[-2.8, -1.6, -0.4, 0.8, 2.0, 3.2, 4.4, 5.6].map((py) => (
            <mesh key={py} position={[0, py, WALL_Z + 0.05]}>
              <boxGeometry args={[30, 0.04, 0.04]} />
              <meshStandardMaterial color="#d2dadb" roughness={0.9} />
            </mesh>
          ))}

          {/* Pale coastal window on right */}
          <group position={[7.0, 2.4, WALL_Z + 0.1]}>
            <mesh>
              <planeGeometry args={[4.0, 4.8]} />
              <meshStandardMaterial
                ref={windowMatRef}
                color="#b8deed"
                emissive="#b8deed"
                emissiveIntensity={0.55}
              />
            </mesh>
            <mesh position={[0, 2.48, 0.06]}>
              <boxGeometry args={[4.3, 0.18, 0.14]} />
              <meshStandardMaterial color="#f5f8f7" roughness={0.7} />
            </mesh>
            <mesh position={[0, -2.48, 0.06]}>
              <boxGeometry args={[4.3, 0.22, 0.2]} />
              <meshStandardMaterial color="#f5f8f7" roughness={0.7} />
            </mesh>
          </group>

          {/* Soft woven jute rug under tank stand */}
          <mesh position={[0, FLOOR_Y + 0.015, -0.4]} rotation={[-Math.PI / 2, 0, 0]}>
            <planeGeometry args={[12.8, 6.4]} />
            <meshStandardMaterial color="#d6c6a8" roughness={0.98} />
          </mesh>

          {/* Driftwood shelf left */}
          <group position={[-7.1, 2.3, WALL_Z + 0.32]}>
            <mesh>
              <boxGeometry args={[3.2, 0.14, 0.56]} />
              <meshStandardMaterial color="#a69580" roughness={0.85} />
            </mesh>
            <mesh position={[-0.7, 0.28, 0]}>
              <cylinderGeometry args={[0.24, 0.18, 0.42, 12]} />
              <meshStandardMaterial color="#7ba1ab" roughness={0.5} />
            </mesh>
          </group>
        </group>
      )}
    </group>
  );
}

function PottedPlant({
  position,
  scale = 1,
  potColor = '#c9bfae',
}: {
  position: [number, number, number];
  scale?: number;
  potColor?: string;
}) {
  return (
    <group position={position} scale={scale}>
      <mesh position={[0, 0.58, 0]} castShadow>
        <cylinderGeometry args={[0.48, 0.36, 1.16, 14]} />
        <meshStandardMaterial color={potColor} roughness={0.82} />
      </mesh>
      <mesh position={[0, 1.25, 0]}>
        <cylinderGeometry args={[0.05, 0.08, 1.2, 6]} />
        <meshStandardMaterial color="#614a35" roughness={0.9} />
      </mesh>
      {[
        [0, 2.1, 0, 0.62],
        [-0.42, 1.85, 0.22, 0.46],
        [0.44, 1.78, -0.18, 0.48],
        [-0.22, 2.38, -0.24, 0.4],
        [0.24, 2.28, 0.26, 0.38],
      ].map(([lx, ly, lz, r], idx) => (
        <mesh key={idx} position={[lx, ly, lz]}>
          <sphereGeometry args={[r, 10, 8]} />
          <meshStandardMaterial
            color={idx % 2 === 0 ? '#487349' : '#5c8c54'}
            roughness={0.9}
          />
        </mesh>
      ))}
    </group>
  );
}
