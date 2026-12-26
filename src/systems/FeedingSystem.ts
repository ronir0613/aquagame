import { FOOD_TYPE_MAP } from '../data/gameplay';
import type { FoodTypeId } from '../types/game';
import { getTankBounds, groundHeightAt, WATER_SURFACE_Y } from '../utils/terrain';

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

let nextFoodId = 1;

/**
 * Pure simulation pool for falling food flakes, wafers, and shrimp treats.
 * Kept outside React state so 60fps physics never causes re-renders.
 */
class FeedingSimulation {
  public particles: FoodParticle[] = [];
  public biteRipples: Array<{ x: number; y: number; z: number; age: number }> = [];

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
        y: WATER_SURFACE_Y - 0.04 - Math.random() * 0.08,
        z: clampedZ + (Math.random() - 0.5) * 0.42,
        vx: (Math.random() - 0.5) * 0.16,
        vy: def.sinkSpeed * 0.45 - Math.random() * 0.08,
        vz: (Math.random() - 0.5) * 0.12,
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

  public step(dt: number, elapsedTime: number): void {
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.age += dt;
      if (p.eaten || p.age >= p.maxAge) {
        this.particles.splice(i, 1);
        continue;
      }
      if (!p.settled) {
        const def = FOOD_TYPE_MAP[p.foodType];
        const swayAmp = p.foodType === 'wafers' ? 0.05 : 0.11;
        const swayX = Math.sin(elapsedTime * 1.8 + p.seed) * swayAmp;
        const swayZ = Math.cos(elapsedTime * 1.35 + p.seed * 1.7) * (swayAmp * 0.72);
        p.x += (p.vx + swayX) * dt;
        p.z += (p.vz + swayZ) * dt;
        p.vx *= 0.96;
        p.vz *= 0.96;
        const sinkSpeed = def.sinkSpeed - Math.sin(p.seed) * 0.04;
        p.vy += (sinkSpeed - p.vy) * Math.min(1, dt * 1.6);
        p.y += p.vy * dt;

        const { halfW, halfD } = getTankBounds();
        const maxX = halfW - 0.3;
        const maxZ = halfD - 0.3;
        if (p.x < -maxX) { p.x = -maxX; p.vx = Math.abs(p.vx) * 0.5; }
        if (p.x > maxX) { p.x = maxX; p.vx = -Math.abs(p.vx) * 0.5; }
        if (p.z < -maxZ) { p.z = -maxZ; p.vz = Math.abs(p.vz) * 0.5; }
        if (p.z > maxZ) { p.z = maxZ; p.vz = -Math.abs(p.vz) * 0.5; }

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
  }
}

export const feedingSystem = new FeedingSimulation();
