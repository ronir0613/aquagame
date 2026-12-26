/**
 * Shared tank geometry constants and deterministic sand heightfield.
 * Every prop, plant, rock, cave, food flake, and bottom-dwelling fish
 * queries groundHeightAt(x, z) so nothing ever floats or sinks unnaturally.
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

/**
 * Deterministic natural sand slope: slightly deeper at the back and corners
 * (classic nature aquascape composition) with soft organic ripples.
 */
export function groundHeightAt(x: number, z: number): number {
  const nx = x / TANK_HALF_W; // -1..1
  const nz = z / TANK_HALF_D; // -1..1

  // Gentle rise toward the back (-z) and subtle framing mounds near sides
  const backSlope = (-nz + 0.35) * 0.16;
  const sideMound = Math.pow(Math.abs(nx), 2.1) * 0.12;
  const duneA = Math.sin(x * 0.72 + z * 0.55) * 0.055;
  const duneB = Math.cos(x * 1.4 - z * 0.95) * 0.028;

  // Keep front center slightly flatter for open viewing space
  const centerValley = -Math.exp(-(nx * nx * 2.4 + (nz - 0.35) * (nz - 0.35) * 3.0)) * 0.08;

  return SUBSTRATE_BASE_Y + backSlope + sideMound + duneA + duneB + centerValley;
}

export function clampPlacementPosition(
  x: number,
  z: number,
  radius: number
): { x: number; z: number } {
  const maxX = Math.max(0.2, TANK_HALF_W - Math.max(PLACE_MARGIN_X, radius * 0.85));
  const maxZ = Math.max(0.2, TANK_HALF_D - Math.max(PLACE_MARGIN_Z, radius * 0.85));
  return {
    x: Math.max(-maxX, Math.min(maxX, x)),
    z: Math.max(-maxZ, Math.min(maxZ, z)),
  };
}

export function getZoneBoundsY(zone: 'top' | 'middle' | 'bottom' | 'all', x: number, z: number): {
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
