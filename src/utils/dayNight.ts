import * as THREE from 'three';

export interface DayNightKeyframe {
  hour: number;
  bgColor: string;
  keyColor: string;
  keyIntensity: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  fillColor: string;
  fillIntensity: number;
  lampColor: string;
  lampIntensity: number;
  backTop: string;
  backMid: string;
  backBot: string;
  causticColor: string;
  causticBoost: number;
  envIntensity: number;
  exposure: number;
  floorColor: string;
  nightFactor: number; // 0 = bright day, 1 = deep night
}

const KEYFRAMES: DayNightKeyframe[] = [
  {
    hour: 0,
    bgColor: '#1a252d',
    keyColor: '#82b2d9',
    keyIntensity: 0.78,
    hemiSky: '#3b5973',
    hemiGround: '#162127',
    hemiIntensity: 0.58,
    fillColor: '#314c63',
    fillIntensity: 0.45,
    lampColor: '#8ecbf0',
    lampIntensity: 1.9,
    backTop: '#264459',
    backMid: '#183342',
    backBot: '#0c1b23',
    causticColor: '#72c9ed',
    causticBoost: 1.1,
    envIntensity: 0.36,
    exposure: 0.98,
    floorColor: '#182128',
    nightFactor: 1.0,
  },
  {
    hour: 5.0,
    bgColor: '#25313d',
    keyColor: '#9db8d4',
    keyIntensity: 0.92,
    hemiSky: '#58697f',
    hemiGround: '#242c33',
    hemiIntensity: 0.65,
    fillColor: '#4c657d',
    fillIntensity: 0.5,
    lampColor: '#b5d6eb',
    lampIntensity: 1.65,
    backTop: '#3e5c70',
    backMid: '#284552',
    backBot: '#162830',
    causticColor: '#9ccbe0',
    causticBoost: 0.95,
    envIntensity: 0.46,
    exposure: 1.0,
    floorColor: '#222b33',
    nightFactor: 0.85,
  },
  {
    hour: 6.75,
    bgColor: '#dfd4d0',
    keyColor: '#ffd4b5',
    keyIntensity: 1.65,
    hemiSky: '#f2dbe0',
    hemiGround: '#a88c82',
    hemiIntensity: 0.96,
    fillColor: '#c7d8e8',
    fillIntensity: 0.7,
    lampColor: '#ffe8d2',
    lampIntensity: 1.3,
    backTop: '#d7dbe0',
    backMid: '#7ea2a8',
    backBot: '#3a5460',
    causticColor: '#f7dfd2',
    causticBoost: 0.95,
    envIntensity: 0.66,
    exposure: 1.04,
    floorColor: '#d4ccc4',
    nightFactor: 0.18,
  },
  {
    hour: 11.5,
    bgColor: '#e5e1d7',
    keyColor: '#fff6e3',
    keyIntensity: 2.1,
    hemiSky: '#dff0ee',
    hemiGround: '#b59d7e',
    hemiIntensity: 1.12,
    fillColor: '#cde4ec',
    fillIntensity: 0.68,
    lampColor: '#fff8e3',
    lampIntensity: 1.55,
    backTop: '#c8e8e6',
    backMid: '#6baaa8',
    backBot: '#2f5e5e',
    causticColor: '#c8f2f0',
    causticBoost: 1.05,
    envIntensity: 0.72,
    exposure: 1.08,
    floorColor: '#dad4c8',
    nightFactor: 0.0,
  },
  {
    hour: 15.5,
    bgColor: '#e4dfd2',
    keyColor: '#fff0d0',
    keyIntensity: 2.18,
    hemiSky: '#e8eee6',
    hemiGround: '#b09676',
    hemiIntensity: 1.05,
    fillColor: '#d2e2e6',
    fillIntensity: 0.62,
    lampColor: '#fff2cf',
    lampIntensity: 1.5,
    backTop: '#cde3dc',
    backMid: '#72a8a1',
    backBot: '#315957',
    causticColor: '#e0f2df',
    causticBoost: 1.1,
    envIntensity: 0.7,
    exposure: 1.07,
    floorColor: '#d9d1c2',
    nightFactor: 0.0,
  },
  {
    hour: 18.2,
    bgColor: '#dfd1bc',
    keyColor: '#ffc97d',
    keyIntensity: 2.28,
    hemiSky: '#f7e0bc',
    hemiGround: '#997754',
    hemiIntensity: 0.92,
    fillColor: '#c7d0d9',
    fillIntensity: 0.56,
    lampColor: '#ffdca0',
    lampIntensity: 1.45,
    backTop: '#d9d5be',
    backMid: '#77988f',
    backBot: '#2f4c4a',
    causticColor: '#ffe4b0',
    causticBoost: 1.25,
    envIntensity: 0.64,
    exposure: 1.06,
    floorColor: '#d4c8b6',
    nightFactor: 0.25,
  },
  {
    hour: 20.0,
    bgColor: '#363b47',
    keyColor: '#c7a49a',
    keyIntensity: 1.1,
    hemiSky: '#5e627a',
    hemiGround: '#292930',
    hemiIntensity: 0.65,
    fillColor: '#4a5a75',
    fillIntensity: 0.48,
    lampColor: '#b7d4ec',
    lampIntensity: 1.85,
    backTop: '#3e5269',
    backMid: '#243c4d',
    backBot: '#12212c',
    causticColor: '#98c7e0',
    causticBoost: 1.1,
    envIntensity: 0.45,
    exposure: 1.0,
    floorColor: '#2c313b',
    nightFactor: 0.78,
  },
  {
    hour: 22.5,
    bgColor: '#1d2831',
    keyColor: '#87b7de',
    keyIntensity: 0.85,
    hemiSky: '#42617c',
    hemiGround: '#18242b',
    hemiIntensity: 0.62,
    fillColor: '#365269',
    fillIntensity: 0.46,
    lampColor: '#92cef0',
    lampIntensity: 1.95,
    backTop: '#2b4c63',
    backMid: '#1a3847',
    backBot: '#0e1e26',
    causticColor: '#7fd0f2',
    causticBoost: 1.15,
    envIntensity: 0.38,
    exposure: 1.0,
    floorColor: '#1b242c',
    nightFactor: 0.96,
  },
];

export interface SampledDayNight {
  bgColor: THREE.Color;
  keyColor: THREE.Color;
  keyIntensity: number;
  keyPos: [number, number, number];
  hemiSky: THREE.Color;
  hemiGround: THREE.Color;
  hemiIntensity: number;
  fillColor: THREE.Color;
  fillIntensity: number;
  lampColor: THREE.Color;
  lampIntensity: number;
  backTop: THREE.Color;
  backMid: THREE.Color;
  backBot: THREE.Color;
  causticColor: THREE.Color;
  causticBoost: number;
  envIntensity: number;
  exposure: number;
  floorColor: THREE.Color;
  nightFactor: number;
  phaseLabel: 'Night' | 'Dawn' | 'Day' | 'Golden' | 'Dusk';
}

const _cA = new THREE.Color();
const _cB = new THREE.Color();

function lerpColorInto(out: THREE.Color, a: string, b: string, t: number): void {
  _cA.set(a);
  _cB.set(b);
  out.copy(_cA).lerp(_cB, t);
}

export function createSampledDayNight(): SampledDayNight {
  return {
    bgColor: new THREE.Color('#e5e1d7'),
    keyColor: new THREE.Color('#fff6e3'),
    keyIntensity: 2.0,
    keyPos: [2.6, 8.2, 4.5],
    hemiSky: new THREE.Color('#dff0ee'),
    hemiGround: new THREE.Color('#b59d7e'),
    hemiIntensity: 1.1,
    fillColor: new THREE.Color('#cde4ec'),
    fillIntensity: 0.65,
    lampColor: new THREE.Color('#fff6de'),
    lampIntensity: 1.55,
    backTop: new THREE.Color('#c8e8e6'),
    backMid: new THREE.Color('#6baaa8'),
    backBot: new THREE.Color('#2f5e5e'),
    causticColor: new THREE.Color('#c8f2f0'),
    causticBoost: 1.0,
    envIntensity: 0.72,
    exposure: 1.08,
    floorColor: new THREE.Color('#dad4c8'),
    nightFactor: 0,
    phaseLabel: 'Day',
  };
}

/**
 * Samples the continuous 24-hour cycle into a reusable target object (zero GC per frame).
 */
export function sampleDayNightInto(hourInput: number, out: SampledDayNight): SampledDayNight {
  const hour = ((hourInput % 24) + 24) % 24;

  let k0 = KEYFRAMES[KEYFRAMES.length - 1];
  let k1 = KEYFRAMES[0];
  let span = 24 - k0.hour + k1.hour;
  let local = hour >= k0.hour ? hour - k0.hour : 24 - k0.hour + hour;

  for (let i = 0; i < KEYFRAMES.length - 1; i++) {
    if (hour >= KEYFRAMES[i].hour && hour < KEYFRAMES[i + 1].hour) {
      k0 = KEYFRAMES[i];
      k1 = KEYFRAMES[i + 1];
      span = k1.hour - k0.hour;
      local = hour - k0.hour;
      break;
    }
  }

  const rawT = span > 0 ? local / span : 0;
  const t = rawT * rawT * (3 - 2 * rawT); // smoothstep

  lerpColorInto(out.bgColor, k0.bgColor, k1.bgColor, t);
  lerpColorInto(out.keyColor, k0.keyColor, k1.keyColor, t);
  lerpColorInto(out.hemiSky, k0.hemiSky, k1.hemiSky, t);
  lerpColorInto(out.hemiGround, k0.hemiGround, k1.hemiGround, t);
  lerpColorInto(out.fillColor, k0.fillColor, k1.fillColor, t);
  lerpColorInto(out.lampColor, k0.lampColor, k1.lampColor, t);
  lerpColorInto(out.backTop, k0.backTop, k1.backTop, t);
  lerpColorInto(out.backMid, k0.backMid, k1.backMid, t);
  lerpColorInto(out.backBot, k0.backBot, k1.backBot, t);
  lerpColorInto(out.causticColor, k0.causticColor, k1.causticColor, t);
  lerpColorInto(out.floorColor, k0.floorColor, k1.floorColor, t);

  out.keyIntensity = THREE.MathUtils.lerp(k0.keyIntensity, k1.keyIntensity, t);
  out.hemiIntensity = THREE.MathUtils.lerp(k0.hemiIntensity, k1.hemiIntensity, t);
  out.fillIntensity = THREE.MathUtils.lerp(k0.fillIntensity, k1.fillIntensity, t);
  out.lampIntensity = THREE.MathUtils.lerp(k0.lampIntensity, k1.lampIntensity, t);
  out.causticBoost = THREE.MathUtils.lerp(k0.causticBoost, k1.causticBoost, t);
  out.envIntensity = THREE.MathUtils.lerp(k0.envIntensity, k1.envIntensity, t);
  out.exposure = THREE.MathUtils.lerp(k0.exposure, k1.exposure, t);
  out.nightFactor = THREE.MathUtils.lerp(k0.nightFactor, k1.nightFactor, t);

  // Sun arcs from left (-7) to right (+7) during daytime; moon arcs smoothly overhead at night
  if (hour >= 5.5 && hour <= 19.5) {
    const dayT = (hour - 5.5) / 14;
    const angle = dayT * Math.PI;
    out.keyPos[0] = -Math.cos(angle) * 6.8;
    out.keyPos[1] = 4.6 + Math.sin(angle) * 4.2;
    out.keyPos[2] = 4.2;
  } else {
    const nightHour = hour > 19.5 ? hour - 19.5 : hour + 4.5;
    const nightT = nightHour / 10;
    const angle = nightT * Math.PI;
    out.keyPos[0] = Math.cos(angle) * 4.4;
    out.keyPos[1] = 5.4 + Math.sin(angle) * 2.8;
    out.keyPos[2] = 3.8;
  }

  if (hour < 5.5 || hour >= 20.5) out.phaseLabel = 'Night';
  else if (hour < 8.5) out.phaseLabel = 'Dawn';
  else if (hour < 16.5) out.phaseLabel = 'Day';
  else if (hour < 19.0) out.phaseLabel = 'Golden';
  else out.phaseLabel = 'Dusk';

  return out;
}

export function formatTimeOfDay(hourInput: number): string {
  const hour = ((hourInput % 24) + 24) % 24;
  const h = Math.floor(hour);
  const m = Math.floor((hour - h) * 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function getPhaseLabel(hourInput: number): 'Night' | 'Dawn' | 'Day' | 'Golden' | 'Dusk' {
  const hour = ((hourInput % 24) + 24) % 24;
  if (hour < 5.5 || hour >= 20.5) return 'Night';
  if (hour < 8.5) return 'Dawn';
  if (hour < 16.5) return 'Day';
  if (hour < 19.0) return 'Golden';
  return 'Dusk';
}
