import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { FOOD_TYPE_MAP } from '../../data/gameplay';
import { useGameStore } from '../../store/gameStore';
import { feedingSystem } from '../../systems/FeedingSystem';

const MAX_FOOD_INSTANCES = 72;
const MAX_RIPPLE_INSTANCES = 18;
const _dummy = new THREE.Object3D();
const _flakeCol = new THREE.Color(FOOD_TYPE_MAP.flakes.color);
const _waferCol = new THREE.Color(FOOD_TYPE_MAP.wafers.color);
const _shrimpCol = new THREE.Color(FOOD_TYPE_MAP.shrimp.color);

export function FoodParticles() {
  const foodMeshRef = useRef<THREE.InstancedMesh>(null);
  const rippleMeshRef = useRef<THREE.InstancedMesh>(null);

  const foodGeo = useMemo(() => {
    const g = new THREE.DodecahedronGeometry(0.058, 0);
    g.scale(1.15, 0.55, 0.95);
    return g;
  }, []);

  const rippleGeo = useMemo(() => new THREE.RingGeometry(0.06, 0.095, 16), []);

  useEffect(() => {
    return () => {
      foodGeo.dispose();
      rippleGeo.dispose();
    };
  }, [foodGeo, rippleGeo]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05);
    const t = state.clock.elapsedTime;
    const owned = useGameStore.getState().ownedUpgrades;
    feedingSystem.step(dt, t, {
      hasBioFilter: owned.includes('bio_filter'),
      hasAerator: owned.includes('quiet_aerator'),
    });

    if (foodMeshRef.current) {
      const particles = feedingSystem.particles;
      for (let i = 0; i < MAX_FOOD_INSTANCES; i++) {
        if (i < particles.length) {
          const p = particles[i];
          const fadeOut = p.age > p.maxAge - 3 ? Math.max(0, (p.maxAge - p.age) / 3) : 1;
          _dummy.position.set(p.x, p.y, p.z);
          _dummy.rotation.set(t * 0.8 + p.seed, p.seed + t * 0.5, 0);
          _dummy.scale.setScalar(p.scale * fadeOut);
          const col =
            p.foodType === 'wafers'
              ? _waferCol
              : p.foodType === 'shrimp'
              ? _shrimpCol
              : _flakeCol;
          foodMeshRef.current.setColorAt(i, col);
        } else {
          _dummy.position.set(0, -50, 0);
          _dummy.scale.setScalar(0.001);
        }
        _dummy.updateMatrix();
        foodMeshRef.current.setMatrixAt(i, _dummy.matrix);
      }
      foodMeshRef.current.instanceMatrix.needsUpdate = true;
      if (foodMeshRef.current.instanceColor) {
        foodMeshRef.current.instanceColor.needsUpdate = true;
      }
    }

    if (rippleMeshRef.current) {
      const ripples = feedingSystem.biteRipples;
      for (let i = 0; i < MAX_RIPPLE_INSTANCES; i++) {
        if (i < ripples.length) {
          const r = ripples[i];
          const prog = r.age / 0.7;
          _dummy.position.set(r.x, r.y, r.z);
          _dummy.rotation.set(0, state.camera.rotation.y, 0);
          _dummy.scale.setScalar(0.8 + prog * 2.4);
        } else {
          _dummy.position.set(0, -50, 0);
          _dummy.scale.setScalar(0.001);
        }
        _dummy.updateMatrix();
        rippleMeshRef.current.setMatrixAt(i, _dummy.matrix);
      }
      rippleMeshRef.current.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group name="food_particles">
      <instancedMesh
        ref={foodMeshRef}
        args={[foodGeo, undefined, MAX_FOOD_INSTANCES]}
        frustumCulled={false}
        renderOrder={7}
      >
        <meshStandardMaterial color="#ffffff" roughness={0.72} metalness={0.04} />
      </instancedMesh>
      <instancedMesh
        ref={rippleMeshRef}
        args={[rippleGeo, undefined, MAX_RIPPLE_INSTANCES]}
        frustumCulled={false}
        renderOrder={7}
      >
        <meshBasicMaterial
          color="#e8faf8"
          transparent
          opacity={0.45}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </instancedMesh>
    </group>
  );
}
