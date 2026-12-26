import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { useGameStore } from '../../store/gameStore';
import { worldEffects, type BonusPearl } from '../../systems/EffectsSystem';

const MAX_SPARKLES = 84;
const _dummy = new THREE.Object3D();
const _goldCol = new THREE.Color('#f4c158');
const _tealCol = new THREE.Color('#7ce0d6');
const _heartCol = new THREE.Color('#e8786e');

/**
 * Renders tactile 3D feedback particles (sparkles, happy hearts) and
 * interactive shimmering bonus pearls drifting gently through the tank.
 */
export function WorldEffects() {
  const sparkleRef = useRef<THREE.InstancedMesh>(null);
  const collectBonusPearl = useGameStore((s) => s.collectBonusPearl);
  const [pearls, setPearls] = useState<BonusPearl[]>([]);
  const pearlSyncRef = useRef(0);

  const sparkleGeo = useMemo(() => new THREE.OctahedronGeometry(0.052, 0), []);
  useEffect(() => () => sparkleGeo.dispose(), [sparkleGeo]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    worldEffects.step(dt, t);

    // Sync clickable pearl list only when count/ids change (very infrequent)
    pearlSyncRef.current += dt;
    if (pearlSyncRef.current > 0.25) {
      pearlSyncRef.current = 0;
      const cur = worldEffects.pearls;
      if (
        cur.length !== pearls.length ||
        cur.some((p, i) => pearls[i]?.id !== p.id)
      ) {
        setPearls(cur.map((p) => ({ ...p })));
      }
    }

    if (sparkleRef.current) {
      const list = worldEffects.sparkles;
      for (let i = 0; i < MAX_SPARKLES; i++) {
        if (i < list.length) {
          const s = list[i];
          const prog = s.age / s.maxAge;
          const fade = Math.max(0, 1 - prog * prog);
          _dummy.position.set(s.x, s.y, s.z);
          _dummy.rotation.set(t * 2.5 + i, t * 3.1 + i * 0.6, 0);
          _dummy.scale.setScalar(s.scale * fade);
          const c = s.kind === 'gold' ? _goldCol : s.kind === 'heart' ? _heartCol : _tealCol;
          sparkleRef.current.setColorAt(i, c);
        } else {
          _dummy.position.set(0, -60, 0);
          _dummy.scale.setScalar(0.001);
        }
        _dummy.updateMatrix();
        sparkleRef.current.setMatrixAt(i, _dummy.matrix);
      }
      sparkleRef.current.instanceMatrix.needsUpdate = true;
      if (sparkleRef.current.instanceColor) {
        sparkleRef.current.instanceColor.needsUpdate = true;
      }
    }
  });

  const handlePop = (id: number, e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    const popped = worldEffects.popPearl(id);
    if (popped) {
      collectBonusPearl(popped.coins);
      setPearls(worldEffects.pearls.map((p) => ({ ...p })));
    }
  };

  return (
    <group name="world_effects">
      <instancedMesh
        ref={sparkleRef}
        args={[sparkleGeo, undefined, MAX_SPARKLES]}
        frustumCulled={false}
        renderOrder={10}
      >
        <meshBasicMaterial toneMapped={false} transparent opacity={0.92} />
      </instancedMesh>

      {pearls.map((pearl) => (
        <PearlBubbleNode key={pearl.id} pearl={pearl} onPop={(e) => handlePop(pearl.id, e)} />
      ))}
    </group>
  );
}

function PearlBubbleNode({
  pearl,
  onPop,
}: {
  pearl: BonusPearl;
  onPop: (e: ThreeEvent<PointerEvent>) => void;
}) {
  const ref = useRef<THREE.Group>(null);
  const ringRef = useRef<THREE.Mesh>(null);

  useFrame((state) => {
    const live = worldEffects.pearls.find((p) => p.id === pearl.id);
    if (!live || !ref.current) return;
    ref.current.position.set(live.x, live.y, live.z);
    const pulse = 1 + Math.sin(state.clock.elapsedTime * 3.8 + live.seed) * 0.08;
    ref.current.scale.setScalar(pulse);
    if (ringRef.current) {
      ringRef.current.rotation.z = state.clock.elapsedTime * 1.4;
      ringRef.current.rotation.x = Math.sin(state.clock.elapsedTime * 1.1) * 0.4;
    }
  });

  return (
    <group
      ref={ref}
      position={[pearl.x, pearl.y, pearl.z]}
      onPointerDown={onPop}
      renderOrder={9}
    >
      {/* Luminous pearl core */}
      <mesh>
        <sphereGeometry args={[0.14, 16, 16]} />
        <meshPhysicalMaterial
          color="#fff4d6"
          emissive="#f5c66c"
          emissiveIntensity={0.48}
          roughness={0.08}
          metalness={0.18}
          clearcoat={1}
        />
      </mesh>
      {/* Translucent iridescent outer bubble */}
      <mesh>
        <sphereGeometry args={[0.21, 16, 16]} />
        <meshPhysicalMaterial
          color="#d8f7f5"
          roughness={0.05}
          transparent
          opacity={0.34}
          depthWrite={false}
        />
      </mesh>
      {/* Delicate golden shimmer ring */}
      <mesh ref={ringRef}>
        <torusGeometry args={[0.25, 0.012, 8, 24]} />
        <meshBasicMaterial color="#ffe29a" transparent opacity={0.75} />
      </mesh>
      {/* Generous tap target for mobile */}
      <mesh>
        <sphereGeometry args={[0.38, 8, 8]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} />
      </mesh>
    </group>
  );
}
