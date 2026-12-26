import { useState } from 'react';
import { Lock, Mountain, Move, Trash2 } from 'lucide-react';
import {
  BACKDROP_THEMES,
  CAT_TOYS,
  DECORATION_MAP,
  DECORATIONS,
  FRAME_STYLES,
  OVERHEAD_LAMPS,
  PEBBLE_STYLES,
  ROOM_CATS,
  ROOM_PROPS,
  ROOM_THEMES,
  STAND_FINISHES,
  SUBSTRATES,
  TANK_SIZES,
  TERRAIN_PRESETS,
} from '../../data/decorations';
import { useGameStore } from '../../store/gameStore';
import type { CustomizationOption, CustomizationState, DecorationCategory } from '../../types/game';
import { DrawerShell } from '../ui/DrawerShell';
import { DecorationIcon } from '../ui/FishIllustration';

type DecorTab = DecorationCategory | 'floor' | 'style' | 'placed';

const TABS: Array<{ id: DecorTab; label: string }> = [
  { id: 'plants', label: 'Plants' },
  { id: 'rocks', label: 'Rocks' },
  { id: 'wood', label: 'Wood' },
  { id: 'caves', label: 'Caves' },
  { id: 'lights', label: 'Lights' },
  { id: 'floor', label: 'Terrain' },
  { id: 'style', label: 'Style' },
  { id: 'placed', label: 'Placed' },
];

export function DecorShopPanel() {
  const [tab, setTab] = useState<DecorTab>('plants');
  const coins = useGameStore((s) => Math.floor(s.coins));
  const level = useGameStore((s) => s.progress.level);
  const decorations = useGameStore((s) => s.decorations);
  const ownedSubstrates = useGameStore((s) => s.ownedSubstrates);
  const ownedStyles = useGameStore((s) => s.ownedStyles);
  const customization = useGameStore((s) => s.customization);
  const currentSubstrate = useGameStore((s) => s.conditions.substrateId);

  const startPlacingDecoration = useGameStore((s) => s.startPlacingDecoration);
  const startMovingDecoration = useGameStore((s) => s.startMovingDecoration);
  const removeDecoration = useGameStore((s) => s.removeDecoration);
  const selectOrBuySubstrate = useGameStore((s) => s.selectOrBuySubstrate);
  const selectOrBuyStyle = useGameStore((s) => s.selectOrBuyStyle);
  const setInteractionMode = useGameStore((s) => s.setInteractionMode);
  const setActivePanel = useGameStore((s) => s.setActivePanel);

  const filtered = DECORATIONS.filter((d) => d.category === tab);

  const renderStyleSection = <K extends keyof CustomizationState>(
    title: string,
    category: K,
    options: Array<CustomizationOption<CustomizationState[K]>>
  ) => (
    <div key={category} className="mb-4 last:mb-1">
      <div className="text-[11px] font-semibold uppercase tracking-wide text-[#6e7d79] mb-1.5">
        {title}
      </div>
      <div className="grid grid-cols-2 gap-1.5">
        {options.map((opt) => {
          const owned = ownedStyles.includes(opt.id);
          const active = customization[category] === opt.id;
          const canAfford = coins >= opt.price;
          return (
            <button
              key={opt.id}
              type="button"
              disabled={!owned && !canAfford}
              onClick={() => selectOrBuyStyle(category, opt.id, opt.price, opt.name)}
              className={`text-left p-2 rounded-xl border transition-colors cursor-pointer disabled:cursor-not-allowed ${
                active
                  ? 'border-[#1d615c] bg-[#e2eeec]'
                  : 'border-[#192422]/10 bg-[#f0ede6] hover:bg-[#e6e1d6] disabled:opacity-60'
              }`}
            >
              <div className="flex items-center gap-2 mb-1">
                <span
                  className="w-5 h-5 rounded-md border border-[#192422]/20 shrink-0"
                  style={{ backgroundColor: opt.swatch }}
                />
                <span className="text-xs font-semibold text-[#192422] truncate">{opt.name}</span>
              </div>
              <div className="text-[10px] text-[#6e7d79] truncate">{opt.description}</div>
              <div className="mt-1 text-[11px] font-semibold tabular-nums text-[#1d615c]">
                {active ? 'Active' : owned ? 'Apply' : <span className="text-[#a36c24]">{opt.price} coins</span>}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <DrawerShell
      title="Aquascape & Decor"
      subtitle={`${coins} coins · ${decorations.length} items placed`}
    >
      {/* Clean segmented filter tabs */}
      <div className="flex items-center gap-1 p-1 rounded-xl bg-[#e8e3d9] mb-3 overflow-x-auto">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              tab === t.id
                ? 'bg-[#f7f5f0] text-[#192422] shadow-sm'
                : 'text-[#4a5956] hover:text-[#192422]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Terrain layout, free-roam sculpting, stones/pebbles & substrate variations */}
      {tab === 'floor' && (
        <div className="pt-1">
          <button
            type="button"
            onClick={() => {
              setActivePanel('none');
              setInteractionMode('sculpt');
            }}
            className="w-full mb-3.5 p-2.5 rounded-xl bg-[#1d615c] hover:bg-[#174f4b] text-[#f7f5f0] flex items-center justify-between gap-3 transition-colors cursor-pointer"
          >
            <div className="flex items-center gap-2.5 min-w-0 text-left">
              <div className="w-8 h-8 rounded-lg bg-[#f7f5f0]/15 flex items-center justify-center shrink-0">
                <Mountain size={16} />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-semibold">Free-Roam Sculpt Terrain</div>
                <div className="text-[10px] text-[#cde6e4] truncate">
                  Raise hills, dig valleys, smooth & level sand directly
                </div>
              </div>
            </div>
            <span className="text-[11px] font-semibold whitespace-nowrap shrink-0">Open</span>
          </button>
          {renderStyleSection('Terrain Layout', 'terrainPreset', TERRAIN_PRESETS)}
          {renderStyleSection('Stones & Pebbles', 'pebbleStyle', PEBBLE_STYLES)}
          <div className="text-[11px] font-semibold uppercase tracking-wide text-[#6e7d79] mb-1">
            Substrate Sand
          </div>
          <div className="divide-y divide-[#192422]/8">
            {SUBSTRATES.map((sub) => {
              const owned = ownedSubstrates.includes(sub.id);
              const active = currentSubstrate === sub.id;
              return (
                <div key={sub.id} className="py-3 first:pt-1 flex items-center gap-3">
                  <div
                    className="w-11 h-11 rounded-xl border border-[#192422]/15 shrink-0"
                    style={{
                      background: `radial-gradient(circle at 35% 35%, ${sub.grainColorA}, ${sub.baseColor}, ${sub.grainColorB})`,
                    }}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-[#192422]">{sub.name}</div>
                    <div className="text-[11px] text-[#6e7d79] leading-snug">{sub.description}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => selectOrBuySubstrate(sub.id)}
                    disabled={!owned && coins < sub.price}
                    className={`min-h-[34px] px-3 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:cursor-not-allowed ${
                      active
                        ? 'bg-[#1d615c] text-[#f7f5f0]'
                        : owned
                        ? 'bg-[#e6e1d6] hover:bg-[#dad4c6] text-[#192422]'
                        : 'bg-[#a36c24] hover:bg-[#8c5c1d] disabled:bg-[#dfdacf] disabled:text-[#707d7a] text-[#f7f5f0]'
                    }`}
                  >
                    {active ? 'Active' : owned ? 'Apply' : `${sub.price}`}
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Placed items list (move or refund) */}
      {tab === 'placed' && (
        <div className="divide-y divide-[#192422]/8">
          {decorations.length === 0 ? (
            <p className="text-xs text-[#6e7d79] py-6 text-center">
              No decorations placed yet. Pick a plant or rock to shape your tank.
            </p>
          ) : (
            decorations.map((dec) => {
              const def = DECORATION_MAP[dec.typeId];
              if (!def) return null;
              return (
                <div key={dec.id} className="py-2.5 flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-[#e7e2d7] flex items-center justify-center shrink-0">
                    <DecorationIcon typeId={dec.typeId} className="w-9 h-9" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-medium text-[#192422] truncate">{def.name}</div>
                    <div className="text-[11px] text-[#6e7d79] capitalize">
                      {def.category} · +{def.happinessBonus} comfort
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => startMovingDecoration(dec.id)}
                      aria-label={`Move ${def.name}`}
                      title="Move"
                      className="min-w-[34px] min-h-[34px] rounded-lg bg-[#e6e1d6] hover:bg-[#dad4c6] flex items-center justify-center text-[#192422] cursor-pointer"
                    >
                      <Move size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeDecoration(dec.id)}
                      aria-label={`Remove ${def.name}`}
                      title={`Sell for +${Math.floor(def.price * 0.6)} coins`}
                      className="min-w-[34px] min-h-[34px] rounded-lg bg-[#e6e1d6] hover:bg-[#ecd7d2] flex items-center justify-center text-[#4a5956] hover:text-[#b9533e] cursor-pointer"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Tank Size, Room, Cat Toys & Customization Styles */}
      {tab === 'style' && (
        <div className="pt-1">
          {renderStyleSection('Aquarium Size', 'tankSize', TANK_SIZES)}
          {renderStyleSection('Home Room', 'roomTheme', ROOM_THEMES)}
          {renderStyleSection('Room Cat Companion', 'roomCat', ROOM_CATS)}
          {renderStyleSection('Cat Toys', 'catToys', CAT_TOYS)}
          {renderStyleSection('Exterior Room Props', 'roomProps', ROOM_PROPS)}
          {renderStyleSection('Tank Frame', 'frameStyle', FRAME_STYLES)}
          {renderStyleSection('Cabinet Stand', 'standFinish', STAND_FINISHES)}
          {renderStyleSection('Backglass Theme', 'backdropTheme', BACKDROP_THEMES)}
          {renderStyleSection('Overhead Lamp', 'lampStyle', OVERHEAD_LAMPS)}
        </div>
      )}

      {/* Shop items */}
      {tab !== 'floor' && tab !== 'placed' && tab !== 'style' && (
        <div className="divide-y divide-[#192422]/8">
          {filtered.map((item) => {
            const locked = level < item.unlockLevel;
            const canAfford = coins >= item.price;
            return (
              <div key={item.id} className="py-3 first:pt-1 flex items-center gap-3">
                <div className="w-12 h-12 rounded-xl bg-[#e7e2d7] flex items-center justify-center shrink-0">
                  <DecorationIcon typeId={item.id} className="w-10 h-10" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[#192422] truncate">
                      {item.name}
                    </h3>
                    <span className="text-xs font-semibold text-[#a36c24] tabular-nums shrink-0">
                      {item.price}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#6e7d79] leading-snug mt-0.5">
                    {item.description}
                  </p>
                  <div className="text-[11px] text-[#4a5956] mt-0.5">
                    +{item.happinessBonus} comfort
                    {locked ? ` · Level ${item.unlockLevel}` : ''}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => startPlacingDecoration(item.id)}
                  disabled={locked || !canAfford}
                  className="min-h-[36px] px-3 rounded-xl bg-[#1d615c] hover:bg-[#174f4b] disabled:bg-[#dfdacf] disabled:text-[#707d7a] text-[#f7f5f0] text-xs font-medium whitespace-nowrap shrink-0 flex items-center gap-1 transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  {locked ? (
                    <>
                      <Lock size={12} />
                      Lv {item.unlockLevel}
                    </>
                  ) : (
                    'Place'
                  )}
                </button>
              </div>
            );
          })}
        </div>
      )}
    </DrawerShell>
  );
}
