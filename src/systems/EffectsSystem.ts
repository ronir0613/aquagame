import { getTankBounds, WATER_SURFACE_Y } from '../utils/terrain';

export interface SparkleParticle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  maxAge: number;
  scale: number;
  kind: 'gold' | 'teal' | 'heart';
}

export interface BonusPearl {
  id: number;
  x: number;
  y: number;
  z: number;
  vy: number;
  age: number;
  maxAge: number;
  coins: number;
  seed: number;
}

let pearlIdCounter = 1;

/**
 * Lightweight imperative pool for juicy 3D feedback bursts (sparkles, happy hearts)
 * and collectible shimmering bonus pearls that drift gently up through the water.
 */
class WorldEffectsManager {
  public sparkles: SparkleParticle[] = [];
  public pearls: BonusPearl[] = [];
  public fishPositions: Map<string, { x: number; y: number; z: number }> = new Map();
  private pearlCooldown = 9; // First pearl appears after ~9 seconds so players discover it quickly!

  public spawnBurst(
    x: number,
    y: number,
    z: number,
    kind: SparkleParticle['kind'],
    count = 8
  ): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 0.45 + Math.random() * 0.75;
      this.sparkles.push({
        x,
        y,
        z,
        vx: Math.cos(a) * spd * 0.7,
        vy: 0.55 + Math.random() * 0.9,
        vz: Math.sin(a) * spd * 0.7,
        age: 0,
        maxAge: 0.8 + Math.random() * 0.55,
        scale: 0.8 + Math.random() * 0.65,
        kind,
      });
    }
    if (this.sparkles.length > 84) {
      this.sparkles.splice(0, this.sparkles.length - 84);
    }
  }

  public spawnPearl(): void {
    if (this.pearls.length >= 2) return;
    const { halfW, halfD } = getTankBounds();
    this.pearls.push({
      id: pearlIdCounter++,
      x: (Math.random() - 0.5) * (halfW * 1.45),
      y: -1.15,
      z: (Math.random() - 0.5) * (halfD * 0.9),
      vy: 0.14 + Math.random() * 0.08,
      age: 0,
      maxAge: 19,
      coins: 12 + Math.floor(Math.random() * 14),
      seed: Math.random() * Math.PI * 2,
    });
  }

  public popPearl(id: number): BonusPearl | null {
    const idx = this.pearls.findIndex((p) => p.id === id);
    if (idx === -1) return null;
    const [pearl] = this.pearls.splice(idx, 1);
    this.spawnBurst(pearl.x, pearl.y, pearl.z, 'gold', 12);
    return pearl;
  }

  public step(dt: number, elapsedTime: number): void {
    for (let i = this.sparkles.length - 1; i >= 0; i--) {
      const s = this.sparkles[i];
      s.age += dt;
      if (s.age >= s.maxAge) {
        this.sparkles.splice(i, 1);
        continue;
      }
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;
      s.vx *= 0.94;
      s.vz *= 0.94;
      s.vy -= 0.45 * dt;
    }

    this.pearlCooldown -= dt;
    if (this.pearlCooldown <= 0) {
      this.spawnPearl();
      this.pearlCooldown = 22 + Math.random() * 16;
    }

    for (let i = this.pearls.length - 1; i >= 0; i--) {
      const p = this.pearls[i];
      p.age += dt;
      p.y += p.vy * dt;
      p.x += Math.sin(elapsedTime * 1.1 + p.seed) * 0.16 * dt;
      if (p.age >= p.maxAge || p.y > WATER_SURFACE_Y - 0.12) {
        this.pearls.splice(i, 1);
      }
    }
  }

  public clear(): void {
    this.sparkles = [];
    this.pearls = [];
    this.pearlCooldown = 10;
  }
}

export const worldEffects = new WorldEffectsManager();
