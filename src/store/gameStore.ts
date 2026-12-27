import { create } from 'zustand';
import { DECORATION_MAP, SUBSTRATE_MAP, TANK_SIZE_MAP } from '../data/decorations';
import { FISH_SPECIES_MAP, getCompatibilitySummary } from '../data/fish';
import { FOOD_TYPE_MAP, GAME_GOALS, LIGHTING_MOODS, TANK_UPGRADES } from '../data/gameplay';
import {
  getAilmentInfo,
  getUsedCapacity,
  MEDICINE_PACK_COST,
  MEDICINE_PACK_SIZE,
  simulateOfflineElapsed,
  stepAquariumConditions,
  WATER_CHANGE_COST,
} from '../systems/AquariumSystem';
import { audioEngine } from '../systems/AudioSystem';
import {
  applyXp,
  calculatePassiveIncome,
  canClaimDailyReward,
  CAPACITY_UPGRADE_COST,
  CAPACITY_UPGRADE_STEP,
  getDailyRewardAmount,
  getTodayKey,
  getXpToNextLevel,
  WATER_CLEAN_COST,
} from '../systems/EconomySystem';
import { worldEffects } from '../systems/EffectsSystem';
import { feedingSystem } from '../systems/FeedingSystem';
import { clearGameState, loadGameState, saveGameState } from '../systems/SaveSystem';
import type {
  ActivePanel,
  AwaySummary,
  CameraPreset,
  CustomizationState,
  DecorationTypeId,
  FishInstance,
  FishSpeciesId,
  FoodTypeId,
  GameGoalId,
  GameSettings,
  InteractionMode,
  LightingMood,
  LostFishRecord,
  NotificationSettings,
  PersistedGameState,
  PlacedDecoration,
  PlayerProgress,
  SoundscapeId,
  SubstrateId,
  TankConditions,
  TerrainBrushMode,
  ToastMessage,
  UpgradeId,
} from '../types/game';
import {
  clampPlacementPosition,
  getTankBounds,
  getTerrainOffsets,
  resetTerrainOffsets,
  setLiveTankDimensions,
  setLiveTerrainPreset,
  setTerrainOffsets,
} from '../utils/terrain';
import { haptics } from '../utils/haptics';
import { sendBrowserNotification } from '../utils/notifications';

const DEFAULT_NOTIFICATIONS: NotificationSettings = {
  enabled: true,
  waterAlerts: true,
  feedingReminders: true,
  healthAlerts: true,
  dailyRewardReminders: true,
  desktopNotifications: false,
};

let toastCounter = 1;
let entityCounter = 100;
let incomeAccumulator = 0;
let lastWarnToastAt = 0;

const FISH_NICKNAMES: Record<FishSpeciesId, string[]> = {
  guppy: ['Sunny', 'Marigold', 'Pip', 'Ribbon', 'Apricot', 'Flit'],
  neon_tetra: ['Glint', 'Spark', 'Breeze', 'Cobalt', 'Shimmer', 'Dart'],
  cardinal_tetra: ['Beacon', 'Lumen', 'Flare', 'Prism', 'Skylark', 'Verve'],
  corydoras: ['Pebble', 'Whisker', 'Mochi', 'Truffle', 'Bramble', 'Scoot'],
  kuhli_loach: ['Noodle', 'Willow', 'Cinnamon', 'Ribbon', 'Twist', 'Tango'],
  goldfish: ['Marmalade', 'Pudding', 'Copper', 'Saffron', 'Waddle', 'Clementine'],
  black_moor: ['Onyx', 'Plum', 'Telescope', 'Cinder', 'Umber', 'Velvet'],
  harlequin_rasbora: ['Ember', 'Russet', 'Copper', 'Nutmeg', 'Sienna', 'Sorrel'],
  pearl_danio: ['Opal', 'Dewdrop', 'Luster', 'Nacre', 'Drift', 'Quartz'],
  betta: ['Crimson', 'Velvet', 'Sovereign', 'Garnet', 'Vesper', 'Indigo'],
  dwarf_gourami: ['Coral', 'Lagoon', 'Beryl', 'Tide', 'Cerulean', 'Juniper'],
  blue_ram: ['Azure', 'Saffire', 'Kestrel', 'Dapper', 'Cirrus', 'Zephyr'],
  angelfish: ['Grace', 'Ivory', 'Nimbus', 'Sable', 'Sylph', 'Vellum'],
  discus: ['Solstice', 'Lotus', 'Mosaic', 'Crowned', 'Veridian', 'Aurora'],
};

const DEFAULT_CUSTOMIZATION: CustomizationState = {
  frameStyle: 'rimless',
  standFinish: 'natural_oak',
  backdropTheme: 'classic_teal',
  lampStyle: 'daylight_bar',
  roomTheme: 'sunlit_studio',
  roomCat: 'ginger',
  roomProps: 'cozy_desk',
  tankSize: 'standard',
  terrainPreset: 'gentle_slope',
  pebbleStyle: 'mixed_river',
  catToys: 'basic_yarn',
};

const DEFAULT_OWNED_STYLES = [
  'rimless',
  'natural_oak',
  'classic_teal',
  'daylight_bar',
  'sunlit_studio',
  'ginger',
  'none',
  'cozy_desk',
  'minimal',
  'standard',
  'gentle_slope',
  'mixed_river',
  'basic_yarn',
];

function makeFishInstance(speciesId: FishSpeciesId, ageSeconds = 180): FishInstance {
  const names = FISH_NICKNAMES[speciesId];
  const nickname = names[Math.floor(Math.random() * names.length)];
  const id = `fish_${Date.now()}_${entityCounter++}`;
  return {
    id,
    speciesId,
    nickname,
    ageSeconds,
    growthStage:
      ageSeconds < 120 ? 'Juvenile' : ageSeconds < 360 ? 'Young' : ageSeconds < 900 ? 'Adult' : 'Mature',
    hunger: 22 + Math.floor(Math.random() * 16),
    health: 96,
    happiness: 90,
    personality: Math.random(),
    hueShift: (Math.random() - 0.5) * 0.06,
    purchasedAt: Date.now(),
    ailment: 'none',
    ailmentSeverity: 0,
  };
}

function createDefaultState(): PersistedGameState {
  const starterFish: FishInstance[] = [
    makeFishInstance('neon_tetra', 220),
    makeFishInstance('neon_tetra', 260),
    makeFishInstance('guppy', 420),
    makeFishInstance('corydoras', 300),
  ];

  starterFish[0].nickname = 'Glint';
  starterFish[1].nickname = 'Breeze';
  starterFish[2].nickname = 'Marigold';
  starterFish[3].nickname = 'Pebble';

  const starterDecorations: PlacedDecoration[] = [
    { id: 'dec_start_1', typeId: 'vallisneria', x: -3.05, z: -1.15, rotationY: 0.4, scale: 1.05 },
    { id: 'dec_start_2', typeId: 'amazon_sword', x: -1.85, z: -0.95, rotationY: -0.35, scale: 1.02 },
    { id: 'dec_start_3', typeId: 'spider_driftwood', x: -0.35, z: -0.15, rotationY: 0.25, scale: 1.0 },
    { id: 'dec_start_4', typeId: 'river_boulder', x: 2.05, z: -0.45, rotationY: 0.9, scale: 1.06 },
    { id: 'dec_start_5', typeId: 'anubias_cluster', x: 1.35, z: 0.55, rotationY: 0.2, scale: 1.0 },
    { id: 'dec_start_6', typeId: 'vallisneria', x: 3.1, z: -1.1, rotationY: -0.6, scale: 0.98 },
    { id: 'dec_start_7', typeId: 'amber_pebbles', x: -2.15, z: 0.65, rotationY: 0.5, scale: 1.05 },
    { id: 'dec_start_8', typeId: 'moss_ball', x: 2.65, z: 0.72, rotationY: 0, scale: 0.95 },
  ];

  return {
    version: 1,
    coins: 500,
    foodCount: 24,
    foodInventory: {
      flakes: 20,
      wafers: 4,
      shrimp: 2,
    },
    medicineCount: 2,
    fish: starterFish,
    memorial: [],
    decorations: starterDecorations,
    ownedSubstrates: ['river_sand'],
    ownedUpgrades: [],
    ownedStyles: [...DEFAULT_OWNED_STYLES],
    customization: { ...DEFAULT_CUSTOMIZATION },
    conditions: {
      cleanliness: 94,
      ammonia: 6,
      nitrite: 0,
      nitrate: 8,
      ph: 7.05,
      co2: 6,
      cycleMaturity: 58,
      oxygen: 94,
      algae: 5,
      temperature: 24.0,
      targetTemperature: 24.0,
      capacity: 12,
      substrateId: 'river_sand',
    },
    progress: {
      level: 1,
      xp: 20,
      xpToNext: getXpToNextLevel(1),
      discoveredSpecies: ['neon_tetra', 'guppy', 'corydoras'],
      speciesCounts: { neon_tetra: 2, guppy: 1, corydoras: 1 },
      totalFeedings: 0,
      totalCleanings: 0,
      totalPets: 0,
      totalDecorPlaced: 0,
      totalLightsPlaced: 0,
      totalCustomizations: 0,
      totalPearlsPopped: 0,
      moodChanges: 0,
      claimedGoalIds: [],
      lastDailyRewardDate: null,
      dailyStreak: 0,
    },
    settings: {
      muted: true,
      sfxEnabled: true,
      soundscape: 'cozy_piano',
      lowQuality: false,
      showBubbles: true,
      lightingMood: 'daylight',
      autoDayNight: true,
      timeOfDay: 11.5,
      gameSpeed: 1,
      notifications: { ...DEFAULT_NOTIFICATIONS },
    },
    savedAt: Date.now(),
  };
}

function hydrateInitialState(): {
  state: PersistedGameState;
  awaySummary: AwaySummary | null;
} {
  const loaded = loadGameState();
  const fallback = createDefaultState();
  if (!loaded) return { state: fallback, awaySummary: null };

  const foodInv: Record<FoodTypeId, number> = loaded.foodInventory
    ? {
        flakes: Math.max(0, loaded.foodInventory.flakes ?? 0),
        wafers: Math.max(0, loaded.foodInventory.wafers ?? 0),
        shrimp: Math.max(0, loaded.foodInventory.shrimp ?? 0),
      }
    : {
        flakes: Math.max(0, loaded.foodCount ?? 20),
        wafers: 4,
        shrimp: 2,
      };
  const totalFood = foodInv.flakes + foodInv.wafers + foodInv.shrimp;

  const baseState: PersistedGameState = {
    version: 1,
    coins: typeof loaded.coins === 'number' ? Math.max(0, loaded.coins) : fallback.coins,
    foodCount: totalFood,
    foodInventory: foodInv,
    medicineCount:
      typeof loaded.medicineCount === 'number' ? Math.max(0, loaded.medicineCount) : 2,
    fish: Array.isArray(loaded.fish)
      ? loaded.fish.map((f) => ({
          ...f,
          ailment: f.ailment ?? 'none',
          ailmentSeverity: f.ailmentSeverity ?? 0,
        }))
      : fallback.fish,
    memorial: Array.isArray(loaded.memorial) ? loaded.memorial.slice(0, 12) : [],
    decorations: Array.isArray(loaded.decorations) ? loaded.decorations : fallback.decorations,
    ownedSubstrates:
      Array.isArray(loaded.ownedSubstrates) && loaded.ownedSubstrates.length > 0
        ? loaded.ownedSubstrates
        : ['river_sand'],
    ownedUpgrades: Array.isArray(loaded.ownedUpgrades) ? loaded.ownedUpgrades : [],
    ownedStyles:
      Array.isArray(loaded.ownedStyles) && loaded.ownedStyles.length > 0
        ? Array.from(new Set([...DEFAULT_OWNED_STYLES, ...loaded.ownedStyles]))
        : [...DEFAULT_OWNED_STYLES],
    customization: {
      ...DEFAULT_CUSTOMIZATION,
      ...(loaded.customization ?? {}),
    },
    customTerrain: Array.isArray(loaded.customTerrain) ? loaded.customTerrain : undefined,
    conditions: {
      ...fallback.conditions,
      ...loaded.conditions,
      ammonia:
        typeof loaded.conditions?.ammonia === 'number' ? loaded.conditions.ammonia : 8,
      nitrite:
        typeof loaded.conditions?.nitrite === 'number' ? loaded.conditions.nitrite : 0,
      nitrate:
        typeof loaded.conditions?.nitrate === 'number' ? loaded.conditions.nitrate : 8,
      ph: typeof loaded.conditions?.ph === 'number' ? loaded.conditions.ph : 7.05,
      co2: typeof loaded.conditions?.co2 === 'number' ? loaded.conditions.co2 : 6,
      cycleMaturity:
        typeof loaded.conditions?.cycleMaturity === 'number'
          ? loaded.conditions.cycleMaturity
          : 58,
      oxygen:
        typeof loaded.conditions?.oxygen === 'number' ? loaded.conditions.oxygen : 94,
      algae:
        typeof loaded.conditions?.algae === 'number' ? loaded.conditions.algae : 6,
    },
    progress: {
      ...fallback.progress,
      ...loaded.progress,
      claimedGoalIds: Array.isArray(loaded.progress?.claimedGoalIds)
        ? loaded.progress.claimedGoalIds.filter((id) =>
            GAME_GOALS.some((g) => g.id === id)
          )
        : [],
      totalPets: loaded.progress?.totalPets ?? 0,
      totalDecorPlaced: loaded.progress?.totalDecorPlaced ?? 0,
      totalLightsPlaced: loaded.progress?.totalLightsPlaced ?? 0,
      totalCustomizations: loaded.progress?.totalCustomizations ?? 0,
      totalPearlsPopped: loaded.progress?.totalPearlsPopped ?? 0,
      moodChanges: loaded.progress?.moodChanges ?? 0,
    },
    settings: {
      ...fallback.settings,
      ...loaded.settings,
      soundscape:
        ((loaded.settings?.soundscape as string) === 'rain_window'
          ? 'lofi_rain'
          : loaded.settings?.soundscape) ?? 'cozy_piano',
      lightingMood: loaded.settings?.lightingMood ?? 'daylight',
      autoDayNight:
        typeof loaded.settings?.autoDayNight === 'boolean'
          ? loaded.settings.autoDayNight
          : true,
      timeOfDay:
        typeof loaded.settings?.timeOfDay === 'number' && Number.isFinite(loaded.settings.timeOfDay)
          ? ((loaded.settings.timeOfDay % 24) + 24) % 24
          : 11.5,
      gameSpeed:
        loaded.settings?.gameSpeed === 2 || loaded.settings?.gameSpeed === 4
          ? loaded.settings.gameSpeed
          : 1,
      sfxEnabled:
        typeof loaded.settings?.sfxEnabled === 'boolean' ? loaded.settings.sfxEnabled : true,
      notifications: {
        ...DEFAULT_NOTIFICATIONS,
        ...(loaded.settings?.notifications ?? {}),
      },
      muted: true,
    },
    savedAt: Date.now(),
  };

  // Run offline check-in simulation if player was away for 2+ minutes
  let awaySummary: AwaySummary | null = null;
  const elapsedSec =
    typeof loaded.savedAt === 'number' ? (Date.now() - loaded.savedAt) / 1000 : 0;
  if (elapsedSec >= 120 && baseState.fish.length > 0) {
    const sim = simulateOfflineElapsed(
      baseState.conditions,
      baseState.fish,
      baseState.decorations,
      baseState.ownedUpgrades,
      elapsedSec,
      baseState.settings.timeOfDay
    );
    baseState.conditions = sim.conditions;
    baseState.fish = sim.fish;
    baseState.coins += sim.summary.coinsEarned;
    if (sim.summary.lostFish.length > 0) {
      baseState.memorial = [...sim.summary.lostFish, ...baseState.memorial].slice(0, 12);
    }
    awaySummary = sim.summary;
  }

  const sizeDef = TANK_SIZE_MAP[baseState.customization.tankSize] ?? TANK_SIZE_MAP.standard;
  setLiveTankDimensions(sizeDef.width, sizeDef.depth);
  setLiveTerrainPreset(baseState.customization.terrainPreset ?? 'gentle_slope');
  setTerrainOffsets(baseState.customTerrain);

  return { state: baseState, awaySummary };
}

export function computeGoalCurrent(
  goalId: GameGoalId,
  state: Pick<GameStoreState, 'progress' | 'fish' | 'ownedUpgrades'>
): number {
  switch (goalId) {
    case 'feed_5':
    case 'feed_15':
      return state.progress.totalFeedings;
    case 'pet_3':
      return state.progress.totalPets;
    case 'clean_once':
      return state.progress.totalCleanings;
    case 'place_decor_2':
      return state.progress.totalDecorPlaced;
    case 'place_light':
      return state.progress.totalLightsPlaced;
    case 'customize_tank':
      return state.progress.totalCustomizations;
    case 'own_6_fish':
      return state.fish.length;
    case 'discover_5':
    case 'discover_10':
    case 'discover_14':
      return state.progress.discoveredSpecies.length;
    case 'pop_pearl_2':
      return state.progress.totalPearlsPopped;
    case 'try_mood':
      return state.progress.moodChanges;
    case 'buy_upgrade':
      return state.ownedUpgrades.length;
    case 'reach_lv3':
      return state.progress.level;
  }
}

export function getClaimableGoalsCount(
  state: Pick<GameStoreState, 'progress' | 'fish' | 'ownedUpgrades'>
): number {
  let count = 0;
  for (const g of GAME_GOALS) {
    if (state.progress.claimedGoalIds.includes(g.id)) continue;
    if (computeGoalCurrent(g.id, state) >= g.target) count++;
  }
  return count;
}

export interface GameStoreState {
  // Persisted state
  coins: number;
  foodCount: number;
  foodInventory: Record<FoodTypeId, number>;
  medicineCount: number;
  fish: FishInstance[];
  memorial: LostFishRecord[];
  decorations: PlacedDecoration[];
  ownedSubstrates: SubstrateId[];
  ownedUpgrades: UpgradeId[];
  ownedStyles: string[];
  customization: CustomizationState;
  conditions: TankConditions;
  progress: PlayerProgress;
  settings: GameSettings;

  // Transient UI state
  interactionMode: InteractionMode;
  activePanel: ActivePanel;
  selectedFishId: string | null;
  followFishId: string | null;
  selectedFoodType: FoodTypeId;
  cameraPreset: CameraPreset;
  cameraTriggerTick: number;
  viewMenuOpen: boolean;
  photoMode: boolean;
  photoScale: 1 | 2 | 4;
  photoRequestTick: number;
  placingDecorationType: DecorationTypeId | null;
  placingRotation: number;
  movingDecorationId: string | null;
  selectedDecorationId: string | null;
  terrainBrush: TerrainBrushMode;
  terrainBrushSize: number;
  terrainVersion: number;
  hudCollapsed: boolean;
  cleanBurstTick: number;
  petBurstSignal: { fishId: string; tick: number } | null;
  discoveryCelebration: FishSpeciesId | null;
  awaySummary: AwaySummary | null;
  toasts: ToastMessage[];
  lastSavedAt: number;

  // UI Actions
  setInteractionMode: (mode: InteractionMode) => void;
  setTerrainBrush: (brush: TerrainBrushMode) => void;
  setTerrainBrushSize: (size: number) => void;
  commitCustomTerrain: () => void;
  resetCustomTerrain: () => void;
  setActivePanel: (panel: ActivePanel) => void;
  setViewMenuOpen: (open: boolean) => void;
  selectFish: (id: string | null) => void;
  toggleFollowFish: (id: string) => void;
  setSelectedFoodType: (foodType: FoodTypeId) => void;
  setCameraPreset: (preset: CameraPreset) => void;
  setLightingMood: (mood: LightingMood) => void;
  setTimeOfDay: (hour: number) => void;
  toggleAutoDayNight: () => void;
  advanceTimeOfDay: (dtHours: number) => void;
  setSoundscape: (soundscape: SoundscapeId) => void;
  setGameSpeed: (speed: 1 | 2 | 4) => void;
  togglePhotoMode: () => void;
  requestPhotoSnapshot: (scale?: 1 | 2 | 4) => void;
  petRoomCat: () => void;
  playWithCatToy: () => void;
  toggleHudCollapsed: () => void;
  pushToast: (title: string, subtitle?: string, tone?: ToastMessage['tone']) => void;
  dismissToast: (id: number) => void;
  clearDiscoveryCelebration: () => void;

  // Gameplay actions
  consumeFoodDrop: (foodType?: FoodTypeId) => boolean;
  dropFoodAtFish: (fishId: string) => boolean;
  recordFishAteFood: (fishId: string, foodType: FoodTypeId) => void;
  buyFoodPack: (foodType?: FoodTypeId) => boolean;
  buyFish: (speciesId: FishSpeciesId) => boolean;
  petFish: (fishId: string) => void;
  renameFish: (fishId: string, nickname: string) => void;
  rehomeFish: (fishId: string) => void;
  cleanWater: () => boolean;
  waterChange: () => boolean;
  scrubAlgae: () => boolean;
  boostOxygen: () => void;
  buyMedicine: () => boolean;
  treatFish: (fishId: string) => boolean;
  treatTank: () => boolean;
  dismissAwaySummary: () => void;
  claimRescueFish: () => boolean;
  setTargetTemperature: (temp: number) => void;
  upgradeCapacity: () => boolean;
  buyUpgrade: (upgradeId: UpgradeId) => boolean;
  collectBonusPearl: (coinsEarned: number) => void;
  claimGoalReward: (goalId: GameGoalId) => boolean;
  claimDailyReward: () => boolean;

  // Decoration actions
  selectDecoration: (id: string | null) => void;
  rotatePlacedDecoration: (id: string) => void;
  startPlacingDecoration: (typeId: DecorationTypeId) => void;
  startMovingDecoration: (id: string) => void;
  rotatePlacement: () => void;
  cancelPlacement: () => void;
  confirmPlacement: (x: number, z: number) => boolean;
  removeDecoration: (id: string) => void;
  selectOrBuySubstrate: (substrateId: SubstrateId) => boolean;
  selectOrBuyStyle: <K extends keyof CustomizationState>(
    category: K,
    styleId: CustomizationState[K],
    price: number,
    name: string
  ) => boolean;

  // Simulation & persistence actions
  stepSimulation: (dtSeconds: number) => void;
  updateSettings: (partial: Partial<GameSettings>) => void;
  toggleMute: () => void;
  saveNow: () => void;
  resetGame: () => void;
}

const { state: initial, awaySummary: initialAwaySummary } = hydrateInitialState();

function extractPersisted(state: GameStoreState): PersistedGameState {
  return {
    version: 1,
    coins: Math.floor(state.coins),
    foodCount: state.foodCount,
    foodInventory: state.foodInventory,
    medicineCount: state.medicineCount,
    fish: state.fish,
    memorial: state.memorial,
    decorations: state.decorations,
    ownedSubstrates: state.ownedSubstrates,
    ownedUpgrades: state.ownedUpgrades,
    ownedStyles: state.ownedStyles,
    customization: state.customization,
    customTerrain: getTerrainOffsets(),
    conditions: state.conditions,
    progress: state.progress,
    settings: state.settings,
    savedAt: Date.now(),
  };
}

function sumFood(inv: Record<FoodTypeId, number>): number {
  return inv.flakes + inv.wafers + inv.shrimp;
}

export const useGameStore = create<GameStoreState>((set, get) => ({
  coins: initial.coins,
  foodCount: initial.foodCount,
  foodInventory: initial.foodInventory,
  medicineCount: initial.medicineCount,
  fish: initial.fish,
  memorial: initial.memorial,
  decorations: initial.decorations,
  ownedSubstrates: initial.ownedSubstrates,
  ownedUpgrades: initial.ownedUpgrades,
  ownedStyles: initial.ownedStyles,
  customization: initial.customization,
  conditions: initial.conditions,
  progress: initial.progress,
  settings: initial.settings,

  interactionMode: 'inspect',
  activePanel: 'none',
  selectedFishId: null,
  followFishId: null,
  selectedFoodType: 'flakes',
  cameraPreset: 'front',
  cameraTriggerTick: 0,
  viewMenuOpen: false,
  photoMode: false,
  photoScale: 2,
  photoRequestTick: 0,
  placingDecorationType: null,
  placingRotation: 0,
  movingDecorationId: null,
  selectedDecorationId: null,
  terrainBrush: 'raise',
  terrainBrushSize: 0.95,
  terrainVersion: 0,
  hudCollapsed: false,
  cleanBurstTick: 0,
  petBurstSignal: null,
  discoveryCelebration: null,
  awaySummary: initialAwaySummary,
  toasts: [],
  lastSavedAt: initial.savedAt,

  setInteractionMode: (mode) => {
    audioEngine.playClick();
    set((s) => ({
      interactionMode: mode,
      viewMenuOpen: false,
      selectedFishId: mode === 'inspect' ? s.selectedFishId : null,
      followFishId: mode === 'inspect' ? s.followFishId : null,
      selectedDecorationId: mode === 'arrange' ? s.selectedDecorationId : null,
      placingDecorationType: mode === 'decorate' ? s.placingDecorationType : null,
      movingDecorationId: mode === 'decorate' ? s.movingDecorationId : null,
    }));
  },

  setTerrainBrush: (brush) => {
    audioEngine.playClick();
    set({ terrainBrush: brush });
  },

  setTerrainBrushSize: (size) => {
    audioEngine.playClick();
    set({ terrainBrushSize: size });
  },

  commitCustomTerrain: () => {
    set((s) => ({ terrainVersion: s.terrainVersion + 1 }));
    get().saveNow();
  },

  resetCustomTerrain: () => {
    resetTerrainOffsets();
    audioEngine.playWaterClean();
    haptics.tap();
    set((s) => ({ terrainVersion: s.terrainVersion + 1 }));
    get().saveNow();
    get().pushToast('Terrain reset', 'Restored smoothly to your active terrain preset.', 'info');
  },

  setActivePanel: (panel) => {
    audioEngine.playClick();
    set((s) => ({
      activePanel: s.activePanel === panel ? 'none' : panel,
      viewMenuOpen: false,
      selectedFishId: panel !== 'none' ? null : s.selectedFishId,
    }));
  },

  setViewMenuOpen: (open) => {
    audioEngine.playClick();
    set({ viewMenuOpen: open });
  },

  selectFish: (id) => {
    if (id) audioEngine.playClick();
    set({
      selectedFishId: id,
      followFishId: id ? get().followFishId === id ? id : null : null,
      activePanel: id ? 'none' : get().activePanel,
      viewMenuOpen: false,
    });
  },

  toggleFollowFish: (id) => {
    audioEngine.playClick();
    set((s) => ({
      followFishId: s.followFishId === id ? null : id,
      selectedFishId: id,
    }));
  },

  setSelectedFoodType: (foodType) => {
    audioEngine.playClick();
    set({ selectedFoodType: foodType });
  },

  setCameraPreset: (preset) => {
    audioEngine.playClick();
    set((s) => ({
      cameraPreset: preset,
      cameraTriggerTick: s.cameraTriggerTick + 1,
      followFishId: null,
    }));
  },

  setLightingMood: (mood) => {
    audioEngine.playClick();
    const s = get();
    const preset = LIGHTING_MOODS.find((m) => m.id === mood);
    const targetHour = preset ? preset.targetHour : s.settings.timeOfDay;
    const changed = s.settings.lightingMood !== mood;
    set({
      settings: {
        ...s.settings,
        lightingMood: mood,
        timeOfDay: targetHour,
        autoDayNight: false,
      },
      progress: changed
        ? { ...s.progress, moodChanges: s.progress.moodChanges + 1 }
        : s.progress,
    });
    get().saveNow();
  },

  setTimeOfDay: (hour) => {
    const wrapped = ((hour % 24) + 24) % 24;
    set((s) => ({
      settings: { ...s.settings, timeOfDay: wrapped, autoDayNight: false },
    }));
  },

  toggleAutoDayNight: () => {
    audioEngine.playClick();
    set((s) => ({
      settings: { ...s.settings, autoDayNight: !s.settings.autoDayNight },
    }));
    get().saveNow();
  },

  advanceTimeOfDay: (dtHours) => {
    set((s) => {
      if (!s.settings.autoDayNight) return s;
      const next = (s.settings.timeOfDay + dtHours) % 24;
      return { settings: { ...s.settings, timeOfDay: next } };
    });
  },

  setSoundscape: (soundscape) => {
    audioEngine.setSoundscape(soundscape);
    if (get().settings.muted) {
      audioEngine.setMuted(false);
    }
    audioEngine.playClick();
    set((s) => ({
      settings: { ...s.settings, soundscape, muted: false },
    }));
    get().saveNow();
  },

  setGameSpeed: (speed) => {
    audioEngine.playClick();
    set((s) => ({ settings: { ...s.settings, gameSpeed: speed } }));
  },

  togglePhotoMode: () => {
    audioEngine.playClick();
    set((s) => ({
      photoMode: !s.photoMode,
      viewMenuOpen: false,
      activePanel: !s.photoMode ? 'none' : s.activePanel,
      selectedFishId: !s.photoMode ? null : s.selectedFishId,
    }));
  },

  requestPhotoSnapshot: (scale = 2) => {
    audioEngine.playShutter();
    haptics.tap();
    set((s) => ({
      photoScale: scale,
      photoRequestTick: s.photoRequestTick + 1,
      viewMenuOpen: false,
    }));
  },

  petRoomCat: () => {
    audioEngine.playCatVocalization();
    haptics.tap();
    const perchX = -(getTankBounds().halfW + 1.04);
    worldEffects.spawnBurst(perchX, -0.68, 0.42, 'heart', 5);
    const s = get();
    const xpResult = applyXp(s.progress, 2);
    set({
      coins: s.coins + 3 + xpResult.coinBonus,
      progress: xpResult.next,
    });
    s.pushToast('Mrrp! Purr...', '+3 cozy coins from your room cat.', 'success');
  },

  playWithCatToy: () => {
    audioEngine.playCatMeow();
    haptics.tap();
    const perchX = -(getTankBounds().halfW + 1.04);
    worldEffects.spawnBurst(perchX, -0.52, 0.72, 'heart', 6);
    const s = get();
    const xpResult = applyXp(s.progress, 3);
    set({
      coins: s.coins + 4 + xpResult.coinBonus,
      progress: xpResult.next,
    });
    s.pushToast('Meow! Playtime!', '+4 coins · +3 XP from your happy cat.', 'success');
  },

  toggleHudCollapsed: () => {
    audioEngine.playClick();
    set((s) => ({ hudCollapsed: !s.hudCollapsed, viewMenuOpen: false }));
  },

  pushToast: (title, subtitle, tone = 'info') => {
    const id = toastCounter++;
    set((s) => ({
      toasts: [...s.toasts.slice(-2), { id, title, subtitle, tone }],
    }));
    window.setTimeout(() => {
      set((s) => ({
        toasts: s.toasts.filter((t) => t.id !== id),
      }));
    }, tone === 'discovery' ? 4200 : 2800);
  },

  dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),

  clearDiscoveryCelebration: () => set({ discoveryCelebration: null }),

  consumeFoodDrop: (foodTypeArg) => {
    const state = get();
    const type = foodTypeArg ?? state.selectedFoodType;
    const avail = state.foodInventory[type] ?? 0;
    if (avail <= 0) {
      // Fall back gracefully if player has another food type stocked
      const fallbackType = (['flakes', 'wafers', 'shrimp'] as FoodTypeId[]).find(
        (t) => state.foodInventory[t] > 0
      );
      if (fallbackType) {
        set({ selectedFoodType: fallbackType });
        state.pushToast(
          `Out of ${FOOD_TYPE_MAP[type].name}`,
          `Switched to ${FOOD_TYPE_MAP[fallbackType].name}.`,
          'info'
        );
        return false;
      }
      state.pushToast('Out of fish food', 'Refill food packs in the Fish Shop.', 'warning');
      return false;
    }

    audioEngine.playFoodDrop();
    haptics.tap();
    const nextInv = { ...state.foodInventory, [type]: avail - 1 };
    const xpResult = applyXp(state.progress, FOOD_TYPE_MAP[type].xpBonus);
    set({
      foodInventory: nextInv,
      foodCount: sumFood(nextInv),
      progress: {
        ...xpResult.next,
        totalFeedings: xpResult.next.totalFeedings + 1,
      },
      coins: state.coins + xpResult.coinBonus,
    });
    if (xpResult.leveledUp) {
      audioEngine.playDiscovery();
      get().pushToast(
        `Level ${xpResult.newLevel} reached`,
        `+${xpResult.coinBonus} coins unlocked new shop items.`,
        'discovery'
      );
    }
    return true;
  },

  dropFoodAtFish: (fishId) => {
    const s = get();
    const pos = worldEffects.fishPositions.get(fishId);
    if (!pos) return false;
    const foodType = s.selectedFoodType;
    const ok = s.consumeFoodDrop(foodType);
    if (!ok) return false;
    feedingSystem.dropFoodBurst(pos.x, pos.z, 3, foodType);
    s.pushToast(`Dropped ${FOOD_TYPE_MAP[foodType].name}`, 'Right above your fish!', 'success');
    return true;
  },

  recordFishAteFood: (fishId, foodType) => {
    const def = FOOD_TYPE_MAP[foodType];
    audioEngine.playBite();
    const pos = worldEffects.fishPositions.get(fishId);
    if (pos) {
      worldEffects.spawnBurst(
        pos.x,
        pos.y + 0.14,
        pos.z,
        foodType === 'shrimp' ? 'gold' : 'teal',
        foodType === 'shrimp' ? 7 : 4
      );
    }
    set((s) => ({
      fish: s.fish.map((f) =>
        f.id === fishId
          ? {
              ...f,
              hunger: Math.max(0, f.hunger - def.hungerRestore),
              happiness: Math.min(100, f.happiness + def.happinessBonus),
              health: Math.min(100, f.health + def.healthBonus),
            }
          : f
      ),
    }));
  },

  buyFoodPack: (foodTypeArg = 'flakes') => {
    const s = get();
    const def = FOOD_TYPE_MAP[foodTypeArg];
    if (s.coins < def.packPrice) {
      s.pushToast('Not enough coins', `Need ${def.packPrice} coins for ${def.name}.`, 'warning');
      return false;
    }
    audioEngine.playClick();
    const nextInv = {
      ...s.foodInventory,
      [foodTypeArg]: (s.foodInventory[foodTypeArg] ?? 0) + def.packSize,
    };
    set({
      coins: s.coins - def.packPrice,
      foodInventory: nextInv,
      foodCount: sumFood(nextInv),
      selectedFoodType: foodTypeArg,
    });
    s.pushToast(`+${def.packSize} ${def.name}`, 'Ready in Feed mode.', 'success');
    get().saveNow();
    return true;
  },

  buyFish: (speciesId) => {
    const s = get();
    const species = FISH_SPECIES_MAP[speciesId];
    if (!species) return false;
    if (s.progress.level < species.unlockLevel) {
      s.pushToast(`${species.name} locked`, `Reach Level ${species.unlockLevel} to unlock.`, 'warning');
      return false;
    }
    if (s.coins < species.price) {
      s.pushToast('Not enough coins', `Need ${species.price} coins.`, 'warning');
      return false;
    }
    const usedCap = getUsedCapacity(s.fish);
    if (usedCap + species.capacityCost > s.conditions.capacity) {
      s.pushToast('Tank is full', 'Expand capacity in the Care panel.', 'warning');
      return false;
    }
    const compat = getCompatibilitySummary(
      speciesId,
      s.fish.map((f) => f.speciesId)
    );
    if (compat.level === 'conflict') {
      s.pushToast('Not compatible', compat.message, 'warning');
      return false;
    }

    const newFish = makeFishInstance(speciesId, 40);
    const isNewDiscovery = !s.progress.discoveredSpecies.includes(speciesId);
    const nextDiscovered = isNewDiscovery
      ? [...s.progress.discoveredSpecies, speciesId]
      : s.progress.discoveredSpecies;
    const nextCounts = {
      ...s.progress.speciesCounts,
      [speciesId]: (s.progress.speciesCounts[speciesId] ?? 0) + 1,
    };

    const xpResult = applyXp(
      {
        ...s.progress,
        discoveredSpecies: nextDiscovered,
        speciesCounts: nextCounts,
      },
      isNewDiscovery ? 45 : 18
    );

    set({
      coins: s.coins - species.price + xpResult.coinBonus,
      fish: [...s.fish, newFish],
      progress: xpResult.next,
      selectedFishId: newFish.id,
      discoveryCelebration: isNewDiscovery ? speciesId : s.discoveryCelebration,
    });

    if (isNewDiscovery) {
      audioEngine.playDiscovery();
      get().pushToast(
        `New discovery: ${species.name}`,
        `Added to your Collection Book (+45 XP).`,
        'discovery'
      );
    } else {
      audioEngine.playWaterClean();
      get().pushToast(`Welcomed ${newFish.nickname}`, `${species.name} joined your aquarium.`, 'success');
    }

    if (xpResult.leveledUp) {
      get().pushToast(
        `Level ${xpResult.newLevel} reached`,
        `+${xpResult.coinBonus} coins bonus reward!`,
        'discovery'
      );
    }

    get().saveNow();
    return true;
  },

  petFish: (fishId) => {
    const s = get();
    const target = s.fish.find((f) => f.id === fishId);
    if (!target) return;
    audioEngine.playPet();
    haptics.tap();
    const pos = worldEffects.fishPositions.get(fishId);
    if (pos) {
      worldEffects.spawnBurst(pos.x, pos.y + 0.18, pos.z, 'heart', 6);
    }
    const xpResult = applyXp(s.progress, 3);
    set((prev) => ({
      fish: prev.fish.map((f) =>
        f.id === fishId ? { ...f, happiness: Math.min(100, f.happiness + 8) } : f
      ),
      coins: prev.coins + 2 + xpResult.coinBonus,
      progress: {
        ...xpResult.next,
        totalPets: xpResult.next.totalPets + 1,
      },
      petBurstSignal: { fishId, tick: (prev.petBurstSignal?.tick ?? 0) + 1 },
    }));
    if (xpResult.leveledUp) {
      audioEngine.playDiscovery();
      get().pushToast(
        `Level ${xpResult.newLevel} reached`,
        `+${xpResult.coinBonus} coins unlocked new items!`,
        'discovery'
      );
    }
  },

  renameFish: (fishId, nickname) => {
    const clean = nickname.trim().slice(0, 20);
    if (!clean) return;
    set((s) => ({
      fish: s.fish.map((f) => (f.id === fishId ? { ...f, nickname: clean } : f)),
    }));
    get().saveNow();
  },

  rehomeFish: (fishId) => {
    const s = get();
    if (s.fish.length <= 1) {
      s.pushToast('Keep at least one fish', 'Your tank needs a friendly swimmer.', 'warning');
      return;
    }
    const target = s.fish.find((f) => f.id === fishId);
    if (!target) return;
    const refund = Math.floor(FISH_SPECIES_MAP[target.speciesId].price * 0.5);
    audioEngine.playClick();
    set({
      fish: s.fish.filter((f) => f.id !== fishId),
      coins: s.coins + refund,
      selectedFishId: s.selectedFishId === fishId ? null : s.selectedFishId,
      followFishId: s.followFishId === fishId ? null : s.followFishId,
    });
    s.pushToast(`${target.nickname} rehomed`, `Returned +${refund} coins.`, 'info');
    get().saveNow();
  },

  cleanWater: () => {
    const s = get();
    const nitrite = s.conditions.nitrite ?? 0;
    const nitrate = s.conditions.nitrate ?? 0;
    if (
      s.conditions.cleanliness >= 99 &&
      s.conditions.ammonia <= 6 &&
      s.conditions.algae <= 6 &&
      nitrite <= 4 &&
      nitrate <= 10
    ) {
      s.pushToast('Water is spotless', 'No deep clean needed right now.', 'info');
      return false;
    }
    if (s.coins < WATER_CLEAN_COST) {
      s.pushToast('Not enough coins', `Need ${WATER_CLEAN_COST} coins for a deep clean.`, 'warning');
      return false;
    }
    audioEngine.playWaterClean();
    worldEffects.spawnBurst(0, 0.2, 0.4, 'teal', 18);
    const xpResult = applyXp(s.progress, 14);
    const curPh = s.conditions.ph ?? 7.05;
    set({
      coins: s.coins - WATER_CLEAN_COST + xpResult.coinBonus,
      conditions: {
        ...s.conditions,
        cleanliness: 100,
        ammonia: Math.max(0, s.conditions.ammonia * 0.2),
        nitrite: Math.max(0, nitrite * 0.25),
        nitrate: Math.max(0, nitrate * 0.3),
        ph: curPh + (7.05 - curPh) * 0.65,
        co2: Math.max(4, (s.conditions.co2 ?? 6) * 0.72),
        // Preserve most beneficial filter bacteria on careful deep clean
        cycleMaturity: Math.max(25, (s.conditions.cycleMaturity ?? 58) - 3),
        algae: Math.max(0, s.conditions.algae * 0.45),
        oxygen: Math.min(100, Math.max(s.conditions.oxygen, 95)),
      },
      fish: s.fish.map((f) => ({
        ...f,
        happiness: Math.min(100, f.happiness + 10),
        health: Math.min(100, f.health + 6),
      })),
      progress: {
        ...xpResult.next,
        totalCleanings: xpResult.next.totalCleanings + 1,
      },
      cleanBurstTick: s.cleanBurstTick + 1,
    });
    get().pushToast('Deep clean complete', 'NH₃, NO₂ & NO₃ cleared; pH buffered.', 'success');
    get().saveNow();
    return true;
  },

  waterChange: () => {
    const s = get();
    const nitrite = s.conditions.nitrite ?? 0;
    const nitrate = s.conditions.nitrate ?? 0;
    if (
      s.conditions.cleanliness >= 96 &&
      s.conditions.ammonia <= 8 &&
      nitrite <= 6 &&
      nitrate <= 16
    ) {
      s.pushToast('Water looks fresh', 'No partial change needed yet.', 'info');
      return false;
    }
    if (s.coins < WATER_CHANGE_COST) {
      s.pushToast('Not enough coins', `Need ${WATER_CHANGE_COST} coins for a water change.`, 'warning');
      return false;
    }
    audioEngine.playWaterClean();
    worldEffects.spawnBurst(-0.6, 0.4, 0.3, 'teal', 12);
    const xpResult = applyXp(s.progress, 9);
    const curPh = s.conditions.ph ?? 7.05;
    set({
      coins: s.coins - WATER_CHANGE_COST + xpResult.coinBonus,
      conditions: {
        ...s.conditions,
        cleanliness: Math.min(100, s.conditions.cleanliness + 28),
        ammonia: Math.max(0, s.conditions.ammonia * 0.65),
        nitrite: Math.max(0, nitrite * 0.65),
        nitrate: Math.max(0, nitrate * 0.65),
        ph: curPh + (7.08 - curPh) * 0.42,
        co2: Math.max(4.5, (s.conditions.co2 ?? 6) * 0.85),
        oxygen: Math.min(100, s.conditions.oxygen + 16),
      },
      fish: s.fish.map((f) => ({
        ...f,
        happiness: Math.min(100, f.happiness + 5),
        health: Math.min(100, f.health + 3),
      })),
      progress: {
        ...xpResult.next,
        totalCleanings: xpResult.next.totalCleanings + 1,
      },
      cleanBurstTick: s.cleanBurstTick + 1,
    });
    get().pushToast('30% Water Change', 'Toxins diluted 35% and carbonate buffer restored.', 'success');
    get().saveNow();
    return true;
  },

  scrubAlgae: () => {
    const s = get();
    if (s.conditions.algae < 8) {
      s.pushToast('Glass is clear', 'No algae film to scrub yet.', 'info');
      return false;
    }
    audioEngine.playScrub();
    haptics.tap();
    worldEffects.spawnBurst(0.2, 0.1, 1.3, 'teal', 14);
    const xpResult = applyXp(s.progress, 7);
    set({
      coins: s.coins + 4 + xpResult.coinBonus,
      conditions: {
        ...s.conditions,
        algae: 0,
        cleanliness: Math.min(100, s.conditions.cleanliness + 6),
      },
      progress: xpResult.next,
      cleanBurstTick: s.cleanBurstTick + 1,
    });
    get().pushToast('Glass scrubbed clean', '+4 coins · +7 XP sparkling finish!', 'success');
    get().saveNow();
    return true;
  },

  boostOxygen: () => {
    const s = get();
    audioEngine.playWaterClean();
    worldEffects.spawnBurst(2.6, -0.5, -0.6, 'teal', 16);
    set({
      conditions: {
        ...s.conditions,
        oxygen: Math.min(100, Math.max(96, s.conditions.oxygen + 28)),
        co2: Math.max(3, (s.conditions.co2 ?? 6) - 2.2),
      },
      cleanBurstTick: s.cleanBurstTick + 1,
    });
    get().pushToast('Oxygen boosted', 'Air stone rippling fresh bubbles & off-gassing CO₂.', 'success');
  },

  buyMedicine: () => {
    const s = get();
    if (s.coins < MEDICINE_PACK_COST) {
      s.pushToast('Not enough coins', `Need ${MEDICINE_PACK_COST} coins for medicine.`, 'warning');
      return false;
    }
    audioEngine.playClick();
    set({
      coins: s.coins - MEDICINE_PACK_COST,
      medicineCount: s.medicineCount + MEDICINE_PACK_SIZE,
    });
    get().pushToast(`+${MEDICINE_PACK_SIZE} Remedy Bottles`, 'Ready to cure sick fish.', 'success');
    get().saveNow();
    return true;
  },

  treatFish: (fishId) => {
    const s = get();
    const target = s.fish.find((f) => f.id === fishId);
    if (!target) return false;
    if (s.medicineCount < 1) {
      s.pushToast('No medicine left', `Buy a pack in Care (${MEDICINE_PACK_COST} coins).`, 'warning');
      return false;
    }
    const isSick = target.ailment && target.ailment !== 'none';
    if (!isSick && target.health >= 85) {
      s.pushToast(`${target.nickname} is healthy`, 'Save medicine for when a fish needs care.', 'info');
      return false;
    }
    audioEngine.playDiscovery();
    haptics.success();
    const pos = worldEffects.fishPositions.get(fishId);
    if (pos) {
      worldEffects.spawnBurst(pos.x, pos.y + 0.16, pos.z, 'gold', 10);
    }
    const xpResult = applyXp(s.progress, 12);
    set({
      medicineCount: s.medicineCount - 1,
      coins: s.coins + xpResult.coinBonus,
      fish: s.fish.map((f) =>
        f.id === fishId
          ? {
              ...f,
              ailment: 'none',
              ailmentSeverity: 0,
              health: Math.min(100, f.health + 34),
              happiness: Math.min(100, f.happiness + 18),
            }
          : f
      ),
      progress: xpResult.next,
    });
    get().pushToast(`${target.nickname} treated`, 'Feeling much stronger already (+12 XP).', 'success');
    get().saveNow();
    return true;
  },

  treatTank: () => {
    const s = get();
    const sickList = s.fish.filter((f) => (f.ailment && f.ailment !== 'none') || f.health < 55);
    if (sickList.length === 0) {
      s.pushToast('All fish look healthy', 'No tank treatment needed right now.', 'info');
      return false;
    }
    const cost = sickList.length === 1 ? 1 : 2;
    if (s.medicineCount < cost) {
      s.pushToast('Need more medicine', `Requires ${cost} remedy bottle${cost > 1 ? 's' : ''}.`, 'warning');
      return false;
    }
    audioEngine.playDiscovery();
    worldEffects.spawnBurst(0, 0.15, 0, 'gold', 18);
    const xpResult = applyXp(s.progress, 18);
    set({
      medicineCount: s.medicineCount - cost,
      coins: s.coins + xpResult.coinBonus,
      fish: s.fish.map((f) =>
        (f.ailment && f.ailment !== 'none') || f.health < 55
          ? {
              ...f,
              ailment: 'none',
              ailmentSeverity: 0,
              health: Math.min(100, f.health + 34),
              happiness: Math.min(100, f.happiness + 18),
            }
          : f
      ),
      progress: xpResult.next,
    });
    get().pushToast('Tank medicated', `Treated ${sickList.length} fish with soothing remedy.`, 'success');
    get().saveNow();
    return true;
  },

  dismissAwaySummary: () => {
    audioEngine.playClick();
    set({ awaySummary: null });
  },

  claimRescueFish: () => {
    const s = get();
    if (s.fish.length > 0) return false;
    const rescue = makeFishInstance('guppy', 180);
    rescue.nickname = 'Hopeful';
    audioEngine.playDiscovery();
    set({
      fish: [rescue],
      conditions: {
        ...s.conditions,
        cleanliness: Math.max(s.conditions.cleanliness, 88),
        ammonia: Math.min(s.conditions.ammonia, 12),
        oxygen: Math.max(s.conditions.oxygen, 90),
      },
      selectedFishId: rescue.id,
    });
    get().pushToast('Adopted rescue Guppy', 'Water refreshed for a fresh start.', 'success');
    get().saveNow();
    return true;
  },

  setTargetTemperature: (temp) => {
    const clamped = Math.max(18, Math.min(30, Math.round(temp * 2) / 2));
    set((s) => ({
      conditions: { ...s.conditions, targetTemperature: clamped },
    }));
  },

  upgradeCapacity: () => {
    const s = get();
    if (s.conditions.capacity >= 28) {
      s.pushToast('Maximum tank size', 'Your aquarium is already fully upgraded.', 'info');
      return false;
    }
    if (s.coins < CAPACITY_UPGRADE_COST) {
      s.pushToast('Not enough coins', `Need ${CAPACITY_UPGRADE_COST} coins to upgrade.`, 'warning');
      return false;
    }
    audioEngine.playDiscovery();
    const nextCap = Math.min(28, s.conditions.capacity + CAPACITY_UPGRADE_STEP);
    set({
      coins: s.coins - CAPACITY_UPGRADE_COST,
      conditions: { ...s.conditions, capacity: nextCap },
    });
    s.pushToast('Tank expanded', `Capacity increased to ${nextCap} units.`, 'success');
    get().saveNow();
    return true;
  },

  buyUpgrade: (upgradeId) => {
    const s = get();
    const def = TANK_UPGRADES.find((u) => u.id === upgradeId);
    if (!def) return false;
    if (s.ownedUpgrades.includes(upgradeId)) return false;
    if (s.progress.level < def.unlockLevel) {
      s.pushToast(`${def.name} locked`, `Reach Level ${def.unlockLevel} to unlock.`, 'warning');
      return false;
    }
    if (s.coins < def.price) {
      s.pushToast('Not enough coins', `Need ${def.price} coins.`, 'warning');
      return false;
    }
    audioEngine.playDiscovery();
    const xpResult = applyXp(s.progress, 25);
    set({
      coins: s.coins - def.price + xpResult.coinBonus,
      ownedUpgrades: [...s.ownedUpgrades, upgradeId],
      progress: xpResult.next,
    });
    s.pushToast(`Installed ${def.name}`, def.effectLabel, 'success');
    get().saveNow();
    return true;
  },

  collectBonusPearl: (coinsEarned) => {
    const s = get();
    audioEngine.playPearlPop();
    haptics.success();
    const xpResult = applyXp(s.progress, 8);
    set({
      coins: s.coins + coinsEarned + xpResult.coinBonus,
      progress: {
        ...xpResult.next,
        totalPearlsPopped: xpResult.next.totalPearlsPopped + 1,
      },
    });
    s.pushToast(`Pearl popped`, `+${coinsEarned} bonus coins · +8 XP`, 'discovery');
    if (xpResult.leveledUp) {
      get().pushToast(
        `Level ${xpResult.newLevel} reached`,
        `+${xpResult.coinBonus} coins bonus reward!`,
        'discovery'
      );
    }
  },

  claimGoalReward: (goalId) => {
    const s = get();
    const goal = GAME_GOALS.find((g) => g.id === goalId);
    if (!goal) return false;
    if (s.progress.claimedGoalIds.includes(goalId)) return false;
    if (computeGoalCurrent(goalId, s) < goal.target) return false;

    audioEngine.playDiscovery();
    const nextInv = goal.rewardFood
      ? { ...s.foodInventory, flakes: s.foodInventory.flakes + goal.rewardFood }
      : s.foodInventory;

    const xpResult = applyXp(
      {
        ...s.progress,
        claimedGoalIds: [...s.progress.claimedGoalIds, goalId],
      },
      goal.rewardXp
    );

    set({
      coins: s.coins + goal.rewardCoins + xpResult.coinBonus,
      foodInventory: nextInv,
      foodCount: sumFood(nextInv),
      progress: xpResult.next,
    });
    s.pushToast(
      `Goal complete: ${goal.title}`,
      `+${goal.rewardCoins} coins · +${goal.rewardXp} XP${
        goal.rewardFood ? ` · +${goal.rewardFood} flakes` : ''
      }`,
      'discovery'
    );
    get().saveNow();
    return true;
  },

  claimDailyReward: () => {
    const s = get();
    if (!canClaimDailyReward(s.progress)) {
      s.pushToast('Already claimed today', 'Come back tomorrow for another gift.', 'info');
      return false;
    }
    const nextStreak = s.progress.dailyStreak + 1;
    const reward = getDailyRewardAmount(nextStreak);
    audioEngine.playDiscovery();
    const nextInv = {
      ...s.foodInventory,
      flakes: s.foodInventory.flakes + reward.food,
      shrimp: s.foodInventory.shrimp + 2,
    };
    set({
      coins: s.coins + reward.coins,
      foodInventory: nextInv,
      foodCount: sumFood(nextInv),
      progress: {
        ...s.progress,
        lastDailyRewardDate: getTodayKey(),
        dailyStreak: nextStreak,
      },
    });
    s.pushToast(
      `Daily reward claimed`,
      `+${reward.coins} coins · +${reward.food} flakes · +2 shrimp treats`,
      'discovery'
    );
    get().saveNow();
    return true;
  },

  selectDecoration: (id) => {
    if (id) audioEngine.playClick();
    set({
      selectedDecorationId: id,
      selectedFishId: id ? null : get().selectedFishId,
    });
  },

  rotatePlacedDecoration: (id) => {
    audioEngine.playClick();
    set((s) => ({
      decorations: s.decorations.map((d) =>
        d.id === id ? { ...d, rotationY: d.rotationY + Math.PI / 4 } : d
      ),
    }));
    get().saveNow();
  },

  startPlacingDecoration: (typeId) => {
    const s = get();
    const def = DECORATION_MAP[typeId];
    if (!def) return;
    if (s.progress.level < def.unlockLevel) {
      s.pushToast(`${def.name} locked`, `Reach Level ${def.unlockLevel} to unlock.`, 'warning');
      return;
    }
    if (s.coins < def.price) {
      s.pushToast('Not enough coins', `Need ${def.price} coins for ${def.name}.`, 'warning');
      return;
    }
    audioEngine.playClick();
    set({
      interactionMode: 'decorate',
      placingDecorationType: typeId,
      movingDecorationId: null,
      selectedDecorationId: null,
      placingRotation: 0,
      activePanel: 'none',
    });
  },

  startMovingDecoration: (id) => {
    const s = get();
    const dec = s.decorations.find((d) => d.id === id);
    if (!dec) return;
    audioEngine.playClick();
    set({
      interactionMode: 'decorate',
      placingDecorationType: dec.typeId,
      movingDecorationId: id,
      selectedDecorationId: null,
      placingRotation: dec.rotationY,
      activePanel: 'none',
    });
  },

  rotatePlacement: () => {
    audioEngine.playClick();
    set((s) => ({ placingRotation: s.placingRotation + Math.PI / 4 }));
  },

  cancelPlacement: () => {
    set({
      placingDecorationType: null,
      movingDecorationId: null,
      interactionMode: 'inspect',
    });
  },

  confirmPlacement: (x, z) => {
    const s = get();
    if (!s.placingDecorationType) return false;
    const def = DECORATION_MAP[s.placingDecorationType];
    if (!def) return false;

    const clamped = clampPlacementPosition(x, z, def.footprintRadius);
    const hasCollision = s.decorations.some((other) => {
      if (other.id === s.movingDecorationId) return false;
      const otherDef = DECORATION_MAP[other.typeId];
      if (!otherDef) return false;
      const minDist = (def.footprintRadius + otherDef.footprintRadius) * 0.56;
      const d = Math.hypot(clamped.x - other.x, clamped.z - other.z);
      return d < minDist;
    });

    if (hasCollision) {
      s.pushToast('Space occupied', 'Pick an open spot on the sand.', 'warning');
      return false;
    }

    if (s.movingDecorationId) {
      audioEngine.playClick();
      set({
        decorations: s.decorations.map((d) =>
          d.id === s.movingDecorationId
            ? { ...d, x: clamped.x, z: clamped.z, rotationY: s.placingRotation }
            : d
        ),
        movingDecorationId: null,
        placingDecorationType: null,
        interactionMode: 'inspect',
      });
      s.pushToast('Decoration moved', `${def.name} placed.`, 'success');
      get().saveNow();
      return true;
    }

    if (s.coins < def.price) {
      s.pushToast('Not enough coins', `Need ${def.price} coins.`, 'warning');
      return false;
    }

    const newDec: PlacedDecoration = {
      id: `dec_${Date.now()}_${entityCounter++}`,
      typeId: def.id,
      x: clamped.x,
      z: clamped.z,
      rotationY: s.placingRotation,
      scale: 0.94 + Math.random() * 0.14,
    };

    const isLight = def.category === 'lights';
    const xpResult = applyXp(
      {
        ...s.progress,
        totalDecorPlaced: s.progress.totalDecorPlaced + 1,
        totalLightsPlaced: s.progress.totalLightsPlaced + (isLight ? 1 : 0),
      },
      isLight ? 18 : 12
    );
    audioEngine.playClick();
    worldEffects.spawnBurst(clamped.x, -1.0, clamped.z, 'teal', 10);
    set({
      coins: s.coins - def.price + xpResult.coinBonus,
      decorations: [...s.decorations, newDec],
      progress: xpResult.next,
      placingDecorationType: null,
      interactionMode: 'inspect',
    });
    get().pushToast(`Placed ${def.name}`, 'Your fish enjoy the fresh aquascape.', 'success');
    get().saveNow();
    return true;
  },

  removeDecoration: (id) => {
    const s = get();
    const dec = s.decorations.find((d) => d.id === id);
    if (!dec) return;
    const def = DECORATION_MAP[dec.typeId];
    const refund = Math.floor((def?.price ?? 0) * 0.6);
    audioEngine.playClick();
    set({
      decorations: s.decorations.filter((d) => d.id !== id),
      coins: s.coins + refund,
      selectedDecorationId: s.selectedDecorationId === id ? null : s.selectedDecorationId,
    });
    s.pushToast(`Removed ${def?.name ?? 'item'}`, `Refunded +${refund} coins.`, 'info');
    get().saveNow();
  },

  selectOrBuySubstrate: (substrateId) => {
    const s = get();
    const def = SUBSTRATE_MAP[substrateId];
    if (!def) return false;
    if (s.ownedSubstrates.includes(substrateId)) {
      audioEngine.playClick();
      set({ conditions: { ...s.conditions, substrateId } });
      s.pushToast('Substrate changed', def.name, 'info');
      get().saveNow();
      return true;
    }
    if (s.coins < def.price) {
      s.pushToast('Not enough coins', `Need ${def.price} coins for ${def.name}.`, 'warning');
      return false;
    }
    audioEngine.playWaterClean();
    set({
      coins: s.coins - def.price,
      ownedSubstrates: [...s.ownedSubstrates, substrateId],
      conditions: { ...s.conditions, substrateId },
    });
    s.pushToast(`Unlocked ${def.name}`, 'Applied to the aquarium floor.', 'success');
    get().saveNow();
    return true;
  },

  selectOrBuyStyle: (category, styleId, price, name) => {
    const s = get();
    const alreadyOwned = s.ownedStyles.includes(styleId);
    const applyLiveSideEffects = () => {
      if (category === 'tankSize') {
        const sizeDef = TANK_SIZE_MAP[styleId as keyof typeof TANK_SIZE_MAP];
        if (sizeDef) {
          setLiveTankDimensions(sizeDef.width, sizeDef.depth);
          const reclamped = s.decorations.map((d) => {
            const def = DECORATION_MAP[d.typeId];
            const clamped = clampPlacementPosition(d.x, d.z, def?.footprintRadius ?? 0.45);
            return { ...d, x: clamped.x, z: clamped.z };
          });
          return {
            decorations: reclamped,
            conditions: {
              ...s.conditions,
              capacity: Math.max(s.conditions.capacity, sizeDef.capacity),
            },
          };
        }
      }
      if (category === 'terrainPreset') {
        setLiveTerrainPreset(styleId as CustomizationState['terrainPreset']);
        resetTerrainOffsets();
        return { terrainVersion: s.terrainVersion + 1 };
      }
      return {};
    };

    if (alreadyOwned) {
      if (s.customization[category] === styleId) return true;
      audioEngine.playClick();
      const extra = applyLiveSideEffects();
      set({
        ...extra,
        customization: { ...s.customization, [category]: styleId },
        progress: {
          ...s.progress,
          totalCustomizations: s.progress.totalCustomizations + 1,
        },
      });
      s.pushToast(
        category === 'tankSize'
          ? 'Tank size updated'
          : category === 'terrainPreset'
          ? 'Terrain sculpted'
          : 'Tank restyled',
        name,
        'info'
      );
      get().saveNow();
      return true;
    }
    if (s.coins < price) {
      s.pushToast('Not enough coins', `Need ${price} coins for ${name}.`, 'warning');
      return false;
    }
    audioEngine.playDiscovery();
    const extra = applyLiveSideEffects();
    const xpResult = applyXp(
      {
        ...s.progress,
        totalCustomizations: s.progress.totalCustomizations + 1,
      },
      16
    );
    set({
      ...extra,
      coins: s.coins - price + xpResult.coinBonus,
      ownedStyles: [...s.ownedStyles, styleId],
      customization: { ...s.customization, [category]: styleId },
      progress: xpResult.next,
    });
    s.pushToast(`Unlocked ${name}`, 'Applied to your aquarium.', 'success');
    get().saveNow();
    return true;
  },

  stepSimulation: (dtSeconds) => {
    const s = get();
    const scaledDt = dtSeconds * s.settings.gameSpeed;
    const decayedFood = feedingSystem.consumeDecayedCount();
    const { conditions, fish, lostFish, newlySickFish } = stepAquariumConditions(
      s.conditions,
      s.fish,
      s.decorations,
      s.ownedUpgrades,
      scaledDt,
      s.settings.timeOfDay,
      decayedFood,
      s.customization.lampStyle
    );
    incomeAccumulator += calculatePassiveIncome(fish, scaledDt);
    let addedCoins = 0;
    if (incomeAccumulator >= 1) {
      addedCoins = Math.floor(incomeAccumulator);
      incomeAccumulator -= addedCoins;
    }

    const lostIds = new Set(lostFish.map((lf) => lf.id));
    set({
      conditions,
      fish,
      coins: s.coins + addedCoins,
      memorial: lostFish.length > 0 ? [...lostFish, ...s.memorial].slice(0, 12) : s.memorial,
      selectedFishId: s.selectedFishId && lostIds.has(s.selectedFishId) ? null : s.selectedFishId,
      followFishId: s.followFishId && lostIds.has(s.followFishId) ? null : s.followFishId,
    });

    const now = Date.now();
    const notifyCfg = s.settings.notifications ?? DEFAULT_NOTIFICATIONS;
    const notifyBoth = (title: string, body: string) => {
      if (!notifyCfg.enabled) return;
      get().pushToast(title, body, 'warning');
      if (notifyCfg.desktopNotifications) {
        sendBrowserNotification(`Fish Out · ${title}`, body);
      }
    };

    if (lostFish.length > 0) {
      audioEngine.playAlert();
      haptics.warn();
      const first = lostFish[0];
      if (notifyCfg.enabled && notifyCfg.healthAlerts) {
        notifyBoth(
          `${first.nickname} passed away`,
          `${first.cause}. Check Care panel to protect your tank.`
        );
      }
      get().saveNow();
    } else if (newlySickFish.length > 0) {
      audioEngine.playAlert();
      haptics.warn();
      const sf = newlySickFish[0];
      const info = getAilmentInfo(sf.ailment);
      if (notifyCfg.enabled && notifyCfg.healthAlerts) {
        notifyBoth(
          `${sf.nickname} fell ill: ${info?.label ?? 'Unwell'}`,
          info?.hint ?? 'Inspect and treat with medicine.'
        );
      }
    } else if (notifyCfg.enabled && now - lastWarnToastAt > 48000) {
      if (notifyCfg.waterAlerts && conditions.ammonia >= 68) {
        lastWarnToastAt = now;
        audioEngine.playAlert();
        notifyBoth('Ammonia spike', 'Do a Water Change in Care before fish get sick.');
      } else if (notifyCfg.waterAlerts && (conditions.nitrite ?? 0) >= 55) {
        lastWarnToastAt = now;
        audioEngine.playAlert();
        notifyBoth('Nitrite spike', 'Do a 30% water change to protect your school.');
      } else if (notifyCfg.waterAlerts && conditions.oxygen <= 32) {
        lastWarnToastAt = now;
        audioEngine.playAlert();
        notifyBoth('Oxygen critically low', 'Boost O₂ in the Care panel right away.');
      } else if (
        notifyCfg.feedingReminders &&
        fish.some((f) => f.hunger >= 82)
      ) {
        lastWarnToastAt = now;
        notifyBoth('Feeding reminder', 'Your fish are getting hungry — drop some flakes!');
      }
    }
  },

  updateSettings: (partial) => {
    if (typeof partial.sfxEnabled === 'boolean') {
      audioEngine.setSfxEnabled(partial.sfxEnabled);
    }
    set((s) => ({ settings: { ...s.settings, ...partial } }));
    get().saveNow();
  },

  toggleMute: () => {
    const nextMuted = !get().settings.muted;
    audioEngine.setMuted(nextMuted);
    if (!nextMuted) audioEngine.playClick();
    set((s) => ({ settings: { ...s.settings, muted: nextMuted } }));
  },

  saveNow: () => {
    const state = get();
    const ok = saveGameState(extractPersisted(state));
    if (ok) {
      set({ lastSavedAt: Date.now() });
    }
  },

  resetGame: () => {
    clearGameState();
    worldEffects.clear();
    feedingSystem.clear();
    const fresh = createDefaultState();
    const sizeDef = TANK_SIZE_MAP[fresh.customization.tankSize];
    setLiveTankDimensions(sizeDef.width, sizeDef.depth);
    setLiveTerrainPreset(fresh.customization.terrainPreset);
    resetTerrainOffsets();
    audioEngine.playClick();
    set({
      ...fresh,
      terrainVersion: get().terrainVersion + 1,
      interactionMode: 'inspect',
      activePanel: 'none',
      selectedFishId: null,
      followFishId: null,
      selectedFoodType: 'flakes',
      placingDecorationType: null,
      movingDecorationId: null,
      discoveryCelebration: null,
      awaySummary: null,
      lastSavedAt: Date.now(),
    });
    get().pushToast('Aquarium reset', 'A fresh tank is ready for you.', 'info');
  },
}));
