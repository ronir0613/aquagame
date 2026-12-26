import type {
  BackdropThemeId,
  CatToysId,
  CustomizationOption,
  DecorationDefinition,
  DecorationTypeId,
  OverheadLampStyle,
  PebbleStyleId,
  RoomCatId,
  RoomPropsId,
  RoomThemeId,
  SoundscapeId,
  StandFinishId,
  SubstrateDefinition,
  SubstrateId,
  TankFrameStyle,
  TankSizeId,
  TerrainPresetId,
} from '../types/game';

export const DECORATIONS: DecorationDefinition[] = [
  // Plants
  {
    id: 'amazon_sword',
    name: 'Amazon Sword',
    category: 'plants',
    description: 'Lush rosette of broad emerald leaves that offers calm shade and resting shelter.',
    price: 45,
    footprintRadius: 0.52,
    height: 1.55,
    unlockLevel: 1,
    happinessBonus: 3,
    sways: true,
  },
  {
    id: 'vallisneria',
    name: 'Vallisneria',
    category: 'plants',
    description: 'Tall ribbons of fresh meadow grass swaying gracefully along the back glass.',
    price: 35,
    footprintRadius: 0.42,
    height: 2.25,
    unlockLevel: 1,
    happinessBonus: 2,
    sways: true,
  },
  {
    id: 'anubias_cluster',
    name: 'Anubias Stone',
    category: 'plants',
    description: 'Compact waxy deep-green leaves anchored smoothly to a rounded river cobble.',
    price: 55,
    footprintRadius: 0.46,
    height: 0.72,
    unlockLevel: 1,
    happinessBonus: 3,
    sways: true,
  },
  {
    id: 'java_fern',
    name: 'Java Fern',
    category: 'plants',
    description: 'Arching rippled fronds in rich olive-green, beloved by shy swimmers.',
    price: 50,
    footprintRadius: 0.45,
    height: 1.15,
    unlockLevel: 2,
    happinessBonus: 3,
    sways: true,
  },
  {
    id: 'red_ludwigia',
    name: 'Red Ludwigia',
    category: 'plants',
    description: 'Warm sunset-crimson stem plant that adds striking focal color among greens.',
    price: 165,
    footprintRadius: 0.4,
    height: 1.75,
    unlockLevel: 2,
    happinessBonus: 4,
    sways: true,
  },

  // Rocks
  {
    id: 'river_boulder',
    name: 'River Boulder',
    category: 'rocks',
    description: 'Smooth weathered stone with soft moss nestled along its crown.',
    price: 30,
    footprintRadius: 0.58,
    height: 0.85,
    unlockLevel: 1,
    happinessBonus: 1,
  },
  {
    id: 'seiryu_spire',
    name: 'Seiryu Spire',
    category: 'rocks',
    description: 'Sculpted blue-grey limestone peak favored in minimalist nature aquascapes.',
    price: 185,
    footprintRadius: 0.62,
    height: 1.42,
    unlockLevel: 2,
    happinessBonus: 2,
  },
  {
    id: 'amber_pebbles',
    name: 'Amber Pebbles',
    category: 'rocks',
    description: 'A natural cluster of warm river-tumbled stones to soften open sand.',
    price: 25,
    footprintRadius: 0.42,
    height: 0.3,
    unlockLevel: 1,
    happinessBonus: 1,
  },
  {
    id: 'moss_ball',
    name: 'Marimo Moss Ball',
    category: 'rocks',
    description: 'Velvety spherical moss cushions that gently brighten the sandy floor.',
    price: 40,
    footprintRadius: 0.36,
    height: 0.34,
    unlockLevel: 1,
    happinessBonus: 2,
  },

  // Wood
  {
    id: 'spider_driftwood',
    name: 'Spider Driftwood',
    category: 'wood',
    description: 'Gnarled golden-walnut roots reaching across the midground with organic flow.',
    price: 175,
    footprintRadius: 0.85,
    height: 1.45,
    unlockLevel: 1,
    happinessBonus: 4,
  },
  {
    id: 'bonsai_driftwood',
    name: 'Bonsai Tree',
    category: 'wood',
    description: 'Artisanal twisted driftwood trunk crowned with lush tiered moss canopies.',
    price: 420,
    footprintRadius: 0.88,
    height: 1.65,
    unlockLevel: 2,
    happinessBonus: 6,
  },

  // Caves
  {
    id: 'arch_cave',
    name: 'Stone Arch Cave',
    category: 'caves',
    description: 'Hand-stacked riverstone archway forming a cozy sheltered swim-through.',
    price: 280,
    footprintRadius: 0.82,
    height: 1.05,
    unlockLevel: 2,
    happinessBonus: 5,
  },
  {
    id: 'slate_shelter',
    name: 'Slate Shelter',
    category: 'caves',
    description: 'Layered flat charcoal slate slabs creating a quiet cavern for resting corydoras.',
    price: 145,
    footprintRadius: 0.72,
    height: 0.72,
    unlockLevel: 1,
    happinessBonus: 4,
  },
  {
    id: 'sunken_amphora',
    name: 'Sunken Amphora',
    category: 'caves',
    description: 'A softly weathered terracotta vessel resting on its side for loaches to peek inside.',
    price: 215,
    footprintRadius: 0.66,
    height: 0.62,
    unlockLevel: 1,
    happinessBonus: 4,
  },

  // Underwater Lights!
  {
    id: 'amber_spot',
    name: 'Amber Spot Light',
    category: 'lights',
    description: 'Submersible bronze mini spotlight casting a warm golden pool at dusk and night.',
    price: 120,
    footprintRadius: 0.34,
    height: 0.38,
    unlockLevel: 1,
    happinessBonus: 3,
    lightColor: '#ffd485',
    lightIntensity: 1.9,
  },
  {
    id: 'moon_glow_orb',
    name: 'Moonstone Orb',
    category: 'lights',
    description: 'Frosted glass globe nestled on pebbles that softly radiates aqua moonlight.',
    price: 165,
    footprintRadius: 0.36,
    height: 0.42,
    unlockLevel: 1,
    happinessBonus: 4,
    lightColor: '#8ee6f5',
    lightIntensity: 2.1,
  },
  {
    id: 'coral_lantern',
    name: 'Lotus Lantern',
    category: 'lights',
    description: 'Botanical translucent lotus lamp emitting a cozy warm peach glow after sunset.',
    price: 265,
    footprintRadius: 0.42,
    height: 0.46,
    unlockLevel: 2,
    happinessBonus: 5,
    lightColor: '#ffb59c',
    lightIntensity: 2.0,
  },
  {
    id: 'bubble_led_bar',
    name: 'Reef Glow Bar',
    category: 'lights',
    description: 'Slim submerged LED strip that bathes rear plants in gentle sapphire shimmer.',
    price: 320,
    footprintRadius: 0.72,
    height: 0.2,
    unlockLevel: 2,
    happinessBonus: 5,
    lightColor: '#78b8ff',
    lightIntensity: 2.3,
  },
];

export const DECORATION_MAP: Record<DecorationTypeId, DecorationDefinition> = DECORATIONS.reduce(
  (acc, d) => {
    acc[d.id] = d;
    return acc;
  },
  {} as Record<DecorationTypeId, DecorationDefinition>
);

export const SUBSTRATES: SubstrateDefinition[] = [
  {
    id: 'river_sand',
    name: 'Golden River Sand',
    description: 'Warm sunlit silica sand that reflects gentle water caustics.',
    price: 0,
    baseColor: '#d2be96',
    grainColorA: '#e0cfa9',
    grainColorB: '#b89f74',
    roughness: 0.92,
  },
  {
    id: 'pearl_quartz',
    name: 'Pearl Quartz',
    description: 'Bright cool alabaster sand that makes vibrant fish colors pop.',
    price: 160,
    baseColor: '#dcd9ce',
    grainColorA: '#e9e6dc',
    grainColorB: '#c2bdb0',
    roughness: 0.86,
  },
  {
    id: 'basalt_gravel',
    name: 'Basalt Gravel',
    description: 'Rich volcanic slate substrate prized for lush green aquascapes.',
    price: 195,
    baseColor: '#565c5c',
    grainColorA: '#6c7372',
    grainColorB: '#3e4444',
    roughness: 0.9,
  },
  {
    id: 'terracotta_soil',
    name: 'Terracotta Aquasoil',
    description: 'Earthy warm clay granules reminiscent of sunlit forest riverbeds.',
    price: 240,
    baseColor: '#8d654d',
    grainColorA: '#a3785d',
    grainColorB: '#6e4c39',
    roughness: 0.95,
  },
];

export const SUBSTRATE_MAP: Record<SubstrateId, SubstrateDefinition> = SUBSTRATES.reduce(
  (acc, s) => {
    acc[s.id] = s;
    return acc;
  },
  {} as Record<SubstrateId, SubstrateDefinition>
);

export const FRAME_STYLES: CustomizationOption<TankFrameStyle>[] = [
  {
    id: 'rimless',
    name: 'Clear Rimless',
    description: 'Minimal mitered low-iron glass corners.',
    price: 0,
    swatch: '#c8e0de',
  },
  {
    id: 'matte_black',
    name: 'Matte Obsidian',
    description: 'Crisp architectural charcoal border.',
    price: 135,
    swatch: '#272c2e',
  },
  {
    id: 'brushed_brass',
    name: 'Brushed Brass',
    description: 'Warm gallery brass corner trim.',
    price: 240,
    swatch: '#b8914e',
  },
  {
    id: 'walnut_trim',
    name: 'Warm Walnut',
    description: 'Hand-rubbed timber framing.',
    price: 185,
    swatch: '#694932',
  },
];

export const STAND_FINISHES: CustomizationOption<StandFinishId>[] = [
  {
    id: 'natural_oak',
    name: 'Natural Oak',
    description: 'Sunlit honey oak credenza.',
    price: 0,
    swatch: '#a6835e',
  },
  {
    id: 'dark_walnut',
    name: 'Smoked Walnut',
    description: 'Deep espresso wood finish.',
    price: 165,
    swatch: '#4a3525',
  },
  {
    id: 'ash_white',
    name: 'Nordic Ash',
    description: 'Light pale matte ash cabinet.',
    price: 165,
    swatch: '#dbd6cb',
  },
  {
    id: 'sage_cabinet',
    name: 'Botanical Sage',
    description: 'Painted soft eucalyptus slate.',
    price: 195,
    swatch: '#5d7368',
  },
];

export const BACKDROP_THEMES: CustomizationOption<BackdropThemeId>[] = [
  {
    id: 'classic_teal',
    name: 'Lagoon Teal',
    description: 'Airy sunlit aquamarine depth.',
    price: 0,
    swatch: '#6baaa8',
  },
  {
    id: 'mist_grey',
    name: 'Studio Mist',
    description: 'Bright pale frosted glass.',
    price: 110,
    swatch: '#aebbb8',
  },
  {
    id: 'deep_ocean',
    name: 'Deep Indigo',
    description: 'Rich twilight cobalt contrast.',
    price: 165,
    swatch: '#2c4f6b',
  },
  {
    id: 'botanical_slate',
    name: 'Forest Slate',
    description: 'Moody mossy emerald tone.',
    price: 145,
    swatch: '#416354',
  },
];

export const OVERHEAD_LAMPS: CustomizationOption<OverheadLampStyle>[] = [
  {
    id: 'daylight_bar',
    name: 'Daylight Bar',
    description: 'Crisp anodized full-spectrum beam.',
    price: 0,
    swatch: '#fff7e0',
  },
  {
    id: 'warm_pendant',
    name: 'Warm Pendant',
    description: 'Cozy twin brass hanging domes.',
    price: 260,
    swatch: '#ffd796',
  },
  {
    id: 'planted_spectrum',
    name: 'Planted RGB',
    description: 'Vivid rose-cyan plant enhancer.',
    price: 340,
    swatch: '#f2c7eb',
  },
  {
    id: 'lunar_blue',
    name: 'Lunar Bar',
    description: 'Serene moonlit actinic tint.',
    price: 220,
    swatch: '#8ecbf5',
  },
];

export const ROOM_THEMES: CustomizationOption<RoomThemeId>[] = [
  {
    id: 'sunlit_studio',
    name: 'Sunlit Studio',
    description: 'Warm plaster wall, window light & oak shelf.',
    price: 0,
    swatch: '#e5dfd2',
  },
  {
    id: 'kyoto_tea',
    name: 'Kyoto Tea Room',
    description: 'Cedar shoji screens, tatami & bamboo vase.',
    price: 380,
    swatch: '#d9c8a9',
  },
  {
    id: 'coastal_loft',
    name: 'Coastal Loft',
    description: 'Whitewashed shiplap, driftwood & woven rug.',
    price: 420,
    swatch: '#c9d9de',
  },
  {
    id: 'loft_library',
    name: 'Loft Library',
    description: 'Walnut paneling, bookshelves & framed art.',
    price: 540,
    swatch: '#594232',
  },
  {
    id: 'conservatory',
    name: 'Greenhouse',
    description: 'Sage glass mullions, terracotta & ferns.',
    price: 640,
    swatch: '#6b8572',
  },
];

export const ROOM_CATS: CustomizationOption<RoomCatId>[] = [
  {
    id: 'ginger',
    name: 'Orange Tabby',
    description: 'Stylized 3D ginger tabby who meows & purrs when petted.',
    price: 0,
    swatch: '#d98a4e',
  },
  {
    id: 'tuxedo',
    name: 'Tuxedo Cat',
    description: 'Sleek black-and-white 3D cat perched beside your tank.',
    price: 220,
    swatch: '#2c3036',
  },
  {
    id: 'cream',
    name: 'Cream Ragdoll',
    description: 'Fluffy ivory-and-cocoa 3D ragdoll with bright blue eyes.',
    price: 360,
    swatch: '#efe5d1',
  },
  {
    id: 'calico',
    name: 'Calico Friend',
    description: 'Exclusive tricolor 3D calico watching every swimmer.',
    price: 520,
    swatch: '#d97a45',
  },
  {
    id: 'none',
    name: 'No Cat',
    description: 'Clear the cushion area for a minimalist room look.',
    price: 0,
    swatch: '#d4ccbe',
  },
];

export const CAT_TOYS: CustomizationOption<CatToysId>[] = [
  {
    id: 'basic_yarn',
    name: 'Yarn & Mouse',
    description: 'Woven coral yarn ball and wooden toy mouse on the perch.',
    price: 0,
    swatch: '#c96b54',
  },
  {
    id: 'scratch_tower',
    name: 'Scratch Post',
    description: 'Sisal-wrapped post with dangling bell ball. Click to bat!',
    price: 160,
    swatch: '#cbb38a',
  },
  {
    id: 'feather_playset',
    name: 'Feather Wand',
    description: 'Scratch post, spring feather teaser & striped catnip fish.',
    price: 260,
    swatch: '#4a9e95',
  },
  {
    id: 'luxury_catio',
    name: 'Deluxe Cat Tree',
    description: 'Multi-tier plush condo tower, cozy box & hanging toys.',
    price: 480,
    swatch: '#9c7858',
  },
];

export const ROOM_PROPS: CustomizationOption<RoomPropsId>[] = [
  {
    id: 'cozy_desk',
    name: 'Cozy Props',
    description: 'Tea mug, vintage books & warm brass table lamp.',
    price: 0,
    swatch: '#c29258',
  },
  {
    id: 'collector',
    name: 'Collector Set',
    description: 'Adds ceramic koi figurine, succulent & brass wind bell.',
    price: 280,
    swatch: '#4a7c73',
  },
  {
    id: 'botanical',
    name: 'Botanical Nook',
    description: 'Tall fiddle plant, hanging macrame pothos & watering can.',
    price: 360,
    swatch: '#54825c',
  },
  {
    id: 'zen_corner',
    name: 'Zen Sanctuary',
    description: 'Shoji lantern, floor cushions, ceramic bonsai & incense bowl.',
    price: 440,
    swatch: '#b89f78',
  },
  {
    id: 'atelier',
    name: 'Grand Atelier',
    description: 'Botanical diptych, glass terrarium dome, rug & floor lamp.',
    price: 580,
    swatch: '#6b4f3a',
  },
  {
    id: 'minimal',
    name: 'Minimalist',
    description: 'Keep the credenza and floor clean and open.',
    price: 0,
    swatch: '#d8d4cb',
  },
];

export const TANK_SIZES: Array<
  CustomizationOption<TankSizeId> & { width: number; depth: number; capacity: number; liters: number }
> = [
  {
    id: 'standard',
    name: '60L Classic',
    description: 'Balanced studio tank (12 fish capacity).',
    price: 0,
    swatch: '#8ec2bd',
    width: 8.4,
    depth: 3.8,
    capacity: 12,
    liters: 60,
  },
  {
    id: 'wide',
    name: '110L Gallery',
    description: 'Wider panoramic glass (20 fish capacity).',
    price: 320,
    swatch: '#5fa49e',
    width: 9.8,
    depth: 4.0,
    capacity: 20,
    liters: 110,
  },
  {
    id: 'grand',
    name: '180L Panorama',
    description: 'Expansive aquascape hall (30 fish capacity).',
    price: 680,
    swatch: '#3a7f7a',
    width: 11.2,
    depth: 4.2,
    capacity: 30,
    liters: 180,
  },
  {
    id: 'panorama',
    name: '260L Sanctuary',
    description: 'Grand flagship aquarium (42 fish capacity).',
    price: 1250,
    swatch: '#1d615c',
    width: 12.6,
    depth: 4.4,
    capacity: 42,
    liters: 260,
  },
];

export const TANK_SIZE_MAP: Record<TankSizeId, (typeof TANK_SIZES)[number]> = TANK_SIZES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<TankSizeId, (typeof TANK_SIZES)[number]>
);

export const TERRAIN_PRESETS: CustomizationOption<TerrainPresetId>[] = [
  {
    id: 'gentle_slope',
    name: 'River Slope',
    description: 'Soft rear bank sloping gently toward the front glass.',
    price: 0,
    swatch: '#cfc09e',
  },
  {
    id: 'flat_minimal',
    name: 'Minimal Flat',
    description: 'Clean level sand bed ideal for open schooling.',
    price: 60,
    swatch: '#dcd4be',
  },
  {
    id: 'valley_path',
    name: 'Valley Path',
    description: 'Dramatic side hills framing a winding center river trail.',
    price: 95,
    swatch: '#b8a07a',
  },
  {
    id: 'twin_peaks',
    name: 'Twin Dunes',
    description: 'Paired sculpted mounds creating cozy corner alcoves.',
    price: 140,
    swatch: '#c4ad86',
  },
  {
    id: 'island_mound',
    name: 'Center Island',
    description: 'Raised centerpiece dune ideal for bonsai & driftwood.',
    price: 185,
    swatch: '#a68c65',
  },
  {
    id: 'terraced_canyon',
    name: 'Step Terrace',
    description: 'Layered architectural tiers reminiscent of highland pools.',
    price: 240,
    swatch: '#8d7558',
  },
];

export const PEBBLE_STYLES: Array<
  CustomizationOption<PebbleStyleId> & { colors: string[]; count: number; scale: number }
> = [
  {
    id: 'mixed_river',
    name: 'River Mix',
    description: 'Natural warm tan, olive & slate river stones.',
    price: 0,
    swatch: '#9c866a',
    colors: ['#b5a182', '#7e7d74', '#9c866a', '#6d736e', '#c9b698'],
    count: 68,
    scale: 1.0,
  },
  {
    id: 'none',
    name: 'Clean Sand',
    description: 'Pure minimalist sand bed without scattered stones.',
    price: 0,
    swatch: '#dfd5be',
    colors: [],
    count: 0,
    scale: 1.0,
  },
  {
    id: 'obsidian_chips',
    name: 'Obsidian Stones',
    description: 'Sleek charcoal basalt chips & dark slate pebbles.',
    price: 110,
    swatch: '#3a4042',
    colors: ['#2e3336', '#454c4f', '#383d40', '#586063', '#23282a'],
    count: 86,
    scale: 1.15,
  },
  {
    id: 'white_quartz',
    name: 'White Quartz',
    description: 'Bright pearlescent snow-quartz pebbles & chips.',
    price: 135,
    swatch: '#e8e5dc',
    colors: ['#f0ede6', '#dcd8cf', '#e3e0d8', '#c9c4ba', '#f7f5f0'],
    count: 84,
    scale: 1.05,
  },
  {
    id: 'amber_agate',
    name: 'Amber Agate',
    description: 'Warm honey, terracotta & russet polished river stones.',
    price: 175,
    swatch: '#c47e4e',
    colors: ['#c98251', '#d9a468', '#a35d3b', '#e0b882', '#8f4f32'],
    count: 88,
    scale: 1.18,
  },
  {
    id: 'mossy_cobbles',
    name: 'Mossy Cobbles',
    description: 'Oversized lush sage-moss boulders & river cobbles.',
    price: 220,
    swatch: '#597a58',
    colors: ['#547552', '#6b8a64', '#4d5c4c', '#7c8a72', '#3f5940'],
    count: 96,
    scale: 1.38,
  },
];

export const PEBBLE_STYLE_MAP: Record<PebbleStyleId, (typeof PEBBLE_STYLES)[number]> =
  PEBBLE_STYLES.reduce(
    (acc, item) => {
      acc[item.id] = item;
      return acc;
    },
    {} as Record<PebbleStyleId, (typeof PEBBLE_STYLES)[number]>
  );

export const SOUNDSCAPES: Array<{ id: SoundscapeId; name: string; description: string }> = [
  { id: 'cozy_piano', name: 'Felt Piano', description: 'Warm soft chords & dreamy reverb' },
  { id: 'lofi_rain', name: 'Rain & Rhodes', description: 'Window rain with gentle electric piano' },
  { id: 'zen_harp', name: 'Harp & Stream', description: 'Calm pentatonic harp over soft water' },
  { id: 'ocean_waves', name: 'Ocean Waves', description: 'Slow breathing coastal tide & warmth' },
  { id: 'aquarium', name: 'Bubble Glow', description: 'Soft water flow & crystalline bubbles' },
  { id: 'wind_chimes', name: 'Zen Chimes', description: 'Singing bowls & sparse temple bells' },
];
