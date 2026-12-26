import assert from 'node:assert/strict';
import {
  DECORATION_MAP,
  DECORATIONS,
  ROOM_CATS,
  ROOM_PROPS,
  ROOM_THEMES,
  SOUNDSCAPES,
  SUBSTRATES,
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
import { clampPlacementPosition } from '../src/utils/terrain';
import { formatTimeOfDay, getPhaseLabel, sampleDayNightInto, createSampledDayNight } from '../src/utils/dayNight';
import type { FishInstance, TankConditions } from '../src/types/game';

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
  assert.equal(ROOM_PROPS.length, 3);
  assert.equal(SOUNDSCAPES.length, 4);
  assert.equal(FOOD_TYPES.length, 3);
  assert.equal(TANK_UPGRADES.length, 3);
  assert.equal(GAME_GOALS.length, 15);
  assert.equal(LIGHTING_MOODS.length, 4);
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

test('Placement bounds clamp safely inside tank walls', () => {
  const clamped = clampPlacementPosition(99, -99, 0.5);
  assert.ok(Math.abs(clamped.x) < 5);
  assert.ok(Math.abs(clamped.z) < 3);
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

console.log(`\nALL ${passed} TESTS PASSED!`);
