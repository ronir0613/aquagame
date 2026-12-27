import { DECORATION_MAP } from '../data/decorations';
import { FISH_SPECIES_MAP } from '../data/fish';
import type {
  AwaySummary,
  FishAilment,
  FishInstance,
  GrowthStage,
  LostFishRecord,
  OverheadLampStyle,
  PlacedDecoration,
  TankConditions,
  TankHealthAlert,
  UpgradeId,
} from '../types/game';
import {
  getAmmoniaToxicityMultiplier,
  getLampPhotosynthesisMultiplier,
  getOxygenSaturationPct,
  getThermalMetabolismFactor,
} from '../utils/waterPhysics';

export const WATER_CHANGE_COST = 12;
export const MEDICINE_PACK_COST = 45;
export const MEDICINE_PACK_SIZE = 3;

export function getGrowthStage(ageSeconds: number): GrowthStage {
  if (ageSeconds < 120) return 'Juvenile';
  if (ageSeconds < 360) return 'Young';
  if (ageSeconds < 900) return 'Adult';
  return 'Mature';
}

export function getGrowthScale(stage: GrowthStage): number {
  switch (stage) {
    case 'Juvenile':
      return 0.74;
    case 'Young':
      return 0.88;
    case 'Adult':
      return 1.0;
    case 'Mature':
      return 1.12;
  }
}

export function getUsedCapacity(fish: FishInstance[]): number {
  return fish.reduce((sum, f) => sum + FISH_SPECIES_MAP[f.speciesId].capacityCost, 0);
}

export function getDecorationHappinessBonus(decorations: PlacedDecoration[]): number {
  let bonus = 0;
  for (const d of decorations) {
    bonus += DECORATION_MAP[d.typeId]?.happinessBonus ?? 1;
  }
  return Math.min(28, bonus);
}

export function getAverageTankStats(fish: FishInstance[]): {
  avgHunger: number;
  avgHealth: number;
  avgHappiness: number;
} {
  if (fish.length === 0) {
    return { avgHunger: 0, avgHealth: 100, avgHappiness: 100 };
  }
  let hunger = 0;
  let health = 0;
  let happiness = 0;
  for (const f of fish) {
    hunger += f.hunger;
    health += f.health;
    happiness += f.happiness;
  }
  return {
    avgHunger: hunger / fish.length,
    avgHealth: health / fish.length,
    avgHappiness: happiness / fish.length,
  };
}

export function getAilmentInfo(ailment: FishAilment | undefined): {
  label: string;
  hint: string;
} | null {
  switch (ailment) {
    case 'ich':
      return {
        label: 'Ich (Chilled)',
        hint: 'Warm water to species range and dose medicine.',
      };
    case 'fin_rot':
      return {
        label: 'Fin Rot',
        hint: 'Change water to lower ammonia and treat with medicine.',
      };
    case 'stress':
      return {
        label: 'Low-O₂ Stress',
        hint: 'Boost oxygen, feed, and treat if health is low.',
      };
    default:
      return null;
  }
}

export function getTankHealthAlerts(
  conditions: TankConditions,
  fish: FishInstance[]
): TankHealthAlert[] {
  const alerts: TankHealthAlert[] = [];
  const sickCount = fish.filter((f) => f.ailment && f.ailment !== 'none').length;
  const criticalCount = fish.filter((f) => f.health < 45).length;
  const starvingCount = fish.filter((f) => f.hunger > 78).length;

  if (fish.length === 0) {
    alerts.push({ severity: 'critical', label: 'Tank empty' });
    return alerts;
  }
  if (criticalCount > 0) {
    alerts.push({
      severity: 'critical',
      label: `${criticalCount} critical`,
    });
  }
  if (sickCount > 0) {
    alerts.push({
      severity: 'critical',
      label: `${sickCount} sick`,
    });
  }
  const nitrite = conditions.nitrite ?? 0;
  const nitrate = conditions.nitrate ?? 8;
  const ph = conditions.ph ?? 7.0;

  if (conditions.ammonia >= 65) {
    alerts.push({ severity: 'critical', label: 'Toxic NH₃' });
  } else if (conditions.ammonia >= 42) {
    alerts.push({ severity: 'warn', label: 'NH₃ rising' });
  }
  if (nitrite >= 55) {
    alerts.push({ severity: 'critical', label: 'Toxic NO₂' });
  } else if (nitrite >= 28) {
    alerts.push({ severity: 'warn', label: 'NO₂ rising' });
  }
  if (nitrate >= 78) {
    alerts.push({ severity: 'warn', label: 'High NO₃' });
  }
  if (ph < 6.3 || ph > 8.1) {
    alerts.push({ severity: 'critical', label: ph < 6.3 ? 'Acidic pH' : 'Alkaline pH' });
  } else if (ph < 6.5 || ph > 7.8) {
    alerts.push({ severity: 'warn', label: 'pH drift' });
  }
  if (conditions.oxygen <= 35) {
    alerts.push({ severity: 'critical', label: 'Low O₂' });
  } else if (conditions.oxygen <= 52) {
    alerts.push({ severity: 'warn', label: 'O₂ dipping' });
  }
  if (conditions.cleanliness < 40) {
    alerts.push({ severity: 'critical', label: 'Dirty water' });
  } else if (conditions.cleanliness < 58) {
    alerts.push({ severity: 'warn', label: 'Needs clean' });
  }
  if (conditions.algae >= 55) {
    alerts.push({ severity: 'warn', label: 'Algae bloom' });
  }
  if (starvingCount > 0) {
    alerts.push({ severity: 'warn', label: `${starvingCount} hungry` });
  }
  return alerts;
}

export interface StepAquariumResult {
  conditions: TankConditions;
  fish: FishInstance[];
  lostFish: LostFishRecord[];
  newlySickFish: FishInstance[];
}

function getCauseOfLoss(fish: FishInstance, conditions: TankConditions): string {
  if (fish.ailment === 'ich') return 'Ich infection';
  if (fish.ailment === 'fin_rot') return 'Fin rot & ammonia';
  if (fish.ailment === 'stress') return 'Severe stress & low oxygen';
  if (conditions.ammonia >= 68) return 'Ammonia spike';
  if ((conditions.nitrite ?? 0) >= 62) return 'Nitrite poisoning';
  if (conditions.oxygen <= 28) return 'Oxygen depletion';
  if ((conditions.ph ?? 7.0) < 6.2 || (conditions.ph ?? 7.0) > 8.2) return 'pH shock';
  if (fish.hunger >= 90) return 'Starvation';
  if (conditions.cleanliness <= 28) return 'Poor water quality';
  return 'Water imbalance';
}

/**
 * Advances aquarium water chemistry, algae, oxygen, fish ailments, and real mortality.
 * Tuned so neglect genuinely leads to illness and loss if ignored, yet players always
 * receive clear readable warnings and time to rescue their tank.
 */
export function stepAquariumConditions(
  conditions: TankConditions,
  fish: FishInstance[],
  decorations: PlacedDecoration[],
  ownedUpgrades: UpgradeId[],
  dtSeconds: number,
  timeOfDay = 12,
  uneatenFoodDecay = 0,
  lampStyle: OverheadLampStyle = 'daylight_bar'
): StepAquariumResult {
  const dt = Math.min(dtSeconds, 20);
  const bioLoad = Math.max(0.5, getUsedCapacity(fish));

  const hasFilter = ownedUpgrades.includes('bio_filter');
  const hasAerator = ownedUpgrades.includes('quiet_aerator');
  const hasLamp = ownedUpgrades.includes('studio_lamp');

  const plantCount = decorations.filter(
    (d) => DECORATION_MAP[d.typeId]?.category === 'plants'
  ).length;
  const plantFilterFactor = Math.max(0.48, 1 - plantCount * 0.065);
  const upgradeFilterFactor = hasFilter ? 0.58 : 1.0;

  // Temperature smoothly tracks heater setpoint
  const tempDiff = conditions.targetTemperature - conditions.temperature;
  const temperature = conditions.temperature + tempDiff * Math.min(1, dt * 0.14);

  // Biological Van 't Hoff Q10 thermal metabolism (warmer water speeds respiration, waste, and hunger)
  const q10 = getThermalMetabolismFactor(temperature);

  // Hydrate optional chemistry fields cleanly
  const prevNitrite = conditions.nitrite ?? 0;
  const prevNitrate = conditions.nitrate ?? 8;
  const prevPh = conditions.ph ?? 7.0;
  const prevCo2 = conditions.co2 ?? 6;
  const prevCycle = conditions.cycleMaturity ?? 58;

  // 1. Water cleanliness drifts down with bio-load, metabolism & decaying food
  const dirtRate =
    (0.048 + bioLoad * 0.013) * q10 * plantFilterFactor * upgradeFilterFactor;
  const foodDirtPulse = uneatenFoodDecay * 0.45;
  const cleanliness = Math.max(5, conditions.cleanliness - dirtRate * dt - foodDirtPulse);

  // 2. Daylight photosynthesis driven by 24h solar clock & overhead lamp PAR spectrum
  const isDaylight = timeOfDay >= 7 && timeOfDay <= 19;
  const solarCurve = isDaylight ? Math.sin(((timeOfDay - 7) / 12) * Math.PI) : 0;
  const parMult = getLampPhotosynthesisMultiplier(lampStyle, hasLamp);
  const photoRate =
    plantCount > 0 ? plantCount * (0.25 + solarCurve * 0.75) * parMult : 0;

  // 3. Beneficial nitrifying bacteria colony (Nitrosomonas + Nitrobacter) maturity
  const phBacteriaFactor =
    prevPh >= 6.6 && prevPh <= 8.0 ? 1.0 : Math.max(0.35, 1 - Math.abs(prevPh - 7.3) * 0.45);
  const o2BacteriaFactor = Math.max(0.25, Math.min(1.0, conditions.oxygen / 65));
  const targetCycle = Math.min(
    100,
    (hasFilter ? 96 : 74) + Math.min(12, plantCount * 1.8)
  );
  const hasNitrogenFood = conditions.ammonia > 4 || prevNitrite > 4;
  const cycleGrow = hasNitrogenFood
    ? (0.045 + (hasFilter ? 0.04 : 0)) * phBacteriaFactor * o2BacteriaFactor
    : 0.008;
  const cycleMaturity = Math.max(
    12,
    Math.min(
      100,
      prevCycle + Math.sign(targetCycle - prevCycle) * Math.min(Math.abs(targetCycle - prevCycle), cycleGrow * dt)
    )
  );
  const cycleFactor = 0.25 + (cycleMaturity / 100) * 0.95;

  // 4. Full Nitrogen Cycle: Waste + Food Decay -> NH3 -> NO2 -> NO3 -> Plant uptake
  const wasteLoad =
    (0.024 + bioLoad * 0.0082) *
    q10 *
    (1 + Math.max(0, 75 - cleanliness) / 70) *
    plantFilterFactor *
    upgradeFilterFactor;
  const foodAmmoniaPulse = uneatenFoodDecay * 1.85;

  // Nitrosomonas oxidize NH3 -> NO2
  const nh3OxidationCap =
    ((hasFilter ? 0.042 : 0.015) + plantCount * 0.004) *
    cycleFactor *
    phBacteriaFactor *
    o2BacteriaFactor;
  const nh3Oxidized = Math.min(
    conditions.ammonia + wasteLoad * dt + foodAmmoniaPulse,
    nh3OxidationCap * dt * (0.4 + conditions.ammonia / 32)
  );
  const plantNh3Uptake = Math.min(
    conditions.ammonia,
    photoRate * 0.0028 * dt
  );
  const ammonia = Math.max(
    0,
    Math.min(100, conditions.ammonia + wasteLoad * dt + foodAmmoniaPulse - nh3Oxidized - plantNh3Uptake)
  );

  // Nitrobacter oxidize NO2 -> NO3
  const no2OxidationCap =
    ((hasFilter ? 0.038 : 0.014) + plantCount * 0.003) *
    cycleFactor *
    phBacteriaFactor *
    o2BacteriaFactor;
  const no2Oxidized = Math.min(
    prevNitrite + nh3Oxidized * 0.78,
    no2OxidationCap * dt * (0.35 + prevNitrite / 26)
  );
  const nitrite = Math.max(
    0,
    Math.min(100, prevNitrite + nh3Oxidized * 0.78 - no2Oxidized)
  );

  // Live plants absorb nitrate (NO3) during daylight photosynthesis
  const plantNo3Uptake = photoRate * 0.0052 * dt;
  const algaeNo3Uptake = conditions.algae > 15 ? 0.002 * dt : 0;
  const nitrate = Math.max(
    0,
    Math.min(100, prevNitrate + no2Oxidized * 0.65 - plantNo3Uptake - algaeNo3Uptake)
  );

  // 5. Dissolved CO2 equilibrium (fish respiration + night plant respiration vs daylight photosynthesis + off-gassing)
  const fishCo2Rate = (0.018 + bioLoad * 0.0055) * q10;
  const plantNightResp = !isDaylight && plantCount > 0 ? plantCount * 0.004 : 0;
  const plantCo2Uptake = photoRate * 0.012;
  const surfaceOffGas = (prevCo2 - 3.5) * (hasAerator ? 0.038 : 0.014);
  const co2 = Math.max(
    1.5,
    Math.min(
      40,
      prevCo2 + (fishCo2Rate + plantNightResp - plantCo2Uptake - surfaceOffGas) * dt
    )
  );

  // 6. pH equilibrium (carbonic acid from CO2 + gentle organic acidification vs carbonate buffer)
  const co2PhShift = -(co2 - 6) * 0.016;
  const wastePhShift = -(nitrate * 0.0038 + Math.max(0, 75 - cleanliness) * 0.0032);
  const targetPh = Math.max(6.0, Math.min(8.5, 7.12 + co2PhShift + wastePhShift));
  const ph = Math.max(
    6.0,
    Math.min(8.5, prevPh + (targetPh - prevPh) * Math.min(1, dt * 0.03))
  );

  // 7. Dissolved Oxygen (Henry's Law saturation ceiling vs temperature, Q10 respiration & photosynthesis)
  const saturationO2 = getOxygenSaturationPct(temperature);
  const crowdO2Penalty = Math.max(0, bioLoad - 5) * 1.45 * q10;
  const dirtyO2Penalty = Math.max(0, 82 - cleanliness) * 0.38;
  const ammoniaO2Penalty = Math.max(0, ammonia - 30) * 0.24;
  const photoO2Boost = isDaylight ? Math.min(15, photoRate * 2.2) : -plantCount * 0.45;
  const aeratorBoost = hasAerator ? 20 : 0;
  const targetOxygen = Math.max(
    14,
    Math.min(
      saturationO2 + (hasAerator ? 4 : 0),
      saturationO2 + aeratorBoost * 0.35 + photoO2Boost - crowdO2Penalty - dirtyO2Penalty - ammoniaO2Penalty
    )
  );
  const oxygenRate = targetOxygen < conditions.oxygen ? 0.034 : 0.052;
  const oxygen = Math.max(
    10,
    Math.min(
      100,
      conditions.oxygen + (targetOxygen - conditions.oxygen) * Math.min(1, dt * oxygenRate)
    )
  );

  // 8. Algae growth responds to light spectrum, nitrate/ammonia nutrients, and live plant competition
  const lightFactor = isDaylight ? parMult : 0.18;
  const plantCompetition = Math.max(0.55, 1 - plantCount * 0.055);
  const nutrientFactor =
    0.45 + (100 - cleanliness) / 85 + ammonia / 90 + nitrate / 140;
  const algaeRate = 0.03 * lightFactor * nutrientFactor * plantCompetition;
  const snailGrazing = 0.011;
  const algae = Math.max(0, Math.min(100, conditions.algae + (algaeRate - snailGrazing) * dt));

  // Emerson's equation: effective free toxic NH3 scales steeply with higher pH & warmer water
  const nh3ToxicityMult = getAmmoniaToxicityMultiplier(ph, temperature);
  const effectiveAmmonia = ammonia * nh3ToxicityMult;

  const decorBonus = getDecorationHappinessBonus(decorations) + (hasLamp ? 10 : 0);

  const nextFish: FishInstance[] = [];
  const lostFish: LostFishRecord[] = [];
  const newlySickFish: FishInstance[] = [];

  for (const f of fish) {
    const species = FISH_SPECIES_MAP[f.speciesId];
    const ageSeconds = f.ageSeconds + dt;
    const growthStage = getGrowthStage(ageSeconds);

    // Hunger climbs proportionally to Van 't Hoff Q10 metabolism
    const hunger = Math.min(100, f.hunger + 0.028 * q10 * dt);

    const tempOk =
      temperature >= species.idealTempMin - 0.6 && temperature <= species.idealTempMax + 0.6;
    const tempSevere =
      temperature < species.idealTempMin - 1.5 || temperature > species.idealTempMax + 1.8;
    const phBad = ph < 6.3 || ph > 8.1;
    const phMild = ph < 6.55 || ph > 7.8;

    let ailment: FishAilment = f.ailment ?? 'none';
    let ailmentSeverity = f.ailmentSeverity ?? 0;

    // Accumulate illness risk if conditions stay poor; recover naturally only when spotless & well fed
    if (ailment === 'none') {
      const ichRisk = tempSevere ? 1.45 : !tempOk ? 0.45 : 0;
      const finRotRisk =
        effectiveAmmonia > 62 || nitrite > 56
          ? 1.55
          : effectiveAmmonia > 44 || nitrite > 30 || cleanliness < 38
          ? 0.55
          : 0;
      const stressRisk =
        oxygen < 36 || hunger > 86 || phBad
          ? 1.35
          : oxygen < 50 || hunger > 76 || phMild || nitrate > 75
          ? 0.45
          : 0;
      const maxRisk = Math.max(ichRisk, finRotRisk, stressRisk);

      if (maxRisk > 0) {
        ailmentSeverity = Math.min(100, ailmentSeverity + maxRisk * dt);
        if (ailmentSeverity >= 100) {
          if (finRotRisk === maxRisk) ailment = 'fin_rot';
          else if (ichRisk === maxRisk) ailment = 'ich';
          else ailment = 'stress';
          ailmentSeverity = 35;
          newlySickFish.push({
            ...f,
            ailment,
            ailmentSeverity,
          });
        }
      } else {
        ailmentSeverity = Math.max(0, ailmentSeverity - 0.6 * dt);
      }
    } else {
      const conditionsGreat =
        cleanliness >= 80 &&
        ammonia < 25 &&
        nitrite < 15 &&
        oxygen >= 70 &&
        tempOk &&
        !phMild &&
        hunger < 55;
      ailmentSeverity = Math.max(
        10,
        Math.min(100, ailmentSeverity + (conditionsGreat ? -0.15 : 0.25) * dt)
      );
    }

    const cleanScore = cleanliness * 0.28;
    const chemScore =
      (100 - Math.min(100, effectiveAmmonia)) * 0.14 +
      (100 - nitrite) * 0.06 +
      oxygen * 0.12;
    const fedScore = (100 - hunger) * 0.24;
    const tempScore = tempOk ? 14 : tempSevere ? 2 : 7;
    const phScore = phBad ? -6 : phMild ? 1 : 4;
    const ailmentPenalty = ailment !== 'none' ? 24 : 0;
    const targetHappiness = Math.max(
      8,
      Math.min(
        100,
        cleanScore + chemScore + fedScore + tempScore + phScore + decorBonus * 0.25 - ailmentPenalty
      )
    );
    const happiness = f.happiness + (targetHappiness - f.happiness) * Math.min(1, dt * 0.045);

    let healthDelta = 0;
    if (cleanliness < 40) healthDelta -= 0.05;
    if (effectiveAmmonia >= 70) healthDelta -= 0.11;
    else if (effectiveAmmonia >= 50) healthDelta -= 0.04;
    if (nitrite >= 60) healthDelta -= 0.095;
    else if (nitrite >= 34) healthDelta -= 0.032;
    if (nitrate >= 85) healthDelta -= 0.025;
    if (phBad) healthDelta -= 0.055;
    if (oxygen <= 28) healthDelta -= 0.12;
    else if (oxygen <= 42) healthDelta -= 0.04;
    if (hunger > 90) healthDelta -= 0.07;
    else if (hunger > 80) healthDelta -= 0.03;
    if (tempSevere) healthDelta -= 0.06;
    else if (!tempOk) healthDelta -= 0.025;
    if (ailment !== 'none') {
      healthDelta -= 0.065 + (ailmentSeverity / 100) * 0.055;
    }

    if (
      ailment === 'none' &&
      cleanliness >= 68 &&
      effectiveAmmonia < 32 &&
      nitrite < 20 &&
      oxygen >= 60 &&
      hunger <= 62 &&
      tempOk &&
      !phMild
    ) {
      healthDelta += hasAerator ? 0.2 : 0.09;
    }

    const health = Math.max(0, Math.min(100, f.health + healthDelta * dt));

    const updated: FishInstance = {
      ...f,
      ageSeconds,
      growthStage,
      hunger,
      happiness,
      health,
      ailment,
      ailmentSeverity,
    };

    if (health <= 0) {
      lostFish.push({
        id: f.id,
        nickname: f.nickname,
        speciesId: f.speciesId,
        cause: getCauseOfLoss(updated, {
          ...conditions,
          cleanliness,
          ammonia,
          nitrite,
          nitrate,
          ph,
          co2,
          cycleMaturity,
          oxygen,
          algae,
          temperature,
        }),
        lostAt: Date.now(),
        ageSeconds,
      });
    } else {
      nextFish.push(updated);
    }
  }

  return {
    conditions: {
      ...conditions,
      cleanliness,
      ammonia,
      nitrite,
      nitrate,
      ph,
      co2,
      cycleMaturity,
      oxygen,
      algae,
      temperature,
    },
    fish: nextFish,
    lostFish,
    newlySickFish,
  };
}

/**
 * Simulates elapsed time while the player was away (fairly capped so returning after
 * days creates genuine urgency and care tasks without unfairly wiping an entire tank).
 */
export function simulateOfflineElapsed(
  conditions: TankConditions,
  fish: FishInstance[],
  decorations: PlacedDecoration[],
  ownedUpgrades: UpgradeId[],
  elapsedRealSeconds: number,
  timeOfDay: number
): {
  conditions: TankConditions;
  fish: FishInstance[];
  summary: AwaySummary;
} {
  // Compress real time gently and cap at ~280 simulated seconds per return session
  // (enough to visibly drop cleanliness/oxygen, spike hunger/ammonia, and possibly sicken neglected fish).
  const clampedReal = Math.min(elapsedRealSeconds, 4 * 3600);
  const simSeconds = Math.min(340, clampedReal * 0.08);
  const stepSize = 15;
  const steps = Math.max(1, Math.ceil(simSeconds / stepSize));

  let curCond = { ...conditions };
  let curFish = fish.map((f) => ({ ...f }));
  const allLost: LostFishRecord[] = [];
  const newlySickNames = new Set<string>();

  for (let i = 0; i < steps; i++) {
    const dt = i === steps - 1 ? simSeconds - stepSize * (steps - 1) : stepSize;
    if (dt <= 0) continue;
    const res = stepAquariumConditions(curCond, curFish, decorations, ownedUpgrades, dt, timeOfDay);
    curCond = res.conditions;
    curFish = res.fish;
    for (const sf of res.newlySickFish) newlySickNames.add(sf.nickname);
    for (const lf of res.lostFish) allLost.push(lf);
  }

  // Passive coins earned while away (conservative rate)
  let incomePerMin = 0;
  for (const f of curFish) {
    const sp = FISH_SPECIES_MAP[f.speciesId];
    const moodFactor = 0.35 + (f.happiness / 100) * 0.65;
    incomePerMin += sp.passiveIncomePerMin * moodFactor;
  }
  const coinsEarned = Math.min(280, Math.floor((clampedReal / 60) * incomePerMin * 0.55));

  return {
    conditions: curCond,
    fish: curFish,
    summary: {
      elapsedMinutes: Math.max(1, Math.round(elapsedRealSeconds / 60)),
      coinsEarned,
      cleanlinessDrop: Math.max(0, Math.round(conditions.cleanliness - curCond.cleanliness)),
      ammoniaRise: Math.max(0, Math.round(curCond.ammonia - conditions.ammonia)),
      oxygenDrop: Math.max(0, Math.round(conditions.oxygen - curCond.oxygen)),
      algaeRise: Math.max(0, Math.round(curCond.algae - conditions.algae)),
      sickFishNames: Array.from(newlySickNames),
      lostFish: allLost,
    },
  };
}
