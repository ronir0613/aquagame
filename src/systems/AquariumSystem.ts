import { DECORATION_MAP } from '../data/decorations';
import { FISH_SPECIES_MAP } from '../data/fish';
import type {
  AwaySummary,
  FishAilment,
  FishInstance,
  GrowthStage,
  LostFishRecord,
  PlacedDecoration,
  TankConditions,
  TankHealthAlert,
  UpgradeId,
} from '../types/game';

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
  if (conditions.ammonia >= 65) {
    alerts.push({ severity: 'critical', label: 'Toxic NH₃' });
  } else if (conditions.ammonia >= 42) {
    alerts.push({ severity: 'warn', label: 'NH₃ rising' });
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
  if (conditions.oxygen <= 28) return 'Oxygen depletion';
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
  timeOfDay = 12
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

  // Water cleanliness drifts down with bio-load
  const dirtRate = (0.048 + bioLoad * 0.013) * plantFilterFactor * upgradeFilterFactor;
  const cleanliness = Math.max(5, conditions.cleanliness - dirtRate * dt);

  // Temperature smoothly tracks heater setpoint
  const tempDiff = conditions.targetTemperature - conditions.temperature;
  const temperature = conditions.temperature + tempDiff * Math.min(1, dt * 0.14);

  // Ammonia rises from waste, crowding, and murky water; plants & bio-filter process it
  const wasteLoad =
    (0.026 + bioLoad * 0.0085) *
    (1 + Math.max(0, 75 - cleanliness) / 70) *
    plantFilterFactor *
    upgradeFilterFactor;
  const bioBreakDown = (hasFilter ? 0.045 : 0.014) + plantCount * 0.008;
  const ammoniaTarget =
    cleanliness > 86 && bioLoad <= 8
      ? Math.max(2, conditions.ammonia + (wasteLoad - bioBreakDown * 1.4) * dt)
      : conditions.ammonia + (wasteLoad - bioBreakDown * 0.55) * dt;
  const ammonia = Math.max(0, Math.min(100, ammoniaTarget));

  // Oxygen balances between aeration/plants and temperature/bio-load/waste
  const tempO2Penalty = Math.max(0, temperature - 23.5) * 2.8;
  const crowdO2Penalty = Math.max(0, bioLoad - 5) * 1.55;
  const dirtyO2Penalty = Math.max(0, 82 - cleanliness) * 0.42;
  const ammoniaO2Penalty = Math.max(0, ammonia - 30) * 0.28;
  const o2Boost = (hasAerator ? 22 : 0) + Math.min(14, plantCount * 2.4);
  const targetOxygen = Math.max(
    14,
    Math.min(100, 96 + o2Boost - tempO2Penalty - crowdO2Penalty - dirtyO2Penalty - ammoniaO2Penalty)
  );
  const oxygenRate = targetOxygen < conditions.oxygen ? 0.032 : 0.05;
  const oxygen = Math.max(
    10,
    Math.min(100, conditions.oxygen + (targetOxygen - conditions.oxygen) * Math.min(1, dt * oxygenRate))
  );

  // Algae grows steadily in daylight and accelerates when water is dirty or high-ammonia
  const isDaylight = timeOfDay >= 7 && timeOfDay <= 19;
  const lightFactor = isDaylight ? (hasLamp ? 1.25 : 1.0) : 0.22;
  const nutrientFactor = 0.5 + (100 - cleanliness) / 85 + ammonia / 90;
  const algaeRate = 0.032 * lightFactor * nutrientFactor;
  const snailGrazing = 0.011;
  const algae = Math.max(0, Math.min(100, conditions.algae + (algaeRate - snailGrazing) * dt));

  const decorBonus = getDecorationHappinessBonus(decorations) + (hasLamp ? 10 : 0);

  const nextFish: FishInstance[] = [];
  const lostFish: LostFishRecord[] = [];
  const newlySickFish: FishInstance[] = [];

  for (const f of fish) {
    const species = FISH_SPECIES_MAP[f.speciesId];
    const ageSeconds = f.ageSeconds + dt;
    const growthStage = getGrowthStage(ageSeconds);

    // Hunger climbs gradually over time
    const hunger = Math.min(100, f.hunger + 0.028 * dt);

    const tempOk =
      temperature >= species.idealTempMin - 0.6 && temperature <= species.idealTempMax + 0.6;
    const tempSevere =
      temperature < species.idealTempMin - 1.5 || temperature > species.idealTempMax + 1.8;

    let ailment: FishAilment = f.ailment ?? 'none';
    let ailmentSeverity = f.ailmentSeverity ?? 0;

    // Accumulate illness risk if conditions stay poor; recover naturally only when spotless & well fed
    if (ailment === 'none') {
      const ichRisk = tempSevere ? 1.45 : !tempOk ? 0.45 : 0;
      const finRotRisk = ammonia > 62 ? 1.55 : ammonia > 46 || cleanliness < 38 ? 0.55 : 0;
      const stressRisk = oxygen < 36 || hunger > 86 ? 1.35 : oxygen < 50 || hunger > 76 ? 0.45 : 0;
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
      // Sick fish gradually worsen unless cured with medicine or tank recovers
      const conditionsGreat = cleanliness >= 80 && ammonia < 25 && oxygen >= 70 && tempOk && hunger < 55;
      ailmentSeverity = Math.max(
        10,
        Math.min(100, ailmentSeverity + (conditionsGreat ? -0.15 : 0.25) * dt)
      );
    }

    const cleanScore = cleanliness * 0.3;
    const chemScore = (100 - ammonia) * 0.18 + oxygen * 0.12;
    const fedScore = (100 - hunger) * 0.24;
    const tempScore = tempOk ? 16 : tempSevere ? 2 : 8;
    const ailmentPenalty = ailment !== 'none' ? 24 : 0;
    const targetHappiness = Math.max(
      8,
      Math.min(100, cleanScore + chemScore + fedScore + tempScore + decorBonus * 0.25 - ailmentPenalty)
    );
    const happiness = f.happiness + (targetHappiness - f.happiness) * Math.min(1, dt * 0.045);

    let healthDelta = 0;
    if (cleanliness < 40) healthDelta -= 0.05;
    if (ammonia >= 70) healthDelta -= 0.11;
    else if (ammonia >= 50) healthDelta -= 0.04;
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
      ammonia < 30 &&
      oxygen >= 60 &&
      hunger <= 62 &&
      tempOk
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
        cause: getCauseOfLoss(updated, { ...conditions, cleanliness, ammonia, oxygen, algae, temperature }),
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
