import type { OverheadLampStyle } from '../types/game';
import { getTankBounds, TANK_FLOOR_Y, TANK_TOP_Y, WATER_SURFACE_Y } from './terrain';

export interface WaterCurrentVector {
  vx: number;
  vy: number;
  vz: number;
}

export interface WaterCurrentOptions {
  hasBioFilter?: boolean;
  hasAerator?: boolean;
  tankWidth?: number;
  tankDepth?: number;
  out?: WaterCurrentVector;
}

/**
 * Computes a smooth, physically grounded 3D water velocity field inside the aquarium:
 * 1. Lily-pipe laminar outflow jet from the upper-right sweeping left across the surface
 *    and curving downward along the left glass (forming a gentle clockwise aquascape gyre).
 * 2. Air-stone rising bubble plume updraft at the back-right corner driving radial surface spread.
 * 3. Subtle thermal convection circulation keeping stagnant dead-zones gentle.
 */
export function sampleWaterCurrent(
  x: number,
  y: number,
  z: number,
  opts: WaterCurrentOptions = {}
): WaterCurrentVector {
  const bounds = getTankBounds();
  const halfW = opts.tankWidth ? opts.tankWidth / 2 : bounds.halfW;
  const halfD = opts.tankDepth ? opts.tankDepth / 2 : bounds.halfD;
  const out = opts.out ?? { vx: 0, vy: 0, vz: 0 };

  const filterStrength = opts.hasBioFilter ? 1.45 : 1.0;
  const aeratorStrength = opts.hasAerator ? 1.4 : 1.0;

  // Normalized coordinates inside water column
  const nx = Math.max(-1, Math.min(1, x / Math.max(0.5, halfW)));
  const ny = Math.max(
    -1,
    Math.min(1, ((y - TANK_FLOOR_Y) / Math.max(0.5, WATER_SURFACE_Y - TANK_FLOOR_Y)) * 2 - 1)
  );
  const nz = Math.max(-1, Math.min(1, z / Math.max(0.5, halfD)));

  // 1. Clockwise vertical gyre driven by lily-pipe outflow at upper-right
  const gyreSpeed = 0.095 * filterStrength;
  let vx = -ny * gyreSpeed * (1 - 0.25 * nz * nz);
  let vy = nx * gyreSpeed * 0.42 * (1 - 0.2 * nz * nz);
  let vz = -nx * nz * 0.025 * filterStrength;

  // Focused laminar outflow jet straight out of the lily-pipe mouth (upper-right rear)
  const pipeX = halfW - 0.56;
  const pipeY = TANK_TOP_Y - 0.4;
  const pipeZ = -halfD + 1.29;
  const dxPipe = x - pipeX;
  const dyPipe = y - pipeY;
  const dzPipe = z - pipeZ;
  if (dxPipe < 0.2 && dxPipe > -halfW * 1.4) {
    const radialSq = dyPipe * dyPipe * 2.4 + dzPipe * dzPipe * 1.8;
    const alongDecay = Math.exp(-Math.max(0, -dxPipe) * 0.52);
    const jet = Math.exp(-radialSq * 1.9) * alongDecay * 0.34 * filterStrength;
    vx -= jet;
    vy -= jet * 0.08 * Math.sign(dyPipe || 1);
    vz += jet * 0.14 * Math.max(0, 1 - Math.abs(dzPipe));
  }

  // 2. Air-stone bubble plume updraft (back-right corner)
  const stoneX = halfW - 1.35;
  const stoneZ = -halfD + 0.95;
  const dxStone = x - stoneX;
  const dzStone = z - stoneZ;
  const rStoneSq = dxStone * dxStone + dzStone * dzStone;
  if (rStoneSq < 1.85) {
    const plume = Math.exp(-rStoneSq * 2.35) * 0.24 * aeratorStrength;
    vy += plume;
    // Slight inward entrainment near bottom, radial outward spread near surface
    const rDist = Math.sqrt(rStoneSq) + 0.001;
    const radialFactor = ny > 0.25 ? (ny - 0.25) * 0.85 : (ny - 0.25) * 0.22;
    vx += (dxStone / rDist) * plume * radialFactor;
    vz += (dzStone / rDist) * plume * radialFactor;
  }

  // 3. Soft boundary falloff so walls aren't pushed against artificially
  const wallDamp = Math.max(0.2, 1 - Math.pow(Math.abs(nx), 4) * 0.65);
  out.vx = vx * wallDamp;
  out.vy = vy * Math.max(0.2, 1 - Math.pow(Math.abs(ny), 4) * 0.7);
  out.vz = vz * Math.max(0.2, 1 - Math.pow(Math.abs(nz), 4) * 0.65);
  return out;
}

/**
 * Emerson's equation approximation for the fraction of toxic unionized free ammonia (NH3)
 * vs benign ammonium (NH4+). Higher pH and warmer water shift equilibrium steeply toward NH3.
 * Returns a normalized toxicity multiplier (~1.0 at pH 7.0, 24°C).
 */
export function getUnionizedAmmoniaFraction(ph: number, tempC: number): number {
  const safePh = Math.max(5.5, Math.min(9.0, ph));
  const safeTemp = Math.max(10, Math.min(35, tempC));
  const tempK = safeTemp + 273.15;
  const pKa = 0.09018 + 2729.92 / tempK;
  return 1 / (1 + Math.pow(10, pKa - safePh));
}

export function getAmmoniaToxicityMultiplier(ph: number, tempC: number): number {
  const baseline = getUnionizedAmmoniaFraction(7.0, 24.0);
  const actual = getUnionizedAmmoniaFraction(ph, tempC);
  return Math.max(0.45, Math.min(3.5, actual / baseline));
}

/**
 * Henry's Law dissolved oxygen saturation approximation (mg/L).
 * Warmer water holds less dissolved oxygen than cool water.
 */
export function getOxygenSaturationMgL(tempC: number): number {
  const t = Math.max(12, Math.min(35, tempC));
  return 14.62 - 0.3898 * t + 0.006969 * t * t - 0.00005897 * t * t * t;
}

/**
 * Normalized saturation ceiling in percent (24°C => ~100%, 30°C => ~90%, 18°C => ~112% capped to 100%).
 */
export function getOxygenSaturationPct(tempC: number): number {
  const base24 = getOxygenSaturationMgL(24);
  const current = getOxygenSaturationMgL(tempC);
  return Math.max(76, Math.min(100, (current / base24) * 100));
}

/**
 * Van 't Hoff Q10 biological metabolism scaling relative to 24°C.
 * Drives fish swim cadence, respiration oxygen draw, waste output, and hunger rate.
 */
export function getThermalMetabolismFactor(tempC: number): number {
  const t = Math.max(15, Math.min(32, tempC));
  return Math.max(0.62, Math.min(1.55, Math.pow(2, (t - 24) / 10)));
}

/**
 * Photosynthetically Active Radiation (PAR) effectiveness by overhead lamp spectrum.
 * Drives live plant photosynthesis (O2 output, CO2 & NO3 uptake) and subtle algae pressure.
 */
export function getLampPhotosynthesisMultiplier(
  lampStyle: OverheadLampStyle | undefined,
  hasStudioLamp: boolean
): number {
  const upgradeBoost = hasStudioLamp ? 1.25 : 1.0;
  switch (lampStyle) {
    case 'planted_spectrum':
      return 1.38 * upgradeBoost;
    case 'warm_pendant':
      return 0.88 * upgradeBoost;
    case 'lunar_blue':
      return 0.24 * upgradeBoost;
    case 'daylight_bar':
    default:
      return 1.05 * upgradeBoost;
  }
}

/**
 * Returns realistic god-ray / refracted sun slant angle (radians) based on 24h clock.
 * Rays angle from left in morning, vertical at midday, and angle right in late afternoon.
 */
export function getSolarRaySlant(timeOfDay: number): number {
  const h = ((timeOfDay % 24) + 24) % 24;
  if (h < 6 || h > 20) return 0.04;
  const noonOffset = (h - 13) / 7; // -1 morning .. 0 noon .. +1 evening
  return Math.max(-0.34, Math.min(0.34, noonOffset * 0.28));
}
