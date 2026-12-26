import { FISH_SPECIES_MAP } from '../data/fish';
import type { FishInstance, PlayerProgress } from '../types/game';

export const FOOD_PACK_SIZE = 15;
export const FOOD_PACK_PRICE = 20;
export const WATER_CLEAN_COST = 15;
export const CAPACITY_UPGRADE_COST = 180;
export const CAPACITY_UPGRADE_STEP = 4;

export function getXpToNextLevel(level: number): number {
  return 100 + (level - 1) * 75;
}

export function applyXp(progress: PlayerProgress, amount: number): {
  next: PlayerProgress;
  leveledUp: boolean;
  newLevel: number;
  coinBonus: number;
} {
  let xp = progress.xp + amount;
  let level = progress.level;
  let xpToNext = progress.xpToNext;
  let leveledUp = false;
  let coinBonus = 0;

  while (xp >= xpToNext && level < 12) {
    xp -= xpToNext;
    level += 1;
    xpToNext = getXpToNextLevel(level);
    leveledUp = true;
    coinBonus += 75 + level * 20;
  }

  return {
    next: {
      ...progress,
      level,
      xp,
      xpToNext,
    },
    leveledUp,
    newLevel: level,
    coinBonus,
  };
}

export function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function canClaimDailyReward(progress: PlayerProgress): boolean {
  return progress.lastDailyRewardDate !== getTodayKey();
}

export function getDailyRewardAmount(streak: number): { coins: number; food: number } {
  const bonus = Math.min(streak, 7) * 15;
  return {
    coins: 60 + bonus,
    food: 10,
  };
}

/**
 * Cozy passive coin income earned gradually while fish are healthy and happy.
 * Rewards players for maintaining a pleasant aquascape without pressure.
 */
export function calculatePassiveIncome(fish: FishInstance[], dtSeconds: number): number {
  let coinsPerMinute = 0;
  for (const f of fish) {
    const species = FISH_SPECIES_MAP[f.speciesId];
    const moodFactor = 0.4 + (f.happiness / 100) * 0.6;
    const healthFactor = 0.5 + (f.health / 100) * 0.5;
    coinsPerMinute += species.passiveIncomePerMin * moodFactor * healthFactor;
  }
  return (coinsPerMinute / 60) * dtSeconds;
}
