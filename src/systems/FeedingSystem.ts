import { FOOD_TYPE_MAP } from '../data/gameplay';
import type { FoodTypeId } from '../types/game';
import { getTankBounds, groundHeightAt, WATER_SURFACE_Y } from '../utils/terrain';
import { sampleWaterCurrent, type WaterCurrentVector } from '../utils/waterPhysics';

export interface FoodParticle {
  id: number;
  foodType: FoodTypeId;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxAge: number;
  settled: boolean;
  eaten: boolean;
  scale: number;
  seed: number;
}

export interface FeedingEnvOptions {
  hasBioFilter?: boolean;
  hasAerator?: boolean;
}

let nextFoodId = 1;
const _currentScratch: WaterCurrentVector = { vx: 0, vy: 0, vz: 0 };

/**
 * Pure simulation pool for falling food flakes, wafers, and shrimp treats.
 * Models surface tension linger (flakes), hydrodynamic drag, lily-pipe current advection,
 * air-stone bubble plume updraft, and uneaten decay feeding the tank's ammonia cycle.
 */
class FeedingSimulation {
  public particles: FoodParticle[] = [];
  public biteRipples: Array<{ x: number; y: number; z: number; age: number }> = [];
  private decayedCount = 0;

  public consumeDecayedCount(): number {
    const count = this.decayedCount;
    this.decayedCount = 0;
    return count;
  }

  public dropFoodBurst(x: number, z: number, count = 4, foodType: FoodTypeId = 'flakes'): void {
    const { halfW, halfD } = getTankBounds();
    const clampedX = Math.max(-halfW + 0.45, Math.min(halfW - 0.45, x));
    const clampedZ = Math.max(-halfD + 0.45, Math.min(halfD - 0.45, z));
    const def = FOOD_TYPE_MAP[foodType];
    for (let i = 0; i < count; i++) {
      this.particles.push({
        id: nextFoodId++,
        foodType,
        x: clampedX + (Math.random() - 0.5) * 0.42,
        y: WATER_SURFACE_Y - 0.03 - Math.random() * 0.06,
        z: clampedZ + (Math.random() - 0.5) * 0.42,
        vx: (Math.random() - 0.5) * 0.14,
        vy: foodType === 'flakes' ? -0.02 : def.sinkSpeed * 0.45 - Math.random() * 0.06,
        vz: (Math.random() - 0.5) * 0.11,
        age: 0,
        maxAge: foodType === 'wafers' ? 32 : 24 + Math.random() * 8,
        settled: false,
        eaten: false,
        scale: def.scale * (0.8 + Math.random() * 0.35),
        seed: Math.random() * Math.PI * 2,
      });
    }
    if (this.particles.length > 72) {
      this.particles.splice(0, this.particles.length - 72);
    }
  }

  public markEaten(id: number): FoodTypeId | null {
    const p = this.particles.find((item) => item.id === id);
    if (p && !p.eaten) {
      p.eaten = true;
      this.biteRipples.push({ x: p.x, y: p.y, z: p.z, age: 0 });
      if (this.biteRipples.length > 18) {
        this.biteRipples.shift();
      }
      return p.foodType;
    }
    return null;
  }

  public step(dt: number, elapsedTime: number, env: FeedingEnvOptions = {}): void {
    const { halfW, halfD } = getTankBounds();
    const maxX = halfW - 0.3;
    const maxZ = halfD - 0.3;

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt;
      if (p.eaten) {
        this.particles.splice(i, 1);
        continue;
      }
      if (p.age >= p.maxAge) {
        // Uneaten rotting food contributes organic waste & ammonia back to tank chemistry
        this.decayedCount += p.foodType === 'wafers' ? 1.4 : p.foodType === 'shrimp' ? 1.2 : 0.7;
        this.particles.splice(i, 1);
        continue;
      }

      if (!p.settled) {
        const def = FOOD_TYPE_MAP[p.foodType];
        const current = sampleWaterCurrent(p.x, p.y, p.z, {
          hasBioFilter: env.hasBioFilter,
          hasAerator: env.hasAerator,
          out: _currentScratch,
        });

        // Lighter flakes drift more readily with the water current than dense sinking wafers
        const driftScale = p.foodType === 'wafers' ? 0.28 : p.foodType === 'shrimp' ? 0.62 : 1.05;
        const swayAmp = p.foodType === 'wafers' ? 0.04 : 0.095;
        const swayX = Math.sin(elapsedTime * 1.8 + p.seed) * swayAmp;
        const swayZ = Math.cos(elapsedTime * 1.35 + p.seed * 1.7) * (swayAmp * 0.72);

        // Quadratic-style hydrodynamic drag pulling velocity toward local water current
        const targetVx = current.vx * driftScale + swayX;
        const targetVz = current.vz * driftScale + swayZ;
        const dragRate = p.foodType === 'wafers' ? 3.2 : 2.1;
        p.vx += (targetVx - p.vx) * Math.min(1, dt * dragRate);
        p.vz += (targetVz - p.vz) * Math.min(1, dt * dragRate);

        // Surface tension linger: thin flakes briefly float near the meniscus before soaking & sinking
        const surfaceTensionActive =
          p.foodType === 'flakes' && p.age < 1.25 && p.y > WATER_SURFACE_Y - 0.12;
        const baseSink = surfaceTensionActive ? -0.015 : def.sinkSpeed - Math.sin(p.seed) * 0.04;
        const targetVy = baseSink + current.vy * (p.foodType === 'wafers' ? 0.16 : 0.68);
        p.vy += (targetVy - p.vy) * Math.min(1, dt * 1.8);

        p.x += p.vx * dt;
        p.y = Math.min(WATER_SURFACE_Y - 0.02, p.y + p.vy * dt);
        p.z += p.vz * dt;

        if (p.x < -maxX) { p.x = -maxX; p.vx = Math.abs(p.vx) * 0.4; }
        if (p.x > maxX) { p.x = maxX; p.vx = -Math.abs(p.vx) * 0.4; }
        if (p.z < -maxZ) { p.z = -maxZ; p.vz = Math.abs(p.vz) * 0.4; }
        if (p.z > maxZ) { p.z = maxZ; p.vz = -Math.abs(p.vz) * 0.4; }

        const floorY = groundHeightAt(p.x, p.z) + 0.04;
        if (p.y <= floorY) {
          p.y = floorY;
          p.settled = true;
          p.vy = 0;
        }
      }
    }

    for (let i = this.biteRipples.length - 1; i >= 0; i--) {
      this.biteRipples[i].age += dt;
      if (this.biteRipples[i].age > 0.7) {
        this.biteRipples.splice(i, 1);
      }
    }
  }

  public clear(): void {
    this.particles = [];
    this.biteRipples = [];
    this.decayedCount = 0;
  }
}

export const feedingSystem = new FeedingSimulation();
