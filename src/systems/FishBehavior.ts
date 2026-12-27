import { DECORATION_MAP } from '../data/decorations';
import { FISH_SPECIES_MAP } from '../data/fish';
import type { FishInstance, PlacedDecoration } from '../types/game';
import {
  getTankBounds,
  getZoneBoundsY,
  groundHeightAt,
  SWIM_MARGIN_X,
  SWIM_MARGIN_Z,
  WATER_SURFACE_Y,
} from '../utils/terrain';
import {
  getThermalMetabolismFactor,
  sampleWaterCurrent,
  type WaterCurrentVector,
} from '../utils/waterPhysics';
import { feedingSystem } from './FeedingSystem';

export interface FishEnvParams {
  oxygen?: number;
  ammonia?: number;
  nitrite?: number;
  temperature?: number;
  nightFactor?: number;
  hasBioFilter?: boolean;
  hasAerator?: boolean;
}

const _fishCurrent: WaterCurrentVector = { vx: 0, vy: 0, vz: 0 };

export interface FishRuntimeState {
  id: string;
  speciesId: FishInstance['speciesId'];
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  pitch: number;
  tailPhase: number;
  finPhase: number;
  targetX: number;
  targetY: number;
  targetZ: number;
  wanderTimer: number;
  restingTimer: number;
  feedingTimer: number;
  happyTimer: number;
  mouthOpen: number;
  hunger: number;
  happiness: number;
  targetFoodId: number | null;
}

export interface FishEatEvent {
  fishId: string;
  foodId: number;
  foodType: import('../types/game').FoodTypeId;
  x: number;
  y: number;
  z: number;
}

/**
 * Pure TypeScript steering simulation for all fish in the tank.
 * Supports:
 * - Smooth continuous swimming & natural banking/turning
 * - Preferred depth zones (top / middle / bottom)
 * - Soft boids schooling for schooling species (Neon Tetra, Corydoras, Rasbora)
 * - Glass wall & substrate avoidance
 * - Decoration obstacle steering
 * - Food seeking & consumption with subtle feeding animation
 * - Calm resting pauses near bottom or plants
 */
export function createFishRuntime(fish: FishInstance): FishRuntimeState {
  const species = FISH_SPECIES_MAP[fish.speciesId];
  const { halfW, halfD } = getTankBounds();
  const x = (Math.random() - 0.5) * (halfW * 1.3);
  const z = (Math.random() - 0.5) * (halfD * 1.15);
  const zone = getZoneBoundsY(species.preferredZone, x, z);
  const y = zone.minY + Math.random() * (zone.maxY - zone.minY);
  const yaw = Math.random() * Math.PI * 2;
  const speed = species.baseSpeed * 0.65;

  return {
    id: fish.id,
    speciesId: fish.speciesId,
    x,
    y,
    z,
    vx: Math.sin(yaw) * speed,
    vy: 0,
    vz: Math.cos(yaw) * speed,
    yaw,
    pitch: 0,
    tailPhase: Math.random() * Math.PI * 2,
    finPhase: Math.random() * Math.PI * 2,
    targetX: (Math.random() - 0.5) * (halfW * 1.4),
    targetY: y,
    targetZ: (Math.random() - 0.5) * (halfD * 1.25),
    wanderTimer: 2 + Math.random() * 4,
    restingTimer: 0,
    feedingTimer: 0,
    happyTimer: 0,
    mouthOpen: 0,
    hunger: fish.hunger,
    happiness: fish.happiness,
    targetFoodId: null,
  };
}

export function stepFishBehaviors(
  runtimes: FishRuntimeState[],
  decorations: PlacedDecoration[],
  dtSeconds: number,
  env: FishEnvParams = {}
): FishEatEvent[] {
  const dt = Math.min(dtSeconds, 0.05);
  const eatEvents: FishEatEvent[] = [];
  const foods = feedingSystem.particles;

  const { halfW, halfD } = getTankBounds();
  const maxX = halfW - SWIM_MARGIN_X;
  const maxZ = halfD - SWIM_MARGIN_Z;

  const oxygen = env.oxygen ?? 92;
  const ammonia = env.ammonia ?? 6;
  const nitrite = env.nitrite ?? 0;
  const q10 = getThermalMetabolismFactor(env.temperature ?? 24);
  const nightFactor = env.nightFactor ?? 0;
  const isHypoxic = oxygen < 44;
  const toxinLevel = Math.max(ammonia, nitrite * 1.15);
  const toxinLethargy = toxinLevel > 52 ? Math.max(0.62, 1 - (toxinLevel - 52) / 110) : 1.0;
  const circadianFactor = 1 - Math.max(0, nightFactor - 0.35) * 0.42;

  for (let i = 0; i < runtimes.length; i++) {
    const f = runtimes[i];
    const species = FISH_SPECIES_MAP[f.speciesId];
    const zone = getZoneBoundsY(species.preferredZone, f.x, f.z);

    let ax = 0;
    let ay = 0;
    let az = 0;
    let desiredSpeed =
      species.baseSpeed *
      (0.72 + (f.happiness / 100) * 0.2) *
      (0.84 + (q10 - 1) * 0.38) *
      toxinLethargy *
      circadianFactor;

    // Decay feeding excitement animation; pump gills visibly faster when hypoxic
    if (f.feedingTimer > 0) {
      f.feedingTimer = Math.max(0, f.feedingTimer - dt);
      f.mouthOpen = Math.max(0, Math.sin(f.feedingTimer * 18) * 0.5 + 0.5) * Math.min(1, f.feedingTimer * 2);
    } else if (isHypoxic && species.id !== 'corydoras' && species.id !== 'kuhli_loach') {
      f.mouthOpen = Math.max(0, Math.sin(f.tailPhase * 1.9) * 0.5 + 0.5) * 0.72;
    } else {
      f.mouthOpen = 0;
    }

    if (f.happyTimer > 0) {
      f.happyTimer = Math.max(0, f.happyTimer - dt);
    }

    // 1. Food seeking (highest priority when food is present)
    let nearestFood: (typeof foods)[number] | null = null;
    let nearestFoodDistSq = 9999;
    const senseRange = f.hunger > 20 ? 5.6 : 4.2;
    for (let j = 0; j < foods.length; j++) {
      const food = foods[j];
      if (food.eaten) continue;
      const dx = food.x - f.x;
      const dy = food.y - f.y;
      const dz = food.z - f.z;
      const distSq = dx * dx + dy * dy + dz * dz;
      if (distSq < senseRange * senseRange && distSq < nearestFoodDistSq) {
        nearestFoodDistSq = distSq;
        nearestFood = food;
      }
    }

    if (nearestFood) {
      f.restingTimer = 0;
      f.targetFoodId = nearestFood.id;
      const dx = nearestFood.x - f.x;
      const dy = nearestFood.y - f.y;
      const dz = nearestFood.z - f.z;
      const dist = Math.sqrt(nearestFoodDistSq) || 0.001;
      desiredSpeed = species.baseSpeed * 1.48;
      ax += (dx / dist) * 3.8;
      ay += (dy / dist) * 3.8;
      az += (dz / dist) * 3.8;

      if (dist < 0.36) {
        const eatenType = feedingSystem.markEaten(nearestFood.id) ?? nearestFood.foodType;
        f.feedingTimer = 0.55;
        f.hunger = Math.max(0, f.hunger - 22);
        eatEvents.push({
          fishId: f.id,
          foodId: nearestFood.id,
          foodType: eatenType,
          x: f.x,
          y: f.y,
          z: f.z,
        });
        f.targetFoodId = null;
      }
    } else {
      f.targetFoodId = null;

      // 2. Calm resting pauses (especially corydoras & betta)
      if (f.restingTimer > 0) {
        f.restingTimer -= dt;
        desiredSpeed = species.baseSpeed * 0.14;
      } else {
        f.wanderTimer -= dt;
        if (f.wanderTimer <= 0) {
          const baseRest =
            species.id === 'corydoras' ? 0.3 : species.id === 'betta' ? 0.24 : 0.08;
          const restChance = baseRest + nightFactor * 0.22;
          if (!isHypoxic && Math.random() < restChance) {
            f.restingTimer = (1.6 + Math.random() * 2.2) * (1 + nightFactor * 0.65);
            f.wanderTimer = 3 + Math.random() * 3;
          } else {
            f.targetX = (Math.random() - 0.5) * (maxX * 1.75);
            f.targetZ = (Math.random() - 0.5) * (maxZ * 1.7);
            const targetZone = getZoneBoundsY(species.preferredZone, f.targetX, f.targetZ);
            // At night fish drift slightly lower toward sheltered plants; in hypoxia they seek the surface
            const rawY = targetZone.minY + Math.random() * (targetZone.maxY - targetZone.minY);
            f.targetY =
              isHypoxic && species.id !== 'corydoras' && species.id !== 'kuhli_loach'
                ? WATER_SURFACE_Y - 0.32 - Math.random() * 0.22
                : nightFactor > 0.65
                ? targetZone.minY + (rawY - targetZone.minY) * 0.45
                : rawY;
            f.wanderTimer = 3.2 + Math.random() * 4.5;
          }
        }

        // Gentle steering toward wander waypoint
        const dx = f.targetX - f.x;
        const dy = f.targetY - f.y;
        const dz = f.targetZ - f.z;
        const d = Math.hypot(dx, dy, dz) || 0.001;
        if (d > 0.35) {
          ax += (dx / d) * 0.72;
          ay += (dy / d) * 0.55;
          az += (dz / d) * 0.72;
        } else {
          f.wanderTimer = 0.2;
        }
      }

      // 3. Schooling (boids cohesion + alignment + separation)
      let sepX = 0, sepY = 0, sepZ = 0;
      let cohX = 0, cohY = 0, cohZ = 0;
      let aliX = 0, aliY = 0, aliZ = 0;
      let schoolCount = 0;

      for (let j = 0; j < runtimes.length; j++) {
        if (i === j) continue;
        const o = runtimes[j];
        const dx = o.x - f.x;
        const dy = o.y - f.y;
        const dz = o.z - f.z;
        const distSq = dx * dx + dy * dy + dz * dz;
        if (distSq < 0.0001) continue;
        const dist = Math.sqrt(distSq);

        // Personal space separation for all fish
        const sepDist = f.speciesId === o.speciesId && species.schooling ? 0.58 : 0.78;
        if (dist < sepDist) {
          const push = (sepDist - dist) / sepDist;
          sepX -= (dx / dist) * push * 2.1;
          sepY -= (dy / dist) * push * 1.4;
          sepZ -= (dz / dist) * push * 2.1;
        }

        // Cohesion + alignment only for same schooling species
        if (species.schooling && o.speciesId === f.speciesId && dist < 2.9) {
          cohX += o.x;
          cohY += o.y;
          cohZ += o.z;
          aliX += o.vx;
          aliY += o.vy;
          aliZ += o.vz;
          schoolCount++;
        }
      }

      ax += sepX;
      ay += sepY;
      az += sepZ;

      if (schoolCount > 0) {
        const inv = 1 / schoolCount;
        ax += (cohX * inv - f.x) * 0.65 + (aliX * inv - f.vx) * 0.48;
        ay += (cohY * inv - f.y) * 0.42 + (aliY * inv - f.vy) * 0.35;
        az += (cohZ * inv - f.z) * 0.65 + (aliZ * inv - f.vz) * 0.48;
      }
    }

    // 4. Soft preferred vertical zone guidance + hypoxia surface gasping pull
    if (isHypoxic && species.id !== 'corydoras' && species.id !== 'kuhli_loach') {
      const gaspY = WATER_SURFACE_Y - 0.34;
      if (f.y < gaspY) ay += (gaspY - f.y) * 1.55;
    } else {
      if (f.y < zone.minY) ay += (zone.minY - f.y) * 2.4;
      if (f.y > zone.maxY) ay -= (f.y - zone.maxY) * 2.1;
    }

    // 5. Gentle obstacle avoidance around solid decorations
    for (let k = 0; k < decorations.length; k++) {
      const dec = decorations[k];
      const def = DECORATION_MAP[dec.typeId];
      if (!def) continue;
      if (def.category === 'plants') continue; // Fish love weaving softly past leaves!
      const obsTopY = groundHeightAt(dec.x, dec.z) + def.height * dec.scale * 0.85;
      if (f.y < obsTopY + 0.25) {
        const dx = f.x - dec.x;
        const dz = f.z - dec.z;
        const r = def.footprintRadius * dec.scale * 0.78 + 0.36;
        const dSq = dx * dx + dz * dz;
        if (dSq < r * r && dSq > 0.0001) {
          const d = Math.sqrt(dSq);
          const push = (r - d) / r;
          ax += (dx / d) * push * 2.4;
          az += (dz / d) * push * 2.4;
          ay += push * 0.6;
        }
      }
    }

    // 6. Soft glass wall & floor boundaries
    const wallMargin = 0.55;
    if (f.x > maxX - wallMargin) ax -= ((f.x - (maxX - wallMargin)) / wallMargin) * 3.5;
    if (f.x < -maxX + wallMargin) ax += (((-maxX + wallMargin) - f.x) / wallMargin) * 3.5;
    if (f.z > maxZ - wallMargin) az -= ((f.z - (maxZ - wallMargin)) / wallMargin) * 3.5;
    if (f.z < -maxZ + wallMargin) az += (((-maxZ + wallMargin) - f.z) / wallMargin) * 3.5;

    const floorY = groundHeightAt(f.x, f.z) + 0.22;
    const ceilY = WATER_SURFACE_Y - 0.26;
    if (f.y < floorY + 0.2) ay += 3.6;
    if (f.y > ceilY - 0.15) ay -= 3.2;

    // 7. Gentle hydrodynamic drift from lily-pipe outflow & air-stone plume (subtle rheotaxis)
    const current = sampleWaterCurrent(f.x, f.y, f.z, {
      hasBioFilter: env.hasBioFilter,
      hasAerator: env.hasAerator,
      out: _fishCurrent,
    });
    const driftResistance = f.feedingTimer > 0 ? 0.12 : 0.34;
    ax += current.vx * 0.42;
    ay += current.vy * 0.35;
    az += current.vz * 0.42;

    // Integrate velocity smoothly
    f.vx += ax * dt;
    f.vy += ay * dt;
    f.vz += az * dt;

    // Mild damping & speed clamping
    const speed = Math.hypot(f.vx, f.vy, f.vz) || 0.0001;
    const clampedSpeed = speed + (desiredSpeed - speed) * Math.min(1, dt * 3.0);
    f.vx = (f.vx / speed) * clampedSpeed;
    f.vy = (f.vy / speed) * clampedSpeed;
    f.vz = (f.vz / speed) * clampedSpeed;

    f.x = Math.max(-maxX, Math.min(maxX, f.x + (f.vx + current.vx * driftResistance) * dt));
    f.y = Math.max(floorY, Math.min(ceilY, f.y + (f.vy + current.vy * driftResistance * 0.6) * dt));
    f.z = Math.max(-maxZ, Math.min(maxZ, f.z + (f.vz + current.vz * driftResistance) * dt));

    // Smooth orientation (yaw & subtle pitch)
    const horizSpeed = Math.hypot(f.vx, f.vz);
    if (horizSpeed > 0.03) {
      const targetYaw = Math.atan2(f.vx, f.vz);
      let diff = targetYaw - f.yaw;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      f.yaw += diff * Math.min(1, dt * 5.2);
    }

    const targetPitch = Math.max(-0.42, Math.min(0.42, Math.atan2(-f.vy, Math.max(0.15, horizSpeed))));
    f.pitch += (targetPitch - f.pitch) * Math.min(1, dt * 4.5);

    // Advance swimming fin/tail oscillation speed proportionally to velocity
    const swimCycle = 3.2 + clampedSpeed * 5.2;
    f.tailPhase += dt * swimCycle;
    f.finPhase += dt * (4.0 + clampedSpeed * 2.5);
  }

  return eatEvents;
}
