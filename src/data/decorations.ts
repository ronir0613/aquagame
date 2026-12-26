import type {
  BackdropThemeId,
  CustomizationOption,
  DecorationDefinition,
  DecorationTypeId,
  OverheadLampStyle,
  RoomCatId,
  RoomPropsId,
  RoomThemeId,
  SoundscapeId,
  StandFinishId,
  SubstrateDefinition,
  SubstrateId,
  TankFrameStyle,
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
    price: 75,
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
    price: 70,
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
    price: 90,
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
    price: 155,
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
    price: 110,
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
    price: 85,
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
    price: 95,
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
    price: 65,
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
    price: 80,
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
    price: 95,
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
    price: 115,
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
    price: 60,
    baseColor: '#dcd9ce',
    grainColorA: '#e9e6dc',
    grainColorB: '#c2bdb0',
    roughness: 0.86,
  },
  {
    id: 'basalt_gravel',
    name: 'Basalt Gravel',
    description: 'Rich volcanic slate substrate prized for lush green aquascapes.',
    price: 75,
    baseColor: '#565c5c',
    grainColorA: '#6c7372',
    grainColorB: '#3e4444',
    roughness: 0.9,
  },
  {
    id: 'terracotta_soil',
    name: 'Terracotta Aquasoil',
    description: 'Earthy warm clay granules reminiscent of sunlit forest riverbeds.',
    price: 85,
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
    price: 55,
    swatch: '#272c2e',
  },
  {
    id: 'brushed_brass',
    name: 'Brushed Brass',
    description: 'Warm gallery brass corner trim.',
    price: 85,
    swatch: '#b8914e',
  },
  {
    id: 'walnut_trim',
    name: 'Warm Walnut',
    description: 'Hand-rubbed timber framing.',
    price: 75,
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
    price: 65,
    swatch: '#4a3525',
  },
  {
    id: 'ash_white',
    name: 'Nordic Ash',
    description: 'Light pale matte ash cabinet.',
    price: 65,
    swatch: '#dbd6cb',
  },
  {
    id: 'sage_cabinet',
    name: 'Botanical Sage',
    description: 'Painted soft eucalyptus slate.',
    price: 75,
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
    price: 45,
    swatch: '#aebbb8',
  },
  {
    id: 'deep_ocean',
    name: 'Deep Indigo',
    description: 'Rich twilight cobalt contrast.',
    price: 60,
    swatch: '#2c4f6b',
  },
  {
    id: 'botanical_slate',
    name: 'Forest Slate',
    description: 'Moody mossy emerald tone.',
    price: 55,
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
    price: 90,
    swatch: '#ffd796',
  },
  {
    id: 'planted_spectrum',
    name: 'Planted RGB',
    description: 'Vivid rose-cyan plant enhancer.',
    price: 110,
    swatch: '#f2c7eb',
  },
  {
    id: 'lunar_blue',
    name: 'Lunar Bar',
    description: 'Serene moonlit actinic tint.',
    price: 85,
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
    price: 120,
    swatch: '#d9c8a9',
  },
  {
    id: 'loft_library',
    name: 'Loft Library',
    description: 'Walnut paneling, bookshelves & framed art.',
    price: 150,
    swatch: '#594232',
  },
  {
    id: 'conservatory',
    name: 'Greenhouse',
    description: 'Sage glass mullions, terracotta & ferns.',
    price: 165,
    swatch: '#6b8572',
  },
  {
    id: 'coastal_loft',
    name: 'Coastal Loft',
    description: 'Whitewashed shiplap, driftwood & woven rug.',
    price: 135,
    swatch: '#c9d9de',
  },
];

export const ROOM_CATS: CustomizationOption<RoomCatId>[] = [
  {
    id: 'ginger',
    name: 'Orange Tabby',
    description: 'Stylized 3D ginger tabby who purrs & gives coins when petted.',
    price: 0,
    swatch: '#d98a4e',
  },
  {
    id: 'tuxedo',
    name: 'Tuxedo Cat',
    description: 'Sleek black-and-white 3D cat perched beside your aquarium.',
    price: 85,
    swatch: '#2c3036',
  },
  {
    id: 'cream',
    name: 'Cream Ragdoll',
    description: 'Fluffy ivory-and-cocoa 3D ragdoll with bright blue eyes.',
    price: 110,
    swatch: '#efe5d1',
  },
  {
    id: 'calico',
    name: 'Calico Friend',
    description: 'Tricolor 3D calico watching the fish beside its yarn & mouse.',
    price: 140,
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

export const ROOM_PROPS: CustomizationOption<RoomPropsId>[] = [
  {
    id: 'cozy_desk',
    name: 'Cozy Props',
    description: 'Tea mug, books, warm lamp, yarn ball & toy mouse.',
    price: 0,
    swatch: '#c29258',
  },
  {
    id: 'collector',
    name: 'Collector Set',
    description: 'Adds ceramic koi figurine, succulent & brass chime bell.',
    price: 95,
    swatch: '#4a7c73',
  },
  {
    id: 'minimal',
    name: 'Minimalist',
    description: 'Keep the credenza and floor clean and open.',
    price: 0,
    swatch: '#d8d4cb',
  },
];

export const SOUNDSCAPES: Array<{ id: SoundscapeId; name: string; description: string }> = [
  { id: 'aquarium', name: 'Aquarium', description: 'Soft water flow & rising bubbles' },
  { id: 'rain_window', name: 'Rain', description: 'Gentle rain tapping on glass' },
  { id: 'ocean_waves', name: 'Ocean', description: 'Slow breathing coastal waves' },
  { id: 'wind_chimes', name: 'Zen Chimes', description: 'Calm stream & sparse pentatonic bells' },
];
