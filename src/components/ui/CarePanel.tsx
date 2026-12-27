import {
  AlertTriangle,
  Check,
  Droplets,
  Gift,
  HeartPulse,
  Lock,
  Maximize2,
  Sparkles,
  Thermometer,
  Wind,
  Wrench,
} from 'lucide-react';
import { FISH_SPECIES_MAP } from '../../data/fish';
import { TANK_UPGRADES } from '../../data/gameplay';
import { useGameStore } from '../../store/gameStore';
import {
  getAverageTankStats,
  getUsedCapacity,
  MEDICINE_PACK_COST,
  MEDICINE_PACK_SIZE,
  WATER_CHANGE_COST,
} from '../../systems/AquariumSystem';
import {
  canClaimDailyReward,
  CAPACITY_UPGRADE_COST,
  CAPACITY_UPGRADE_STEP,
  getDailyRewardAmount,
  WATER_CLEAN_COST,
} from '../../systems/EconomySystem';
import { DrawerShell } from '../ui/DrawerShell';

export function CarePanel() {
  const coins = useGameStore((s) => Math.floor(s.coins));
  const conditions = useGameStore((s) => s.conditions);
  const fish = useGameStore((s) => s.fish);
  const memorial = useGameStore((s) => s.memorial);
  const medicineCount = useGameStore((s) => s.medicineCount);
  const progress = useGameStore((s) => s.progress);
  const ownedUpgrades = useGameStore((s) => s.ownedUpgrades);

  const cleanWater = useGameStore((s) => s.cleanWater);
  const waterChange = useGameStore((s) => s.waterChange);
  const scrubAlgae = useGameStore((s) => s.scrubAlgae);
  const boostOxygen = useGameStore((s) => s.boostOxygen);
  const buyMedicine = useGameStore((s) => s.buyMedicine);
  const treatTank = useGameStore((s) => s.treatTank);
  const claimRescueFish = useGameStore((s) => s.claimRescueFish);
  const setTargetTemperature = useGameStore((s) => s.setTargetTemperature);
  const upgradeCapacity = useGameStore((s) => s.upgradeCapacity);
  const buyUpgrade = useGameStore((s) => s.buyUpgrade);
  const claimDailyReward = useGameStore((s) => s.claimDailyReward);

  const usedCap = getUsedCapacity(fish);
  const stats = getAverageTankStats(fish);
  const rewardReady = canClaimDailyReward(progress);
  const nextReward = getDailyRewardAmount(progress.dailyStreak + 1);

  const cleanPct = Math.round(conditions.cleanliness);
  const ammoniaPct = Math.round(conditions.ammonia);
  const nitritePct = Math.round(conditions.nitrite ?? 0);
  const nitratePct = Math.round(conditions.nitrate ?? 8);
  const phVal = conditions.ph ?? 7.05;
  const co2Val = conditions.co2 ?? 6;
  const cyclePct = Math.round(conditions.cycleMaturity ?? 58);
  const oxygenPct = Math.round(conditions.oxygen);
  const algaePct = Math.round(conditions.algae);

  const sickCount = fish.filter((f) => (f.ailment && f.ailment !== 'none') || f.health < 55).length;
  const medCost = sickCount <= 1 ? 1 : 2;

  return (
    <DrawerShell
      title="Aquarium Care"
      subtitle={`Level ${progress.level} · ${progress.xp}/${progress.xpToNext} XP`}
    >
      {/* Empty Tank Rescue */}
      {fish.length === 0 && (
        <div className="mb-3.5 p-3 rounded-xl bg-[#f3e3df] border border-[#b9533e]/25 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[#8c3526]">Your tank is empty</div>
            <div className="text-[11px] text-[#6e463e]">
              Adopt a free rescue Guppy and refresh the water.
            </div>
          </div>
          <button
            type="button"
            onClick={claimRescueFish}
            className="min-h-[34px] px-3 rounded-lg bg-[#b9533e] hover:bg-[#9c4230] text-[#f7f5f0] text-xs font-medium shrink-0 cursor-pointer"
          >
            Adopt
          </button>
        </div>
      )}

      {/* Daily Reward */}
      <div className="pb-3.5 mb-3.5 border-b border-[#192422]/10 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-sm font-semibold text-[#192422] flex items-center gap-1.5">
            <Gift size={15} className="text-[#a36c24]" />
            Daily Reward
          </div>
          <div className="text-xs text-[#6e7d79] tabular-nums">
            {rewardReady
              ? `+${nextReward.coins} coins · +${nextReward.food} flakes · +2 shrimp`
              : `Day ${progress.dailyStreak} claimed today`}
          </div>
        </div>
        <button
          type="button"
          onClick={claimDailyReward}
          disabled={!rewardReady}
          className="min-h-[38px] px-3.5 rounded-xl bg-[#a36c24] hover:bg-[#8c5c1d] disabled:bg-[#dfdacf] disabled:text-[#6e7d79] text-[#f7f5f0] text-xs font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer disabled:cursor-not-allowed"
        >
          {rewardReady ? 'Claim' : 'Claimed'}
        </button>
      </div>

      {/* Live Water Chemistry */}
      <div className="pb-3.5 mb-3.5 border-b border-[#192422]/10">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm font-semibold text-[#192422] flex items-center gap-1.5">
            <Droplets size={15} className="text-[#346f8c]" />
            Water Chemistry
          </span>
          <span className="text-[11px] text-[#6e7d79]">Live readings</span>
        </div>

        <div className="space-y-2.5 mb-3">
          <ChemistryMeter
            label="Cleanliness"
            value={cleanPct}
            status={cleanPct >= 75 ? 'Clear' : cleanPct >= 50 ? 'Cloudy' : 'Dirty'}
            color={cleanPct < 50 ? '#b9533e' : cleanPct < 75 ? '#c49041' : '#2e827d'}
            warn={cleanPct < 55}
          />
          <ChemistryMeter
            label="Ammonia (NH₃)"
            value={ammoniaPct}
            status={ammoniaPct >= 62 ? 'Toxic' : ammoniaPct >= 38 ? 'Rising' : 'Safe'}
            color={ammoniaPct >= 62 ? '#b9533e' : ammoniaPct >= 38 ? '#c49041' : '#3c856d'}
            warn={ammoniaPct >= 42}
          />
          <ChemistryMeter
            label="Oxygen (O₂)"
            value={oxygenPct}
            status={oxygenPct <= 35 ? 'Critical' : oxygenPct <= 55 ? 'Low' : 'Optimal'}
            color={oxygenPct <= 35 ? '#b9533e' : oxygenPct <= 55 ? '#c49041' : '#346f8c'}
            warn={oxygenPct <= 52}
          />
          <ChemistryMeter
            label="Algae Film"
            value={algaePct}
            status={algaePct >= 55 ? 'Heavy' : algaePct >= 22 ? 'Visible' : 'Minimal'}
            color={algaePct >= 55 ? '#7c8f32' : algaePct >= 22 ? '#6a8a52' : '#5f9e8f'}
            warn={algaePct >= 50}
          />
        </div>

        {/* Nitrogen Cycle & pH/CO2 Balance */}
        <div className="grid grid-cols-5 gap-1.5 mb-3">
          <ChemChip
            label="NO₂"
            value={`${nitritePct}`}
            warn={nitritePct >= 28}
            tone={nitritePct >= 55 ? 'crit' : nitritePct >= 28 ? 'warn' : 'ok'}
          />
          <ChemChip
            label="NO₃"
            value={`${nitratePct}`}
            warn={nitratePct >= 75}
            tone={nitratePct >= 78 ? 'warn' : 'ok'}
          />
          <ChemChip
            label="pH"
            value={phVal.toFixed(1)}
            warn={phVal < 6.5 || phVal > 7.8}
            tone={phVal < 6.3 || phVal > 8.1 ? 'crit' : phVal < 6.5 || phVal > 7.8 ? 'warn' : 'ok'}
          />
          <ChemChip
            label="CO₂"
            value={`${Math.round(co2Val)}`}
            warn={co2Val >= 22}
            tone={co2Val >= 28 ? 'warn' : 'ok'}
          />
          <ChemChip
            label="Cycle"
            value={`${cyclePct}%`}
            warn={cyclePct < 35}
            tone={cyclePct < 35 ? 'warn' : 'ok'}
          />
        </div>

        {/* Hands-on maintenance actions */}
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={waterChange}
            disabled={
              (cleanPct >= 96 && ammoniaPct <= 8 && nitritePct <= 6 && nitratePct <= 16) ||
              coins < WATER_CHANGE_COST
            }
            className="min-h-[38px] px-2.5 rounded-xl bg-[#1d615c] hover:bg-[#174f4b] disabled:bg-[#dfdacf] disabled:text-[#6e7d79] text-[#f7f5f0] text-xs font-medium tabular-nums transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            30% Change · {WATER_CHANGE_COST}
          </button>
          <button
            type="button"
            onClick={cleanWater}
            disabled={
              (cleanPct >= 99 &&
                ammoniaPct <= 6 &&
                algaePct <= 6 &&
                nitritePct <= 4 &&
                nitratePct <= 10) ||
              coins < WATER_CLEAN_COST
            }
            className="min-h-[38px] px-2.5 rounded-xl bg-[#ebe7de] hover:bg-[#ded9cd] disabled:opacity-55 text-[#192422] text-xs font-medium tabular-nums transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            Deep Clean · {WATER_CLEAN_COST}
          </button>
          <button
            type="button"
            onClick={scrubAlgae}
            disabled={algaePct < 8}
            className="min-h-[36px] px-2.5 rounded-xl bg-[#ebe7de] hover:bg-[#ded9cd] disabled:opacity-55 text-[#192422] text-xs font-medium flex items-center justify-center gap-1 transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            <Sparkles size={13} className="text-[#4a7c59]" />
            Scrub Algae (Free)
          </button>
          <button
            type="button"
            onClick={boostOxygen}
            className="min-h-[36px] px-2.5 rounded-xl bg-[#ebe7de] hover:bg-[#ded9cd] text-[#192422] text-xs font-medium flex items-center justify-center gap-1 transition-colors cursor-pointer"
          >
            <Wind size={13} className="text-[#346f8c]" />
            Boost O₂ (Free)
          </button>
        </div>
      </div>

      {/* Fish Health & Remedy Cabinet */}
      <div className="pb-3.5 mb-3.5 border-b border-[#192422]/10">
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-sm font-semibold text-[#192422] flex items-center gap-1.5">
            <HeartPulse size={15} className={sickCount > 0 ? 'text-[#b9533e]' : 'text-[#4a7c59]'} />
            Remedy Cabinet
          </span>
          <span className="text-xs font-medium text-[#4a5956] tabular-nums">
            {medicineCount} bottle{medicineCount === 1 ? '' : 's'}
          </span>
        </div>
        <p className="text-[11px] text-[#6e7d79] mb-2 leading-relaxed">
          {sickCount > 0
            ? `${sickCount} fish need treatment before health drops further.`
            : 'Keep remedies stocked in case ich, fin rot, or stress appears.'}
        </p>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={treatTank}
            disabled={sickCount === 0 || medicineCount < medCost}
            className="min-h-[36px] px-2.5 rounded-xl bg-[#b9533e] hover:bg-[#9c4230] disabled:bg-[#dfdacf] disabled:text-[#6e7d79] text-[#f7f5f0] text-xs font-medium transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            {sickCount > 0 ? `Treat Tank (${medCost})` : 'All Healthy'}
          </button>
          <button
            type="button"
            onClick={buyMedicine}
            disabled={coins < MEDICINE_PACK_COST}
            className="min-h-[36px] px-2.5 rounded-xl bg-[#ebe7de] hover:bg-[#ded9cd] disabled:opacity-55 text-[#192422] text-xs font-medium tabular-nums transition-colors cursor-pointer disabled:cursor-not-allowed"
          >
            Buy {MEDICINE_PACK_SIZE} · {MEDICINE_PACK_COST}
          </button>
        </div>
      </div>

      {/* Heater Temperature */}
      <div className="pb-3.5 mb-3.5 border-b border-[#192422]/10">
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-sm font-semibold text-[#192422] flex items-center gap-1.5">
            <Thermometer size={15} className="text-[#c27042]" />
            Water Heater
          </span>
          <span className="text-xs text-[#4a5956] tabular-nums">
            Now {conditions.temperature.toFixed(1)}°C · Set {conditions.targetTemperature.toFixed(1)}°C
          </span>
        </div>
        <input
          type="range"
          min={18}
          max={30}
          step={0.5}
          value={conditions.targetTemperature}
          onChange={(e) => setTargetTemperature(Number(e.target.value))}
          className="aquarium-slider my-2"
          aria-label="Target water temperature"
        />
        <div className="flex justify-between text-[11px] text-[#6e7d79] tabular-nums">
          <span>18°C cool</span>
          <span>24°C balanced</span>
          <span>30°C warm</span>
        </div>
      </div>

      {/* Tank Capacity */}
      <div className="pb-3.5 mb-3.5 border-b border-[#192422]/10 flex items-center justify-between gap-3">
        <div>
          <div className="text-sm font-semibold text-[#192422] flex items-center gap-1.5">
            <Maximize2 size={14} className="text-[#4a5956]" />
            Tank Capacity
          </div>
          <div className="text-xs text-[#6e7d79] tabular-nums">
            {usedCap} of {conditions.capacity} units used ({fish.length} fish)
          </div>
        </div>
        <button
          type="button"
          onClick={upgradeCapacity}
          disabled={conditions.capacity >= 28 || coins < CAPACITY_UPGRADE_COST}
          className="min-h-[36px] px-3 rounded-xl bg-[#e6e1d6] hover:bg-[#dad4c6] disabled:opacity-50 text-[#192422] text-xs font-medium whitespace-nowrap shrink-0 tabular-nums transition-colors cursor-pointer disabled:cursor-not-allowed"
        >
          {conditions.capacity >= 28 ? 'Max' : `+${CAPACITY_UPGRADE_STEP} · ${CAPACITY_UPGRADE_COST}`}
        </button>
      </div>

      {/* Equipment Upgrades */}
      <div className="pb-3.5 mb-3.5 border-b border-[#192422]/10">
        <div className="text-sm font-semibold text-[#192422] flex items-center gap-1.5 mb-2">
          <Wrench size={14} className="text-[#1d615c]" />
          Equipment Upgrades
        </div>
        <div className="space-y-2">
          {TANK_UPGRADES.map((up) => {
            const installed = ownedUpgrades.includes(up.id);
            const locked = progress.level < up.unlockLevel;
            const canAfford = coins >= up.price;
            return (
              <div
                key={up.id}
                className="flex items-center justify-between gap-2.5 p-2.5 rounded-xl bg-[#ebe7de]"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-[#192422]">{up.name}</div>
                  <div className="text-[11px] text-[#6e7d79] leading-snug">{up.effectLabel}</div>
                </div>
                {installed ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1d615c] shrink-0">
                    <Check size={13} />
                    Installed
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => buyUpgrade(up.id)}
                    disabled={locked || !canAfford}
                    className="min-h-[32px] px-2.5 rounded-lg bg-[#1d615c] hover:bg-[#174f4b] disabled:bg-[#d6d0c4] disabled:text-[#6e7d79] text-[#f7f5f0] text-[11px] font-medium tabular-nums whitespace-nowrap shrink-0 flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
                  >
                    {locked ? (
                      <>
                        <Lock size={11} />
                        Lv {up.unlockLevel}
                      </>
                    ) : (
                      `${up.price}`
                    )}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Average Colony Wellbeing */}
      <div className={memorial.length > 0 ? 'pb-3.5 mb-3.5 border-b border-[#192422]/10' : ''}>
        <div className="text-xs font-semibold text-[#192422] mb-2">Average Fish Wellbeing</div>
        <div className="grid grid-cols-3 gap-2 text-center">
          <MiniStat label="Fullness" value={`${Math.round(100 - stats.avgHunger)}%`} />
          <MiniStat label="Health" value={`${Math.round(stats.avgHealth)}%`} />
          <MiniStat label="Happiness" value={`${Math.round(stats.avgHappiness)}%`} />
        </div>
      </div>

      {/* Memorial Log (only appears if fish have passed away) */}
      {memorial.length > 0 && (
        <div>
          <div className="text-xs font-semibold text-[#6e463e] flex items-center gap-1.5 mb-1.5">
            <AlertTriangle size={12} className="text-[#b9533e]" />
            Memorial Log
          </div>
          <div className="space-y-1 max-h-28 overflow-y-auto pr-1">
            {memorial.slice(0, 5).map((entry) => (
              <div
                key={`${entry.id}_${entry.lostAt}`}
                className="flex items-center justify-between gap-2 text-[11px] py-1 border-b border-[#192422]/6 last:border-0"
              >
                <span className="font-medium text-[#32403d] truncate">
                  {entry.nickname} ({FISH_SPECIES_MAP[entry.speciesId]?.name})
                </span>
                <span className="text-[#8c5a4f] shrink-0">{entry.cause}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </DrawerShell>
  );
}

function ChemistryMeter({
  label,
  value,
  status,
  color,
  warn,
}: {
  label: string;
  value: number;
  status: string;
  color: string;
  warn?: boolean;
}) {
  return (
    <div>
      <div className="flex items-center justify-between text-xs mb-1">
        <span className="text-[#32403d]">{label}</span>
        <span className={`tabular-nums font-medium ${warn ? 'text-[#b9533e]' : 'text-[#4a5956]'}`}>
          {value}% · {status}
        </span>
      </div>
      <div className="h-1.5 rounded-full bg-[#e3dfd4] overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{ width: `${Math.max(3, value)}%`, backgroundColor: color }}
        />
      </div>
    </div>
  );
}

function ChemChip({
  label,
  value,
  warn,
  tone,
}: {
  label: string;
  value: string;
  warn?: boolean;
  tone: 'ok' | 'warn' | 'crit';
}) {
  const valColor =
    tone === 'crit' ? 'text-[#b9533e]' : tone === 'warn' ? 'text-[#a36c24]' : 'text-[#192422]';
  const bg = warn ? 'bg-[#f4e9e4]' : 'bg-[#ebe7de]';
  return (
    <div className={`py-1.5 px-1 rounded-lg text-center ${bg}`}>
      <div className={`text-[11px] font-semibold tabular-nums leading-tight ${valColor}`}>
        {value}
      </div>
      <div className="text-[10px] text-[#6e7d79] leading-tight">{label}</div>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="py-2 rounded-xl bg-[#ebe7de]">
      <div className="text-sm font-semibold text-[#192422] tabular-nums">{value}</div>
      <div className="text-[11px] text-[#6e7d79]">{label}</div>
    </div>
  );
}
