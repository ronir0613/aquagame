import { useEffect, useMemo, useRef } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { FISH_SPECIES_MAP } from '../../data/fish';
import { useGameStore } from '../../store/gameStore';
import { getGrowthScale } from '../../systems/AquariumSystem';
import { worldEffects } from '../../systems/EffectsSystem';
import {
  createFishRuntime,
  stepFishBehaviors,
  type FishRuntimeState,
} from '../../systems/FishBehavior';
import type { FishInstance } from '../../types/game';
import { createSampledDayNight, sampleDayNightInto } from '../../utils/dayNight';
import { buildFishRig, type FishRig } from './fishGeometry';

const _fishDaySample = createSampledDayNight();

interface FishSchoolProps {
  onFishSelect: (fishId: string) => void;
}

export function FishSchool({ onFishSelect }: FishSchoolProps) {
  const fishList = useGameStore((s) => s.fish);
  const selectedFishId = useGameStore((s) => s.selectedFishId);
  const interactionMode = useGameStore((s) => s.interactionMode);
  const petBurstSignal = useGameStore((s) => s.petBurstSignal);

  const runtimesRef = useRef<Map<string, FishRuntimeState>>(new Map());
  const rigsRef = useRef<Map<string, FishRig>>(new Map());
  const ringRef = useRef<THREE.Mesh>(null);
  const lastPetTickRef = useRef<number>(0);

  // Trigger joyful wiggle when a fish is petted
  useEffect(() => {
    if (!petBurstSignal || petBurstSignal.tick === lastPetTickRef.current) return;
    lastPetTickRef.current = petBurstSignal.tick;
    const rt = runtimesRef.current.get(petBurstSignal.fishId);
    if (rt) {
      rt.happyTimer = 0.9;
      rt.restingTimer = 0;
    }
  }, [petBurstSignal]);

  // Sync runtime pool whenever fish are bought or rehomed
  useEffect(() => {
    const aliveIds = new Set(fishList.map((f) => f.id));
    for (const f of fishList) {
      const existing = runtimesRef.current.get(f.id);
      if (!existing) {
        runtimesRef.current.set(f.id, createFishRuntime(f));
      } else {
        existing.hunger = f.hunger;
        existing.happiness = f.happiness;
      }
    }
    for (const id of Array.from(runtimesRef.current.keys())) {
      if (!aliveIds.has(id)) {
        runtimesRef.current.delete(id);
        worldEffects.fishPositions.delete(id);
      }
    }
  }, [fishList]);

  useFrame((_, delta) => {
    const state = useGameStore.getState();
    const speedMult = state.settings.gameSpeed === 4 ? 1.55 : state.settings.gameSpeed === 2 ? 1.25 : 1.0;
    const dt = Math.min(delta, 0.05) * speedMult;
    const runtimes = Array.from(runtimesRef.current.values());

    sampleDayNightInto(state.settings.timeOfDay, _fishDaySample);
    const eatEvents = stepFishBehaviors(runtimes, state.decorations, dt, {
      oxygen: state.conditions.oxygen,
      ammonia: state.conditions.ammonia,
      nitrite: state.conditions.nitrite,
      temperature: state.conditions.temperature,
      nightFactor: _fishDaySample.nightFactor,
      hasBioFilter: state.ownedUpgrades.includes('bio_filter'),
      hasAerator: state.ownedUpgrades.includes('quiet_aerator'),
    });
    if (eatEvents.length > 0) {
      for (const ev of eatEvents) {
        state.recordFishAteFood(ev.fishId, ev.foodType);
      }
    }

    const lowOxygen = state.conditions.oxygen < 36;
    const tClock = performance.now() * 0.001;

    for (const f of state.fish) {
      const rt = runtimesRef.current.get(f.id);
      const rig = rigsRef.current.get(f.id);
      if (!rt || !rig) continue;

      const isSick = Boolean(f.ailment && f.ailment !== 'none');
      const isCritical = f.health < 45;
      const unwell = isSick || isCritical;

      // Publish live fish position for camera follow & burst effects
      let cachedPos = worldEffects.fishPositions.get(f.id);
      if (!cachedPos) {
        cachedPos = { x: rt.x, y: rt.y, z: rt.z };
        worldEffects.fishPositions.set(f.id, cachedPos);
      } else {
        cachedPos.x = rt.x;
        cachedPos.y = rt.y;
        cachedPos.z = rt.z;
      }

      const sp = FISH_SPECIES_MAP[f.speciesId];
      const growth = getGrowthScale(f.growthStage);
      const scale = sp.baseScale * growth;

      // Subtle upward gasping drift when oxygen is critically low
      const yOffset = lowOxygen && f.speciesId !== 'corydoras' ? 0.16 + Math.sin(tClock * 1.4 + f.personality * 6) * 0.05 : 0;
      rig.root.position.set(rt.x, Math.min(1.62, rt.y + yOffset), rt.z);
      rig.root.rotation.set(rt.pitch + (unwell ? 0.08 : 0), rt.yaw, 0, 'YXZ');
      rig.root.scale.setScalar(scale);

      const happyBoost = rt.happyTimer > 0 ? 0.25 : 0;
      const lethargy = unwell ? 0.58 : 1.0;
      const swishAmp =
        (rt.feedingTimer > 0 ? 0.42 : rt.happyTimer > 0 ? 0.48 : rt.restingTimer > 0 ? 0.14 : 0.28) *
        lethargy;
      const phaseRate = unwell ? 0.65 : 1 + happyBoost * 2;
      rig.tailPivot.rotation.y = Math.sin(rt.tailPhase * phaseRate) * swishAmp;
      rig.bodyPivot.rotation.y = -Math.sin(rt.tailPhase * phaseRate) * (swishAmp * 0.16);
      rig.dorsalFin.rotation.z = Math.sin(rt.tailPhase * 0.8) * (unwell ? 0.03 : 0.08);

      rig.pectoralLeft.rotation.y = 0.55 + Math.sin(rt.finPhase * phaseRate) * (unwell ? 0.12 : 0.25);
      rig.pectoralRight.rotation.y = -0.55 - Math.sin(rt.finPhase * phaseRate) * (unwell ? 0.12 : 0.25);

      // Joyful little barrel-shimmy when petted, or gentle tired sideways list when unwell
      if (rt.happyTimer > 0) {
        rig.bodyPivot.rotation.z = Math.sin(rt.happyTimer * 26) * 0.18;
      } else if (unwell) {
        rig.bodyPivot.rotation.z =
          Math.sin(tClock * 1.1 + f.personality * 5) * 0.12 + (isCritical ? 0.24 : 0.14);
      } else {
        rig.bodyPivot.rotation.z = 0;
      }
      rig.bodyPivot.rotation.x = rt.mouthOpen > 0.01 ? -rt.mouthOpen * 0.16 : 0;
    }

    if (ringRef.current) {
      const selFish = state.selectedFishId ? state.fish.find((x) => x.id === state.selectedFishId) : null;
      const sel = state.selectedFishId ? runtimesRef.current.get(state.selectedFishId) : null;
      if (sel && selFish && state.interactionMode === 'inspect') {
        ringRef.current.visible = true;
        ringRef.current.position.set(sel.x, sel.y, sel.z);
        ringRef.current.rotation.z += dt * 0.8;
        const mat = ringRef.current.material as THREE.MeshBasicMaterial;
        const isWarn = (selFish.ailment && selFish.ailment !== 'none') || selFish.health < 45;
        mat.color.set(isWarn ? '#e06d53' : '#fff4d6');
      } else {
        ringRef.current.visible = false;
      }
    }
  });

  const handleFishClick = (fish: FishInstance, e: ThreeEvent<MouseEvent>) => {
    if (interactionMode !== 'inspect') return;
    e.stopPropagation();
    const state = useGameStore.getState();
    // Clicking an already-selected fish playfully pets it!
    if (state.selectedFishId === fish.id) {
      state.petFish(fish.id);
    } else {
      onFishSelect(fish.id);
    }
  };

  return (
    <group name="fish_school">
      {fishList.map((fish) => (
        <SingleFishNode
          key={fish.id}
          fish={fish}
          onRigReady={(id, rig) => {
            if (rig) rigsRef.current.set(id, rig);
            else rigsRef.current.delete(id);
          }}
          onSelect={(e) => handleFishClick(fish, e)}
        />
      ))}

      <mesh ref={ringRef} visible={selectedFishId !== null && interactionMode === 'inspect'}>
        <ringGeometry args={[0.38, 0.43, 32]} />
        <meshBasicMaterial
          color="#fff4d6"
          transparent
          opacity={0.78}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
    </group>
  );
}

interface SingleFishNodeProps {
  fish: FishInstance;
  onRigReady: (id: string, rig: FishRig | null) => void;
  onSelect: (e: ThreeEvent<MouseEvent>) => void;
}

function SingleFishNode({ fish, onRigReady, onSelect }: SingleFishNodeProps) {
  const rig = useMemo(() => buildFishRig(fish.speciesId, fish.hueShift), [fish.speciesId, fish.hueShift]);

  useEffect(() => {
    onRigReady(fish.id, rig);
    return () => {
      onRigReady(fish.id, null);
      rig.disposables.geometries.forEach((g) => g.dispose());
      rig.disposables.materials.forEach((m) => m.dispose());
    };
  }, [fish.id, rig, onRigReady]);

  return (
    <group>
      <primitive object={rig.root} onClick={onSelect} />
    </group>
  );
}
