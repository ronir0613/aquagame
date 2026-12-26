import { useState } from 'react';
import { AlertTriangle, Check, Lock } from 'lucide-react';
import { FISH_SPECIES, getCompatibilitySummary } from '../../data/fish';
import { FOOD_TYPES } from '../../data/gameplay';
import { useGameStore } from '../../store/gameStore';
import { getUsedCapacity } from '../../systems/AquariumSystem';
import { DrawerShell } from '../ui/DrawerShell';
import { FishIllustration } from '../ui/FishIllustration';

export function FishShopPanel() {
  const [tab, setTab] = useState<'fish' | 'food'>('fish');
  const coins = useGameStore((s) => Math.floor(s.coins));
  const foodInventory = useGameStore((s) => s.foodInventory);
  const fish = useGameStore((s) => s.fish);
  const capacity = useGameStore((s) => s.conditions.capacity);
  const level = useGameStore((s) => s.progress.level);
  const buyFish = useGameStore((s) => s.buyFish);
  const buyFoodPack = useGameStore((s) => s.buyFoodPack);

  const usedCap = getUsedCapacity(fish);
  const existingSpeciesIds = fish.map((f) => f.speciesId);

  return (
    <DrawerShell
      title="Fish Shop"
      subtitle={`${coins} coins · ${usedCap}/${capacity} tank space`}
    >
      {/* Shop Tabs */}
      <div className="flex items-center gap-1 p-1 rounded-xl bg-[#e8e3d9] mb-3">
        <button
          type="button"
          onClick={() => setTab('fish')}
          className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
            tab === 'fish'
              ? 'bg-[#f7f5f0] text-[#192422] shadow-sm'
              : 'text-[#4a5956] hover:text-[#192422]'
          }`}
        >
          Fish Species
        </button>
        <button
          type="button"
          onClick={() => setTab('food')}
          className={`flex-1 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
            tab === 'food'
              ? 'bg-[#f7f5f0] text-[#192422] shadow-sm'
              : 'text-[#4a5956] hover:text-[#192422]'
          }`}
        >
          Food & Treats
        </button>
      </div>

      {tab === 'food' && (
        <div className="divide-y divide-[#192422]/8">
          {FOOD_TYPES.map((ft) => {
            const owned = foodInventory[ft.id] ?? 0;
            const canAfford = coins >= ft.packPrice;
            return (
              <div key={ft.id} className="py-3 first:pt-1 flex items-center gap-3">
                <div
                  className="w-11 h-11 rounded-xl border border-black/10 shrink-0 flex items-center justify-center"
                  style={{ backgroundColor: `${ft.color}22` }}
                >
                  <span
                    className="w-5 h-5 rounded-full border border-black/15"
                    style={{ backgroundColor: ft.color }}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-sm font-semibold text-[#192422] truncate">{ft.name}</h3>
                    <span className="text-xs font-semibold text-[#a36c24] tabular-nums shrink-0">
                      {ft.packPrice} coins
                    </span>
                  </div>
                  <p className="text-[11px] text-[#4a5956] leading-snug mt-0.5">{ft.description}</p>
                  <div className="text-[11px] text-[#6e7d79] mt-0.5 tabular-nums">
                    In stock: {owned} · +{ft.packSize} pack · +{ft.happinessBonus} happy
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => buyFoodPack(ft.id)}
                  disabled={!canAfford}
                  className="min-h-[36px] px-3 rounded-xl bg-[#a36c24] hover:bg-[#8c5c1d] disabled:bg-[#dfdacf] disabled:text-[#707d7a] text-[#f7f5f0] text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
                >
                  Buy
                </button>
              </div>
            );
          })}
        </div>
      )}

      {tab === 'fish' && (
        <div className="divide-y divide-[#192422]/8">
          {FISH_SPECIES.map((species) => {
            const locked = level < species.unlockLevel;
            const canAfford = coins >= species.price;
            const hasSpace = usedCap + species.capacityCost <= capacity;
            const compat = getCompatibilitySummary(species.id, existingSpeciesIds);
            const ownedCount = fish.filter((f) => f.speciesId === species.id).length;

            const disabled = locked || !canAfford || !hasSpace || compat.level === 'conflict';

            return (
              <div key={species.id} className="py-3 first:pt-1">
                <div className="flex items-center gap-3">
                  <div className="w-[74px] h-[52px] rounded-xl bg-[#dde6e4] flex items-center justify-center shrink-0">
                    <FishIllustration
                      speciesId={species.id}
                      className="w-[62px] h-[38px]"
                      silhouette={locked}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="text-sm font-semibold text-[#192422] truncate">
                        {species.name}
                      </h3>
                      <span className="text-xs font-semibold text-[#a36c24] tabular-nums shrink-0">
                        {species.price} coins
                      </span>
                    </div>
                    <div className="text-[11px] text-[#6e7d79] mt-0.5 tabular-nums">
                      {species.rarity} · {species.preferredZone} · {species.capacityCost} space
                      {ownedCount > 0 ? ` · ${ownedCount} owned` : ''}
                    </div>
                    <p className="text-[11px] text-[#4a5956] leading-snug mt-1">
                      {species.description}
                    </p>
                  </div>
                </div>

                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <div
                    className={`text-[11px] flex items-center gap-1 min-w-0 ${
                      locked
                        ? 'text-[#6e7d79]'
                        : compat.level === 'conflict'
                        ? 'text-[#b9533e]'
                        : compat.level === 'caution'
                        ? 'text-[#9a6324]'
                        : 'text-[#1d615c]'
                    }`}
                  >
                    {locked ? (
                      <>
                        <Lock size={12} className="shrink-0" />
                        <span className="truncate">Unlocks at Level {species.unlockLevel}</span>
                      </>
                    ) : compat.level === 'conflict' || compat.level === 'caution' ? (
                      <>
                        <AlertTriangle size={12} className="shrink-0" />
                        <span className="truncate">{compat.message}</span>
                      </>
                    ) : (
                      <>
                        <Check size={12} className="shrink-0" />
                        <span className="truncate">Compatible</span>
                      </>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => buyFish(species.id)}
                    disabled={disabled}
                    className="min-h-[34px] px-3.5 rounded-xl bg-[#1d615c] hover:bg-[#174f4b] disabled:bg-[#dfdacf] disabled:text-[#707d7a] text-[#f7f5f0] text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:cursor-not-allowed"
                  >
                    {locked
                      ? `Lv ${species.unlockLevel}`
                      : !hasSpace
                      ? 'Full'
                      : compat.level === 'conflict'
                      ? 'Avoid'
                      : 'Add fish'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </DrawerShell>
  );
}
