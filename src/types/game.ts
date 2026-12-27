export type FishSpeciesId =
  | 'guppy'
  | 'neon_tetra'
  | 'cardinal_tetra'
  | 'goldfish'
  | 'black_moor'
  | 'betta'
  | 'corydoras'
  | 'kuhli_loach'
  | 'harlequin_rasbora'
  | 'pearl_danio'
  | 'dwarf_gourami'
  | 'blue_ram'
  | 'angelfish'
  | 'discus';

export type SwimZone = 'top' | 'middle' | 'bottom' | 'all';

export type GrowthStage = 'Juvenile' | 'Young' | 'Adult' | 'Mature';

export type FishRarity = 'Common' | 'Uncommon' | 'Rare' | 'Prize';

export type FishAilment = 'none' | 'stress' | 'ich' | 'fin_rot';

export interface FishSpecies {
  id: FishSpeciesId;
  name: string;
  scientificName: string;
  description: string;
  price: number;
  rarity: FishRarity;
  unlockLevel: number;
  preferredZone: SwimZone;
  schooling: boolean;
  baseSpeed: number;
  baseScale: number;
  idealTempMin: number;
  idealTempMax: number;
  compatibilityNote: string;
  incompatibleWith: FishSpeciesId[];
  cautionWith: FishSpeciesId[];
  primaryColor: string;
  secondaryColor: string;
  finColor: string;
  accentColor: string;
  stripeStyle:
    | 'solid'
    | 'neon'
    | 'cardinal'
    | 'calico'
    | 'moor'
    | 'wedge'
    | 'pearl'
    | 'striped'
    | 'loach'
    | 'ram'
    | 'bars'
    | 'discus'
    | 'speckled'
    | 'fan';
  capacityCost: number;
  passiveIncomePerMin: number;
}

export interface FishInstance {
  id: string;
  speciesId: FishSpeciesId;
  nickname: string;
  ageSeconds: number;
  growthStage: GrowthStage;
  hunger: number;
  health: number;
  happiness: number;
  personality: number;
  hueShift: number;
  purchasedAt: number;
  ailment?: FishAilment;
  ailmentSeverity?: number;
}

export type DecorationCategory = 'plants' | 'rocks' | 'wood' | 'caves' | 'lights';

export type DecorationTypeId =
  | 'amazon_sword'
  | 'vallisneria'
  | 'anubias_cluster'
  | 'java_fern'
  | 'red_ludwigia'
  | 'river_boulder'
  | 'seiryu_spire'
  | 'amber_pebbles'
  | 'moss_ball'
  | 'spider_driftwood'
  | 'bonsai_driftwood'
  | 'arch_cave'
  | 'slate_shelter'
  | 'sunken_amphora'
  | 'amber_spot'
  | 'moon_glow_orb'
  | 'coral_lantern'
  | 'bubble_led_bar';

export interface DecorationDefinition {
  id: DecorationTypeId;
  name: string;
  category: DecorationCategory;
  description: string;
  price: number;
  footprintRadius: number;
  height: number;
  unlockLevel: number;
  happinessBonus: number;
  sways?: boolean;
  lightColor?: string;
  lightIntensity?: number;
}

export interface PlacedDecoration {
  id: string;
  typeId: DecorationTypeId;
  x: number;
  z: number;
  rotationY: number;
  scale: number;
}

export type SubstrateId = 'river_sand' | 'basalt_gravel' | 'pearl_quartz' | 'terracotta_soil';

export interface SubstrateDefinition {
  id: SubstrateId;
  name: string;
  description: string;
  price: number;
  baseColor: string;
  grainColorA: string;
  grainColorB: string;
  roughness: number;
}

export type TankFrameStyle = 'rimless' | 'matte_black' | 'brushed_brass' | 'walnut_trim';
export type StandFinishId = 'natural_oak' | 'dark_walnut' | 'ash_white' | 'sage_cabinet';
export type BackdropThemeId = 'classic_teal' | 'mist_grey' | 'deep_ocean' | 'botanical_slate';
export type OverheadLampStyle = 'daylight_bar' | 'warm_pendant' | 'planted_spectrum' | 'lunar_blue';
export type RoomThemeId =
  | 'sunlit_studio'
  | 'kyoto_tea'
  | 'loft_library'
  | 'conservatory'
  | 'coastal_loft';

export type RoomCatId = 'ginger' | 'tuxedo' | 'cream' | 'calico' | 'none';
export type RoomPropsId =
  | 'cozy_desk'
  | 'collector'
  | 'botanical'
  | 'zen_corner'
  | 'atelier'
  | 'minimal';
export type TankSizeId = 'standard' | 'wide' | 'grand' | 'panorama';
export type TerrainPresetId =
  | 'gentle_slope'
  | 'valley_path'
  | 'twin_peaks'
  | 'island_mound'
  | 'terraced_canyon'
  | 'flat_minimal';
export type PebbleStyleId =
  | 'mixed_river'
  | 'obsidian_chips'
  | 'white_quartz'
  | 'amber_agate'
  | 'mossy_cobbles'
  | 'none';
export type CatToysId = 'basic_yarn' | 'scratch_tower' | 'feather_playset' | 'luxury_catio';

export type SoundscapeId =
  | 'cozy_piano'
  | 'lofi_rain'
  | 'zen_harp'
  | 'ocean_waves'
  | 'aquarium'
  | 'wind_chimes';

export interface CustomizationState {
  frameStyle: TankFrameStyle;
  standFinish: StandFinishId;
  backdropTheme: BackdropThemeId;
  lampStyle: OverheadLampStyle;
  roomTheme: RoomThemeId;
  roomCat: RoomCatId;
  roomProps: RoomPropsId;
  tankSize: TankSizeId;
  terrainPreset: TerrainPresetId;
  pebbleStyle: PebbleStyleId;
  catToys: CatToysId;
}

export interface CustomizationOption<T extends string> {
  id: T;
  name: string;
  description: string;
  price: number;
  swatch: string;
}

export type FoodTypeId = 'flakes' | 'wafers' | 'shrimp';

export interface FoodTypeDefinition {
  id: FoodTypeId;
  name: string;
  description: string;
  packPrice: number;
  packSize: number;
  hungerRestore: number;
  happinessBonus: number;
  healthBonus: number;
  xpBonus: number;
  sinkSpeed: number;
  color: string;
  scale: number;
}

export type UpgradeId = 'bio_filter' | 'quiet_aerator' | 'studio_lamp';

export interface TankUpgradeDefinition {
  id: UpgradeId;
  name: string;
  description: string;
  effectLabel: string;
  price: number;
  unlockLevel: number;
}

export type LightingMood = 'dawn' | 'daylight' | 'golden' | 'moonlight';

export type CameraPreset = 'front' | 'closeup' | 'top' | 'studio';

export type GameGoalId =
  | 'feed_5'
  | 'feed_15'
  | 'pet_3'
  | 'clean_once'
  | 'place_decor_2'
  | 'place_light'
  | 'customize_tank'
  | 'own_6_fish'
  | 'discover_5'
  | 'discover_10'
  | 'discover_14'
  | 'pop_pearl_2'
  | 'try_mood'
  | 'buy_upgrade'
  | 'reach_lv3';

export interface GameGoalDefinition {
  id: GameGoalId;
  title: string;
  description: string;
  target: number;
  rewardCoins: number;
  rewardXp: number;
  rewardFood?: number;
}

export interface TankConditions {
  cleanliness: number;
  ammonia: number;
  oxygen: number;
  algae: number;
  temperature: number;
  targetTemperature: number;
  capacity: number;
  substrateId: SubstrateId;
  /** Nitrite (NO₂⁻) scaled 0..100 — intermediate toxin in the nitrogen cycle */
  nitrite?: number;
  /** Nitrate (NO₃⁻) scaled 0..100 — end product absorbed by live plants & water changes */
  nitrate?: number;
  /** Acidity/alkalinity balance (6.0..8.5, neutral ~7.0) */
  ph?: number;
  /** Dissolved CO₂ in ppm (0..40) consumed by daylight photosynthesis */
  co2?: number;
  /** Beneficial nitrifying bacteria colony maturity (0..100%) */
  cycleMaturity?: number;
}

export interface LostFishRecord {
  id: string;
  nickname: string;
  speciesId: FishSpeciesId;
  cause: string;
  lostAt: number;
  ageSeconds: number;
}

export interface AwaySummary {
  elapsedMinutes: number;
  coinsEarned: number;
  cleanlinessDrop: number;
  ammoniaRise: number;
  oxygenDrop: number;
  algaeRise: number;
  sickFishNames: string[];
  lostFish: LostFishRecord[];
}

export interface TankHealthAlert {
  severity: 'warn' | 'critical';
  label: string;
}

export interface PlayerProgress {
  level: number;
  xp: number;
  xpToNext: number;
  discoveredSpecies: FishSpeciesId[];
  speciesCounts: Partial<Record<FishSpeciesId, number>>;
  totalFeedings: number;
  totalCleanings: number;
  totalPets: number;
  totalDecorPlaced: number;
  totalLightsPlaced: number;
  totalCustomizations: number;
  totalPearlsPopped: number;
  moodChanges: number;
  claimedGoalIds: GameGoalId[];
  lastDailyRewardDate: string | null;
  dailyStreak: number;
}

export interface NotificationSettings {
  enabled: boolean;
  waterAlerts: boolean;
  feedingReminders: boolean;
  healthAlerts: boolean;
  dailyRewardReminders: boolean;
  desktopNotifications: boolean;
}

export interface GameSettings {
  muted: boolean;
  sfxEnabled?: boolean;
  soundscape: SoundscapeId;
  lowQuality: boolean;
  showBubbles: boolean;
  lightingMood: LightingMood;
  autoDayNight: boolean;
  timeOfDay: number; // 0..24 continuous hours
  gameSpeed: 1 | 2 | 4;
  notifications?: NotificationSettings;
}

export type TerrainBrushMode = 'raise' | 'lower' | 'smooth' | 'flatten';

export type InteractionMode = 'inspect' | 'feed' | 'decorate' | 'arrange' | 'sculpt';

export type ActivePanel =
  | 'none'
  | 'fish_shop'
  | 'decor_shop'
  | 'care'
  | 'collection'
  | 'goals'
  | 'settings';

export interface ToastMessage {
  id: number;
  title: string;
  subtitle?: string;
  tone: 'info' | 'success' | 'discovery' | 'warning';
}

export interface PersistedGameState {
  version: number;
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
  customTerrain?: number[];
  conditions: TankConditions;
  progress: PlayerProgress;
  settings: GameSettings;
  savedAt: number;
}
