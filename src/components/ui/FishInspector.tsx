import { useState } from 'react';
import { AlertTriangle, Check, Heart, HeartPulse, Pencil, Sparkles, Trash2, Video, X } from 'lucide-react';
import { FISH_SPECIES_MAP } from '../../data/fish';
import { useGameStore } from '../../store/gameStore';
import { getAilmentInfo } from '../../systems/AquariumSystem';
import { FishIllustration } from './FishIllustration';

/**
 * Floating contextual inspector for an individual fish when tapped in Observe mode.
 * Now supports petting (happy wiggle + heart burst + XP), dropping food right above it, and Follow Cam!
 */
export function FishInspector() {
  const selectedFishId = useGameStore((s) => s.selectedFishId);
  const followFishId = useGameStore((s) => s.followFishId);
  const fish = useGameStore((s) => s.fish.find((f) => f.id === selectedFishId) ?? null);
  const selectFish = useGameStore((s) => s.selectFish);
  const toggleFollowFish = useGameStore((s) => s.toggleFollowFish);
  const petFish = useGameStore((s) => s.petFish);
  const dropFoodAtFish = useGameStore((s) => s.dropFoodAtFish);
  const treatFish = useGameStore((s) => s.treatFish);
  const medicineCount = useGameStore((s) => s.medicineCount);
  const renameFish = useGameStore((s) => s.renameFish);
  const rehomeFish = useGameStore((s) => s.rehomeFish);
  const canRehome = useGameStore((s) => s.fish.length > 1);

  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState('');

  if (!fish) return null;

  const species = FISH_SPECIES_MAP[fish.speciesId];
  const ageMin = Math.floor(fish.ageSeconds / 60);
  const fullness = Math.round(100 - fish.hunger);
  const isFollowing = followFishId === fish.id;
  const ailmentInfo = getAilmentInfo(fish.ailment);
  const needsCare = Boolean(ailmentInfo) || fish.health < 70;
  const healthColor = fish.health < 45 ? '#b9533e' : fish.health < 72 ? '#c49041' : '#4a7c59';

  const startEdit = () => {
    setDraftName(fish.nickname);
    setEditingName(true);
  };

  const commitEdit = () => {
    if (draftName.trim()) {
      renameFish(fish.id, draftName);
    }
    setEditingName(false);
  };

  return (
    <aside
      aria-label="Fish details"
      className="panel-enter fixed z-30 left-3 right-3 bottom-[86px] md:left-5 md:right-auto md:bottom-24 md:w-[310px] rounded-2xl border shadow-lg p-4 safe-bottom"
      style={{
        backgroundColor: 'var(--surface-panel)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-16 h-12 rounded-xl bg-[#dce6e4] flex items-center justify-center shrink-0">
            <FishIllustration speciesId={fish.speciesId} className="w-14 h-9" />
          </div>
          <div className="min-w-0">
            {editingName ? (
              <div className="flex items-center gap-1">
                <input
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && commitEdit()}
                  maxLength={20}
                  autoFocus
                  className="w-28 px-2 py-0.5 text-sm font-semibold rounded border border-[#1d615c] bg-white text-[#192422] outline-none"
                />
                <button
                  type="button"
                  onClick={commitEdit}
                  className="p-1 text-[#1d615c] cursor-pointer"
                  aria-label="Save name"
                >
                  <Check size={15} />
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-1.5">
                <h3 className="font-display text-lg font-semibold text-[#192422] truncate leading-tight">
                  {fish.nickname}
                </h3>
                <button
                  type="button"
                  onClick={startEdit}
                  aria-label="Rename fish"
                  className="p-1 text-[#6e7d79] hover:text-[#192422] cursor-pointer"
                >
                  <Pencil size={12} />
                </button>
              </div>
            )}
            <div className="text-xs text-[#4a5956] truncate">
              {species.name} · {fish.growthStage}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => selectFish(null)}
          aria-label="Close inspector"
          className="p-1.5 rounded-lg text-[#6e7d79] hover:bg-[#e5e0d5] hover:text-[#192422] cursor-pointer"
        >
          <X size={16} />
        </button>
      </div>

      {/* Ailment Alert Banner */}
      {ailmentInfo && (
        <div className="mt-2.5 p-2 rounded-xl bg-[#f3e3df] border border-[#b9533e]/25 flex items-start gap-2 text-[11px] text-[#8c3526]">
          <AlertTriangle size={14} className="shrink-0 mt-0.5 text-[#b9533e]" />
          <div>
            <div className="font-semibold">{ailmentInfo.label}</div>
            <div className="text-[#6e463e] leading-snug">{ailmentInfo.hint}</div>
          </div>
        </div>
      )}

      {/* Stat bars */}
      <div className="mt-3 space-y-2 text-xs">
        <StatRow label="Fullness" value={fullness} color={fullness < 30 ? '#b9533e' : '#c2803e'} />
        <StatRow label="Health" value={Math.round(fish.health)} color={healthColor} />
        <StatRow label="Happiness" value={Math.round(fish.happiness)} color="#1d615c" />
      </div>

      {/* Playful metadata */}
      <div className="mt-2.5 pt-2.5 border-t border-[#192422]/10 text-[11px] text-[#4a5956] space-y-1">
        <div>
          Zone: <span className="text-[#192422] capitalize">{species.preferredZone}</span>
          {' · '}
          Age: <span className="text-[#192422] tabular-nums">{ageMin}m</span>
          {' · '}
          Temp:{' '}
          <span className="text-[#192422] tabular-nums">
            {species.idealTempMin}–{species.idealTempMax}°C
          </span>
        </div>
        <p className="leading-relaxed text-[#6e7d79]">{species.compatibilityNote}</p>
      </div>

      {/* Interactive Fish Actions */}
      <div className="mt-3 grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={() => petFish(fish.id)}
          className="min-h-[36px] px-2.5 rounded-xl bg-[#b9533e] hover:bg-[#9f4432] text-[#f7f5f0] text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <Heart size={13} />
          Pet (+2)
        </button>
        <button
          type="button"
          onClick={() => dropFoodAtFish(fish.id)}
          className="min-h-[36px] px-2.5 rounded-xl bg-[#1d615c] hover:bg-[#174f4b] text-[#f7f5f0] text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <Sparkles size={13} />
          Snack
        </button>
      </div>

      {needsCare && (
        <button
          type="button"
          onClick={() => treatFish(fish.id)}
          disabled={medicineCount < 1}
          className="mt-1.5 w-full min-h-[36px] px-2.5 rounded-xl bg-[#8c3526] hover:bg-[#732a1d] disabled:bg-[#dfdacf] disabled:text-[#6e7d79] text-[#f7f5f0] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:cursor-not-allowed"
        >
          <HeartPulse size={13} />
          Treat ({medicineCount} left)
        </button>
      )}

      <div className="mt-1.5 flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => toggleFollowFish(fish.id)}
          className={`flex-1 min-h-[34px] px-2.5 rounded-xl text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
            isFollowing
              ? 'bg-[#a36c24] text-[#f7f5f0]'
              : 'bg-[#ebe7de] hover:bg-[#e0dad0] text-[#192422]'
          }`}
        >
          <Video size={13} />
          {isFollowing ? 'Following' : 'Follow cam'}
        </button>
        {canRehome && (
          <button
            type="button"
            onClick={() => rehomeFish(fish.id)}
            title="Rehome for 50% coin refund"
            className="min-h-[34px] px-3 rounded-xl bg-[#ebe7de] hover:bg-[#ebd7d2] text-[#4a5956] hover:text-[#b9533e] text-xs font-medium flex items-center gap-1 transition-colors cursor-pointer"
          >
            <Trash2 size={13} />
            +{Math.floor(species.price * 0.5)}
          </button>
        )}
      </div>
    </aside>
  );
}

function StatRow({ label, value, color }: { label: string; value: number; color: string }) {
  return (
    <div>
      <div className="flex justify-between mb-1 text-[11px]">
        <span className="text-[#4a5956]">{label}</span>
        <span className="font-medium text-[#192422] tabular-nums">{value}%</span>
      </div>
      <div className="h-1.5 rounded-full bg-[#e3dfd4] overflow-hidden">
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{ width: `${Math.max(4, value)}%`, backgroundColor: color }}
        />
      </div>
    </div>
  );
}
