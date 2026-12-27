import assert from 'node:assert/strict';
import {
  CAT_TOYS,
  DECORATION_MAP,
  DECORATIONS,
  PEBBLE_STYLES,
  ROOM_CATS,
  ROOM_PROPS,
  ROOM_THEMES,
  SOUNDSCAPES,
  SUBSTRATES,
  TANK_SIZES,
  TERRAIN_PRESETS,
} from '../src/data/decorations';
import { FISH_SPECIES, FISH_SPECIES_MAP, getCompatibilitySummary } from '../src/data/fish';
import { FOOD_TYPES, GAME_GOALS, LIGHTING_MOODS, TANK_UPGRADES } from '../src/data/gameplay';
import {
  getAilmentInfo,
  getGrowthScale,
  getGrowthStage,
  getTankHealthAlerts,
  getUsedCapacity,
  simulateOfflineElapsed,
  stepAquariumConditions,
} from '../src/systems/AquariumSystem';
import { validateAndImportSaveJson } from '../src/systems/SaveSystem';
import {
  applyTerrainBrush,
  clampPlacementPosition,
  getTerrainOffsets,
  groundHeightAt,
  MAX_SAND_Y,
  MIN_SAND_Y,
  resetTerrainOffsets,
  setLiveTankDimensions,
  setLiveTerrainPreset,
  setTerrainOffsets,
} from '../src/utils/terrain';
import { formatTimeOfDay, getPhaseLabel, sampleDayNightInto, createSampledDayNight } from '../src/utils/dayNight';
import {
  getAmmoniaToxicityMultiplier,
  getLampPhotosynthesisMultiplier,
  getOxygenSaturationPct,
  getSolarRaySlant,
  getThermalMetabolismFactor,
  sampleWaterCurrent,
} from '../src/utils/waterPhysics';
import type { FishInstance, PlacedDecoration, TankConditions } from '../src/types/game';

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed++;
  console.log(`PASS: ${name}`);
}

function makeTestFish(speciesId: FishInstance['speciesId'], overrides: Partial<FishInstance> = {}): FishInstance {
  return {
    id: `test_${speciesId}`,
    speciesId,
    nickname: 'Tester',
    ageSeconds: 200,
    growthStage: 'Young',
    hunger: 20,
    health: 96,
    happiness: 90,
    personality: 0.5,
    hueShift: 0,
    purchasedAt: Date.now(),
    ailment: 'none',
    ailmentSeverity: 0,
    ...overrides,
  };
}

function makeTestConditions(overrides: Partial<TankConditions> = {}): TankConditions {
  return {
    cleanliness: 92,
    ammonia: 6,
    oxygen: 94,
    algae: 5,
    temperature: 24,
    targetTemperature: 24,
    capacity: 12,
    substrateId: 'river_sand',
    ...overrides,
  };
}

test('All 14 fish species have valid numeric ranges', () => {
  assert.equal(FISH_SPECIES.length, 14);
  for (const sp of FISH_SPECIES) {
    assert.ok(sp.price > 0, `${sp.id} price`);
    assert.ok(sp.capacityCost > 0, `${sp.id} capacityCost`);
    assert.ok(sp.idealTempMin < sp.idealTempMax, `${sp.id} temp range`);
    assert.ok(FISH_SPECIES_MAP[sp.id].name === sp.name);
  }
});

test('Compatibility rules catch Betta+Betta conflict and Betta+Guppy caution', () => {
  assert.equal(getCompatibilitySummary('betta', ['betta']).level, 'conflict');
  assert.equal(getCompatibilitySummary('betta', ['guppy']).level, 'caution');
  assert.equal(getCompatibilitySummary('neon_tetra', ['corydoras']).level, 'ideal');
});

test('All decorations, substrates, rooms, soundscapes, foods, upgrades, goals exist cleanly', () => {
  assert.equal(DECORATIONS.length, 18);
  assert.equal(SUBSTRATES.length, 4);
  assert.equal(ROOM_THEMES.length, 5);
  assert.equal(ROOM_CATS.length, 5);
  assert.equal(ROOM_PROPS.length, 6);
  assert.equal(CAT_TOYS.length, 4);
  assert.equal(TANK_SIZES.length, 4);
  assert.equal(TERRAIN_PRESETS.length, 6);
  assert.equal(PEBBLE_STYLES.length, 6);
  assert.equal(SOUNDSCAPES.length, 6);
  assert.equal(FOOD_TYPES.length, 3);
  assert.equal(TANK_UPGRADES.length, 3);
  assert.equal(GAME_GOALS.length, 15);
  assert.equal(LIGHTING_MOODS.length, 4);
  assert.ok(FISH_SPECIES_MAP.discus.price > FISH_SPECIES_MAP.angelfish.price);
  assert.ok(FISH_SPECIES_MAP.angelfish.price > FISH_SPECIES_MAP.neon_tetra.price);
  for (const d of DECORATIONS) {
    assert.ok(DECORATION_MAP[d.id], d.id);
    assert.ok(d.footprintRadius > 0, d.id);
  }
});

test('Growth stage progression and capacity calculation work accurately', () => {
  assert.equal(getGrowthStage(10), 'Juvenile');
  assert.equal(getGrowthStage(200), 'Young');
  assert.equal(getGrowthStage(500), 'Adult');
  assert.equal(getGrowthStage(1200), 'Mature');
  assert.ok(getGrowthScale('Mature') > getGrowthScale('Juvenile'));
  const used = getUsedCapacity([makeTestFish('guppy'), makeTestFish('angelfish')]);
  assert.equal(used, FISH_SPECIES_MAP.guppy.capacityCost + FISH_SPECIES_MAP.angelfish.capacityCost);
});

test('Water chemistry drifts logically under bio-load', () => {
  const cond = makeTestConditions();
  const fish = [makeTestFish('goldfish'), makeTestFish('angelfish'), makeTestFish('discus')];
  let curCond = cond;
  let curFish = fish;
  for (let i = 0; i < 40; i++) {
    const res = stepAquariumConditions(curCond, curFish, [], [], 10, 12);
    curCond = res.conditions;
    curFish = res.fish;
  }
  assert.ok(curCond.cleanliness < cond.cleanliness, 'cleanliness should drop');
  assert.ok(curCond.ammonia > cond.ammonia, 'ammonia should rise');
  assert.ok(curCond.algae > cond.algae, 'algae should grow in daylight');
});

test('Severe ammonia triggers fin_rot and neglected fish can pass away', () => {
  let curCond = makeTestConditions({ cleanliness: 18, ammonia: 82, oxygen: 22 });
  let curFish = [makeTestFish('guppy', { hunger: 94, health: 22 })];
  let sawSick = false;
  let sawLost = false;
  for (let i = 0; i < 60; i++) {
    const res = stepAquariumConditions(curCond, curFish, [], [], 12, 12);
    if (res.newlySickFish.length > 0) sawSick = true;
    if (res.lostFish.length > 0) sawLost = true;
    curCond = res.conditions;
    curFish = res.fish;
    if (curFish.length === 0) break;
  }
  assert.ok(sawSick || sawLost, 'neglect should cause illness or loss');
  assert.ok(sawLost, 'critical fish should eventually pass away if ignored');
});

test('Chilled water causes ich ailment diagnosis', () => {
  let curCond = makeTestConditions({ temperature: 18.0, targetTemperature: 18.0 });
  let curFish = [makeTestFish('discus', { health: 95 })];
  let sickAilment: string | undefined;
  for (let i = 0; i < 30; i++) {
    const res = stepAquariumConditions(curCond, curFish, [], [], 10, 12);
    if (res.newlySickFish[0]) {
      sickAilment = res.newlySickFish[0].ailment;
      break;
    }
    curCond = res.conditions;
    curFish = res.fish;
  }
  assert.equal(sickAilment, 'ich');
  assert.ok(getAilmentInfo('ich')?.label.includes('Ich'));
});

test('Offline check-in simulation produces fair bounded summary', () => {
  const cond = makeTestConditions();
  const fish = [makeTestFish('neon_tetra'), makeTestFish('guppy')];
  const sim = simulateOfflineElapsed(cond, fish, [], [], 2 * 3600, 14);
  assert.equal(sim.summary.elapsedMinutes, 120);
  assert.ok(sim.summary.cleanlinessDrop > 0);
  assert.ok(sim.summary.coinsEarned >= 0 && sim.summary.coinsEarned <= 280);
  assert.ok(sim.fish.length >= 1, 'healthy tank should not wipe instantly on 2h break');
});

test('Health alert detector flags critical tank states accurately', () => {
  const alerts = getTankHealthAlerts(
    makeTestConditions({ ammonia: 72, oxygen: 28, cleanliness: 35, algae: 60 }),
    [makeTestFish('guppy', { ailment: 'fin_rot', health: 38, hunger: 85 })]
  );
  assert.ok(alerts.some((a) => a.severity === 'critical' && a.label.includes('NH')));
  assert.ok(alerts.some((a) => a.severity === 'critical' && a.label.includes('O₂')));
  assert.ok(alerts.some((a) => a.label.includes('sick')));
  assert.ok(alerts.some((a) => a.label.includes('Algae')));
});

test('Placement bounds and terrain height adapt to tank size and terrain presets', () => {
  setLiveTankDimensions(8.4, 3.8);
  const clampedSmall = clampPlacementPosition(99, -99, 0.5);
  assert.ok(Math.abs(clampedSmall.x) < 5);
  assert.ok(Math.abs(clampedSmall.z) < 3);

  setLiveTankDimensions(12.6, 4.4);
  const clampedLarge = clampPlacementPosition(99, -99, 0.5);
  assert.ok(clampedLarge.x > clampedSmall.x);

  setLiveTerrainPreset('island_mound');
  const centerIsland = groundHeightAt(0, 0);
  setLiveTerrainPreset('valley_path');
  const centerValley = groundHeightAt(0, 0);
  assert.ok(centerIsland > centerValley, 'island mound center should be higher than valley path');

  // Restore defaults
  setLiveTankDimensions(8.4, 3.8);
  setLiveTerrainPreset('gentle_slope');
});

test('Free-roam terrain sculpting raises, lowers, flattens, persists, and resets accurately', () => {
  setLiveTankDimensions(8.4, 3.8);
  setLiveTerrainPreset('flat_minimal');
  resetTerrainOffsets();

  const before = groundHeightAt(0, 0);
  const didRaise = applyTerrainBrush(0, 0, 'raise', 1.2, 0.25);
  assert.ok(didRaise, 'raise brush should modify terrain');
  const afterRaise = groundHeightAt(0, 0);
  assert.ok(afterRaise > before + 0.12, 'sand height should rise under raise brush');

  const saved = getTerrainOffsets();
  assert.ok(saved.length > 0, 'custom offsets should serialize');

  resetTerrainOffsets();
  assert.ok(Math.abs(groundHeightAt(0, 0) - before) < 0.001, 'reset should restore preset');

  setTerrainOffsets(saved);
  assert.ok(Math.abs(groundHeightAt(0, 0) - afterRaise) < 0.005, 'loading offsets should restore sculpt');

  const didLower = applyTerrainBrush(0, 0, 'lower', 1.2, 0.45);
  assert.ok(didLower, 'lower brush should dig below previous peak');
  assert.ok(groundHeightAt(0, 0) < afterRaise - 0.15, 'lower brush should lower sand');

  const didSmooth = applyTerrainBrush(0, 0, 'smooth', 1.5, 0.2);
  assert.ok(typeof didSmooth === 'boolean');

  const didFlatten = applyTerrainBrush(0, 0, 'flatten', 1.5, 0.2, -1.52);
  assert.ok(typeof didFlatten === 'boolean');

  // Verify strict min and max sculpting limits under extreme brush strokes
  for (let i = 0; i < 30; i++) {
    applyTerrainBrush(0, 0, 'raise', 1.8, 0.4);
  }
  assert.ok(
    groundHeightAt(0, 0) <= MAX_SAND_Y + 0.001,
    'raise brush must never exceed MAX_SAND_Y'
  );
  for (let i = 0; i < 40; i++) {
    applyTerrainBrush(0, 0, 'lower', 1.8, 0.4);
  }
  assert.ok(
    groundHeightAt(0, 0) >= MIN_SAND_Y - 0.001,
    'lower brush must never drop below MIN_SAND_Y'
  );

  resetTerrainOffsets();
  setLiveTerrainPreset('gentle_slope');
});

test('Day/night sampler covers 24h cleanly with no NaN', () => {
  const sample = createSampledDayNight();
  for (let h = 0; h < 24; h += 1.5) {
    sampleDayNightInto(h, sample);
    assert.ok(Number.isFinite(sample.nightFactor));
    assert.ok(Number.isFinite(sample.exposure));
    assert.ok(formatTimeOfDay(h).includes(':'));
    assert.ok(getPhaseLabel(h).length > 0);
  }
});

test('Save backup validator rejects corrupt JSON and accepts valid shape', () => {
  assert.equal(validateAndImportSaveJson('not json'), null);
  assert.equal(validateAndImportSaveJson('{"version": 999}'), null);
  const valid = validateAndImportSaveJson(
    JSON.stringify({
      version: 1,
      coins: 500,
      fish: [],
      conditions: makeTestConditions(),
      progress: { level: 1, xp: 0, xpToNext: 100 },
    })
  );
  assert.ok(valid !== null);
});

test('Light physics, fluid current, Henry law O2, Emerson NH3, and Q10 metabolism scale correctly', () => {
  // Lily-pipe outflow pushes leftward near upper-right corner
  const jet = sampleWaterCurrent(3.1, 1.45, -0.65, {
    hasBioFilter: true,
    hasAerator: true,
    tankWidth: 8.4,
    tankDepth: 3.8,
  });
  assert.ok(jet.vx < -0.05, 'lily-pipe outflow should push water leftward');

  // Air-stone plume drives upward velocity near back-right corner
  const plume = sampleWaterCurrent(8.4 / 2 - 1.35, -0.4, -3.8 / 2 + 0.95, {
    hasBioFilter: false,
    hasAerator: true,
    tankWidth: 8.4,
    tankDepth: 3.8,
  });
  assert.ok(plume.vy > 0.1, 'air-stone plume should drive strong updraft');

  // Emerson NH3 toxicity rises steeply with higher pH & warmer water
  assert.ok(
    getAmmoniaToxicityMultiplier(8.0, 28) > getAmmoniaToxicityMultiplier(7.0, 24) * 2,
    'alkaline warm water must amplify toxic free NH3'
  );
  assert.ok(
    getAmmoniaToxicityMultiplier(6.4, 20) < getAmmoniaToxicityMultiplier(7.0, 24),
    'acidic cool water reduces unionized NH3 fraction'
  );

  // Henry's Law: cooler water holds higher dissolved O2 saturation than hot water
  assert.ok(getOxygenSaturationPct(20) > getOxygenSaturationPct(30));

  // Van 't Hoff Q10 metabolism speeds up in warmer water
  assert.ok(getThermalMetabolismFactor(29) > getThermalMetabolismFactor(20));

  // Planted spectrum lamp maximizes photosynthetic PAR compared to lunar moonlight
  assert.ok(
    getLampPhotosynthesisMultiplier('planted_spectrum', false) >
      getLampPhotosynthesisMultiplier('lunar_blue', false)
  );

  // Solar god-ray slant shifts from morning (-) to afternoon (+)
  assert.ok(getSolarRaySlant(8.5) < 0 && getSolarRaySlant(17.5) > 0);
});

test('Nitrogen cycle converts NH3 -> NO2 -> NO3 and plants consume CO2 in daylight', () => {
  const plants: PlacedDecoration[] = [
    { id: 'p1', typeId: 'vallisneria', x: -2, z: -1, rotationY: 0, scale: 1 },
    { id: 'p2', typeId: 'amazon_sword', x: -1, z: -1, rotationY: 0, scale: 1 },
    { id: 'p3', typeId: 'java_fern', x: 1, z: -1, rotationY: 0, scale: 1 },
    { id: 'p4', typeId: 'red_ludwigia', x: 2, z: -1, rotationY: 0, scale: 1 },
  ];
  const fish = [makeTestFish('guppy'), makeTestFish('neon_tetra')];
  let cond = makeTestConditions({
    ammonia: 38,
    nitrite: 2,
    nitrate: 6,
    ph: 7.0,
    co2: 14,
    cycleMaturity: 75,
  });

  for (let i = 0; i < 20; i++) {
    const res = stepAquariumConditions(
      cond,
      fish,
      plants,
      ['bio_filter'],
      10,
      12.5,
      0,
      'planted_spectrum'
    );
    cond = res.conditions;
  }
  assert.ok((cond.nitrite ?? 0) > 2 || (cond.nitrate ?? 0) > 6, 'nitrogen cycle should produce NO2/NO3');
  assert.ok((cond.co2 ?? 14) < 14, 'daylight photosynthesis should draw down dissolved CO2');

  // Uneaten food decay spikes ammonia and reduces cleanliness immediately
  const beforeDecay = cond.ammonia;
  const decayed = stepAquariumConditions(cond, fish, [], [], 2, 12, 5, 'daylight_bar');
  assert.ok(decayed.conditions.ammonia > beforeDecay + 4, 'rotting food should spike NH3');

  // Health alerts detect NO2, NO3, and pH warnings accurately
  const alerts = getTankHealthAlerts(
    makeTestConditions({ nitrite: 60, nitrate: 82, ph: 6.2 }),
    fish
  );
  assert.ok(alerts.some((a) => a.label.includes('NO₂')));
  assert.ok(alerts.some((a) => a.label.includes('NO₃')));
  assert.ok(alerts.some((a) => a.label.includes('pH')));
});

console.log(`\nALL ${passed} TESTS PASSED!`);
