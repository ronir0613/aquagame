import type {
  CameraPreset,
  FoodTypeDefinition,
  FoodTypeId,
  GameGoalDefinition,
  LightingMood,
  TankUpgradeDefinition,
} from '../types/game';

export const FOOD_TYPES: FoodTypeDefinition[] = [
  {
    id: 'flakes',
    name: 'Everyday Flakes',
    description: 'Slow-drifting balanced flakes loved by surface and midwater swimmers.',
    packPrice: 20,
    packSize: 15,
    hungerRestore: 22,
    happinessBonus: 4,
    healthBonus: 1.5,
    xpBonus: 2,
    sinkSpeed: -0.22,
    color: '#c98845',
    scale: 1.0,
  },
  {
    id: 'wafers',
    name: 'Botanical Wafers',
    description: 'Dense spirulina pellets that sink steadily to bottom-dwelling Corydoras & loaches.',
    packPrice: 32,
    packSize: 12,
    hungerRestore: 28,
    happinessBonus: 5,
    healthBonus: 4,
    xpBonus: 3,
    sinkSpeed: -0.58,
    color: '#4c7a49',
    scale: 1.35,
  },
  {
    id: 'shrimp',
    name: 'Ruby Shrimp Treats',
    description: 'Rich protein delicacy that boosts happiness, shimmer, and growth XP.',
    packPrice: 48,
    packSize: 10,
    hungerRestore: 36,
    happinessBonus: 10,
    healthBonus: 3,
    xpBonus: 5,
    sinkSpeed: -0.32,
    color: '#c45a47',
    scale: 1.15,
  },
];

export const FOOD_TYPE_MAP: Record<FoodTypeId, FoodTypeDefinition> = FOOD_TYPES.reduce(
  (acc, f) => {
    acc[f.id] = f;
    return acc;
  },
  {} as Record<FoodTypeId, FoodTypeDefinition>
);

export const TANK_UPGRADES: TankUpgradeDefinition[] = [
  {
    id: 'bio_filter',
    name: 'Canister Bio-Filter',
    description: 'Quiet biological filtration keeps your water crystal clear longer.',
    effectLabel: '35% slower buildup',
    price: 140,
    unlockLevel: 1,
  },
  {
    id: 'quiet_aerator',
    name: 'Ceramic Air Diffuser',
    description: 'Finer oxygen micro-bubbles help fish recover health twice as fast.',
    effectLabel: 'Faster health recovery',
    price: 120,
    unlockLevel: 1,
  },
  {
    id: 'studio_lamp',
    name: 'Full-Spectrum Lamp',
    description: 'Brighter caustic shimmer lifts plant vigor and keeps fish cheerful.',
    effectLabel: '+10 tank comfort',
    price: 190,
    unlockLevel: 2,
  },
];

export interface LightingMoodConfig {
  id: LightingMood;
  label: string;
  targetHour: number;
}

export const LIGHTING_MOODS: LightingMoodConfig[] = [
  { id: 'dawn', label: 'Dawn', targetHour: 6.75 },
  { id: 'daylight', label: 'Day', targetHour: 12.0 },
  { id: 'golden', label: 'Golden', targetHour: 18.2 },
  { id: 'moonlight', label: 'Night', targetHour: 23.0 },
];

export interface CameraPresetConfig {
  id: CameraPreset;
  label: string;
  position: [number, number, number];
  target: [number, number, number];
}

export const CAMERA_PRESETS: CameraPresetConfig[] = [
  { id: 'front', label: 'Front', position: [-0.2, 1.35, 13.0], target: [-0.15, -0.22, 0] },
  { id: 'closeup', label: 'Close-Up', position: [0.0, 0.35, 6.9], target: [0, -0.25, 0] },
  { id: 'top', label: 'Top', position: [0.0, 7.6, 6.8], target: [0, -0.4, 0] },
  { id: 'studio', label: 'Studio', position: [-3.4, 1.6, 13.4], target: [-0.2, -0.45, 0] },
];

export const CAMERA_PRESET_MAP: Record<CameraPreset, CameraPresetConfig> = CAMERA_PRESETS.reduce(
  (acc, p) => {
    acc[p.id] = p;
    return acc;
  },
  {} as Record<CameraPreset, CameraPresetConfig>
);

export const GAME_GOALS: GameGoalDefinition[] = [
  {
    id: 'feed_5',
    title: 'First Dinner',
    description: 'Drop food into the aquarium 5 times.',
    target: 5,
    rewardCoins: 45,
    rewardXp: 35,
    rewardFood: 5,
  },
  {
    id: 'pet_3',
    title: 'Friendly Glass',
    description: 'Tap a fish to inspect it and pet it 3 times.',
    target: 3,
    rewardCoins: 40,
    rewardXp: 30,
  },
  {
    id: 'place_light',
    title: 'Night Lanterns',
    description: 'Place an underwater light from the Decor Lights tab.',
    target: 1,
    rewardCoins: 70,
    rewardXp: 45,
  },
  {
    id: 'customize_tank',
    title: 'Interior Stylist',
    description: 'Change your frame, stand, backdrop, or lamp style.',
    target: 1,
    rewardCoins: 60,
    rewardXp: 35,
  },
  {
    id: 'place_decor_2',
    title: 'Budding Aquascaper',
    description: 'Place 2 new decorations inside your tank.',
    target: 2,
    rewardCoins: 65,
    rewardXp: 40,
  },
  {
    id: 'try_mood',
    title: 'Evening Glow',
    description: 'Adjust the day & night cycle or time preset.',
    target: 1,
    rewardCoins: 35,
    rewardXp: 25,
  },
  {
    id: 'clean_once',
    title: 'Crystal Clear',
    description: 'Refresh your aquarium water once.',
    target: 1,
    rewardCoins: 50,
    rewardXp: 35,
  },
  {
    id: 'pop_pearl_2',
    title: 'Pearl Catcher',
    description: 'Tap 2 shimmering bonus pearls drifting in the tank.',
    target: 2,
    rewardCoins: 75,
    rewardXp: 45,
  },
  {
    id: 'own_6_fish',
    title: 'Lively Community',
    description: 'Raise 6 or more fish swimming together.',
    target: 6,
    rewardCoins: 90,
    rewardXp: 60,
  },
  {
    id: 'buy_upgrade',
    title: 'Quiet Engineering',
    description: 'Install any tank upgrade in the Care panel.',
    target: 1,
    rewardCoins: 110,
    rewardXp: 65,
  },
  {
    id: 'feed_15',
    title: 'Devoted Keeper',
    description: 'Drop food into the tank 15 times.',
    target: 15,
    rewardCoins: 85,
    rewardXp: 55,
    rewardFood: 8,
  },
  {
    id: 'discover_5',
    title: 'Growing Almanac',
    description: 'Discover 5 different fish species.',
    target: 5,
    rewardCoins: 140,
    rewardXp: 85,
  },
  {
    id: 'discover_10',
    title: 'Rare Collector',
    description: 'Discover 10 different fish species.',
    target: 10,
    rewardCoins: 240,
    rewardXp: 120,
  },
  {
    id: 'reach_lv3',
    title: 'Master Aquarist',
    description: 'Reach Aquarium Level 3.',
    target: 3,
    rewardCoins: 180,
    rewardXp: 100,
  },
  {
    id: 'discover_14',
    title: 'Complete Sanctuary',
    description: 'Discover all 14 freshwater species.',
    target: 14,
    rewardCoins: 420,
    rewardXp: 200,
  },
];
