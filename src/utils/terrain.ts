import type { TerrainBrushMode, TerrainPresetId } from '../types/game';

/**
 * Shared tank geometry constants, live resizable tank bounds, deterministic
 * preset sand heightfield, and a player-sculptable bilinear offset grid.
 * Every prop, plant, rock, cave, pebble, snail, food flake, and bottom-dwelling
 * fish queries groundHeightAt(x, z) so nothing ever floats or sinks unnaturally.
 */

export const TANK_WIDTH = 8.4;
export const TANK_HEIGHT = 4.2;
export const TANK_DEPTH = 3.8;

export const TANK_HALF_W = TANK_WIDTH / 2;
export const TANK_HALF_H = TANK_HEIGHT / 2;
export const TANK_HALF_D = TANK_DEPTH / 2;

export const TANK_FLOOR_Y = -TANK_HALF_H; // -2.1
export const TANK_TOP_Y = TANK_HALF_H; // +2.1
export const WATER_SURFACE_Y = 1.78;
export const SUBSTRATE_BASE_Y = -1.52;

/** Playable inner margins for fish swimming and decoration placement */
export const SWIM_MARGIN_X = 0.42;
export const SWIM_MARGIN_Z = 0.36;
export const PLACE_MARGIN_X = 0.55;
export const PLACE_MARGIN_Z = 0.5;

/** Resolution of the player-sculptable sand offset grid (375 compact floats). */
export const TERRAIN_GRID_X = 25;
export const TERRAIN_GRID_Z = 15;
const GRID_LEN = TERRAIN_GRID_X * TERRAIN_GRID_Z;
export const MIN_SAND_Y = TANK_FLOOR_Y + 0.18; // -1.92: always keeps a thin sand bed on the tank floor
export const MAX_SAND_Y = -0.82; // keeps rich swimming water space above sculpted hills

let liveWidth = TANK_WIDTH;
let liveDepth = TANK_DEPTH;
let liveTerrainPreset: TerrainPresetId = 'gentle_slope';
let liveTerrainOffsets = new Float32Array(GRID_LEN);
let hasCustomOffsets = false;
let liveTerrainTick = 0;

export function getLiveTerrainTick(): number {
  return liveTerrainTick;
}

export function setTerrainOffsets(offsets: number[] | Float32Array | null | undefined): void {
  liveTerrainOffsets = new Float32Array(GRID_LEN);
  hasCustomOffsets = false;
  if (offsets && offsets.length === GRID_LEN) {
    for (let i = 0; i < GRID_LEN; i++) {
      const v = Number(offsets[i]);
      if (Number.isFinite(v) && Math.abs(v) > 0.0005) {
        liveTerrainOffsets[i] = Math.max(-0.85, Math.min(0.95, v));
        hasCustomOffsets = true;
      }
    }
  }
  liveTerrainTick++;
}

export function getTerrainOffsets(): number[] {
  if (!hasCustomOffsets) return [];
  const out = new Array<number>(GRID_LEN);
  for (let i = 0; i < GRID_LEN; i++) {
    out[i] = Math.round(liveTerrainOffsets[i] * 1000) / 1000;
  }
  return out;
}

export function resetTerrainOffsets(): void {
  liveTerrainOffsets.fill(0);
  hasCustomOffsets = false;
  liveTerrainTick++;
}

export function hasCustomTerrainSculpt(): boolean {
  return hasCustomOffsets;
}

function sampleOffsetGrid(x: number, z: number): number {
  if (!hasCustomOffsets) return 0;
  const halfW = liveWidth / 2;
  const halfD = liveDepth / 2;
  const u = Math.max(0, Math.min(1, (x + halfW) / liveWidth)) * (TERRAIN_GRID_X - 1);
  const v = Math.max(0, Math.min(1, (z + halfD) / liveDepth)) * (TERRAIN_GRID_Z - 1);

  const ix = Math.min(TERRAIN_GRID_X - 2, Math.floor(u));
  const iz = Math.min(TERRAIN_GRID_Z - 2, Math.floor(v));
  const fx = u - ix;
  const fz = v - iz;

  const row0 = iz * TERRAIN_GRID_X;
  const row1 = (iz + 1) * TERRAIN_GRID_X;
  const h00 = liveTerrainOffsets[row0 + ix];
  const h10 = liveTerrainOffsets[row0 + ix + 1];
  const h01 = liveTerrainOffsets[row1 + ix];
  const h11 = liveTerrainOffsets[row1 + ix + 1];

  const a = h00 + (h10 - h00) * fx;
  const b = h01 + (h11 - h01) * fx;
  return a + (b - a) * fz;
}

/**
 * Pure preset elevation without player sculpt offsets.
 */
function presetHeightAt(x: number, z: number, preset: TerrainPresetId): number {
  const halfW = liveWidth / 2;
  const halfD = liveDepth / 2;
  const nx = Math.max(-1.2, Math.min(1.2, x / halfW));
  const nz = Math.max(-1.2, Math.min(1.2, z / halfD));
  const ripple = Math.sin(x * 0.78 + z * 0.52) * 0.045 + Math.cos(x * 1.45 - z * 0.92) * 0.022;

  switch (preset) {
    case 'flat_minimal':
      return SUBSTRATE_BASE_Y - 0.06 + ripple * 0.35;

    case 'valley_path': {
      const meander = Math.sin(nz * 2.4) * 0.16;
      const distFromPath = Math.abs(nx - meander);
      const hills = Math.pow(Math.min(1.1, distFromPath * 1.15), 1.65) * 0.62;
      const rearLift = Math.max(0, -nz) * 0.14;
      return SUBSTRATE_BASE_Y - 0.14 + hills + rearLift + ripple * 0.7;
    }

    case 'twin_peaks': {
      const leftPeak = Math.exp(-((nx + 0.58) ** 2 * 3.8 + (nz + 0.32) ** 2 * 2.6)) * 0.62;
      const rightPeak = Math.exp(-((nx - 0.58) ** 2 * 3.8 + (nz + 0.25) ** 2 * 2.6)) * 0.56;
      return SUBSTRATE_BASE_Y - 0.12 + leftPeak + rightPeak + ripple * 0.65;
    }

    case 'island_mound': {
      const mound = Math.exp(-(nx * nx * 2.6 + (nz + 0.08) ** 2 * 2.9)) * 0.58;
      const rim = Math.max(0, -nz) * 0.08;
      return SUBSTRATE_BASE_Y - 0.18 + mound + rim + ripple * 0.55;
    }

    case 'terraced_canyon': {
      const raw = (-nz + 0.65) * 0.5;
      const step = Math.floor(raw * 3.5) / 3.5;
      const frac = (raw * 3.5) % 1;
      const smooth = frac < 0 ? 0 : Math.min(1, frac * 3.8) / 3.5;
      const canyon = Math.abs(nx) * 0.14;
      return SUBSTRATE_BASE_Y - 0.2 + (step + smooth * 0.3) * 0.72 + canyon + ripple * 0.35;
    }

    case 'gentle_slope':
    default: {
      const backSlope = (-nz + 0.35) * 0.16;
      const sideMound = Math.pow(Math.abs(nx), 2.1) * 0.12;
      const centerValley = -Math.exp(-(nx * nx * 2.4 + (nz - 0.35) ** 2 * 3.0)) * 0.08;
      return SUBSTRATE_BASE_Y + backSlope + sideMound + ripple + centerValley;
    }
  }
}

/**
 * Applies a soft free-roam sculpting brush stroke directly to the live offset grid.
 * Returns true if any grid cell changed.
 */
export function applyTerrainBrush(
  worldX: number,
  worldZ: number,
  mode: TerrainBrushMode,
  radius: number,
  strength: number,
  targetWorldY?: number
): boolean {
  const halfW = liveWidth / 2;
  const halfD = liveDepth / 2;
  const r2 = radius * radius;
  let changed = false;

  // Snapshot copy only needed for smooth brush
  const copy = mode === 'smooth' ? new Float32Array(liveTerrainOffsets) : null;

  for (let iz = 0; iz < TERRAIN_GRID_Z; iz++) {
    const gz = -halfD + (iz / (TERRAIN_GRID_Z - 1)) * liveDepth;
    const dz = gz - worldZ;
    if (dz * dz > r2) continue;

    for (let ix = 0; ix < TERRAIN_GRID_X; ix++) {
      const gx = -halfW + (ix / (TERRAIN_GRID_X - 1)) * liveWidth;
      const dx = gx - worldX;
      const d2 = dx * dx + dz * dz;
      if (d2 >= r2) continue;

      const t = 1 - Math.sqrt(d2) / radius;
      // Smooth bell falloff (gentle mounding, zero jagged edges)
      const falloff = t * t * (3 - 2 * t);
      const idx = iz * TERRAIN_GRID_X + ix;
      const baseH = presetHeightAt(gx, gz, liveTerrainPreset);
      const curOffset = liveTerrainOffsets[idx];
      let nextOffset = curOffset;

      if (mode === 'raise') {
        nextOffset = curOffset + strength * falloff;
      } else if (mode === 'lower') {
        nextOffset = curOffset - strength * falloff;
      } else if (mode === 'flatten' && targetWorldY !== undefined) {
        const desiredOffset = targetWorldY - baseH;
        nextOffset = curOffset + (desiredOffset - curOffset) * Math.min(1, falloff * 0.42);
      } else if (mode === 'smooth' && copy) {
        let sum = 0;
        let count = 0;
        for (let nz = -1; nz <= 1; nz++) {
          const jz = iz + nz;
          if (jz < 0 || jz >= TERRAIN_GRID_Z) continue;
          for (let nx = -1; nx <= 1; nx++) {
            const jx = ix + nx;
            if (jx < 0 || jx >= TERRAIN_GRID_X) continue;
            const sx = -halfW + (jx / (TERRAIN_GRID_X - 1)) * liveWidth;
            const sz = -halfD + (jz / (TERRAIN_GRID_Z - 1)) * liveDepth;
            sum += presetHeightAt(sx, sz, liveTerrainPreset) + copy[jz * TERRAIN_GRID_X + jx];
            count++;
          }
        }
        const avgWorldY = sum / count;
        const avgOffset = avgWorldY - baseH;
        nextOffset = curOffset + (avgOffset - curOffset) * Math.min(1, falloff * 0.36);
      }

      const clampedWorldY = Math.max(MIN_SAND_Y, Math.min(MAX_SAND_Y, baseH + nextOffset));
      nextOffset = clampedWorldY - baseH;

      if (Math.abs(nextOffset - curOffset) > 0.0004) {
        liveTerrainOffsets[idx] = nextOffset;
        hasCustomOffsets = true;
        changed = true;
      }
    }
  }

  if (changed) {
    liveTerrainTick++;
  }
  return changed;
}

export function setLiveTankDimensions(width: number, depth: number): void {
  liveWidth = Math.max(6, width);
  liveDepth = Math.max(3, depth);
}

export function getTankBounds(): { width: number; depth: number; halfW: number; halfD: number } {
  return {
    width: liveWidth,
    depth: liveDepth,
    halfW: liveWidth / 2,
    halfD: liveDepth / 2,
  };
}

export function setLiveTerrainPreset(preset: TerrainPresetId): void {
  liveTerrainPreset = preset;
}

export function getLiveTerrainPreset(): TerrainPresetId {
  return liveTerrainPreset;
}

/**
 * Final sand heightfield combining the active terrain preset and player-sculpted
 * free-roam offsets, clamped safely inside the aquarium glass.
 */
export function groundHeightAt(
  x: number,
  z: number,
  presetOverride?: TerrainPresetId
): number {
  const preset = presetOverride ?? liveTerrainPreset;
  const base = presetHeightAt(x, z, preset);
  const sculpted = presetOverride && presetOverride !== liveTerrainPreset ? 0 : sampleOffsetGrid(x, z);
  return Math.max(MIN_SAND_Y, Math.min(MAX_SAND_Y, base + sculpted));
}

export function clampPlacementPosition(
  x: number,
  z: number,
  radius: number
): { x: number; z: number } {
  const { halfW, halfD } = getTankBounds();
  const maxX = Math.max(0.2, halfW - Math.max(PLACE_MARGIN_X, radius * 0.85));
  const maxZ = Math.max(0.2, halfD - Math.max(PLACE_MARGIN_Z, radius * 0.85));
  return {
    x: Math.max(-maxX, Math.min(maxX, x)),
    z: Math.max(-maxZ, Math.min(maxZ, z)),
  };
}

export function getZoneBoundsY(
  zone: 'top' | 'middle' | 'bottom' | 'all',
  x: number,
  z: number
): {
  minY: number;
  maxY: number;
} {
  const floorY = groundHeightAt(x, z);
  switch (zone) {
    case 'top':
      return { minY: 0.45, maxY: WATER_SURFACE_Y - 0.34 };
    case 'middle':
      return { minY: -0.55, maxY: 0.95 };
    case 'bottom':
      return { minY: floorY + 0.22, maxY: floorY + 0.85 };
    case 'all':
    default:
      return { minY: floorY + 0.36, maxY: WATER_SURFACE_Y - 0.42 };
  }
}
