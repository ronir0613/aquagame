import { Check, Gift } from 'lucide-react';
import { GAME_GOALS } from '../../data/gameplay';
import { computeGoalCurrent, useGameStore } from '../../store/gameStore';
import { DrawerShell } from './DrawerShell';

export function GoalsPanel() {
  const progress = useGameStore((s) => s.progress);
  const fish = useGameStore((s) => s.fish);
  const ownedUpgrades = useGameStore((s) => s.ownedUpgrades);
  const claimGoalReward = useGameStore((s) => s.claimGoalReward);

  const stateSlice = { progress, fish, ownedUpgrades };
  const completedCount = progress.claimedGoalIds.length;

  // Sort: claimable first, then active, then claimed
  const ordered = [...GAME_GOALS].sort((a, b) => {
    const aClaimed = progress.claimedGoalIds.includes(a.id);
    const bClaimed = progress.claimedGoalIds.includes(b.id);
    const aReady = !aClaimed && computeGoalCurrent(a.id, stateSlice) >= a.target;
    const bReady = !bClaimed && computeGoalCurrent(b.id, stateSlice) >= b.target;
    if (aReady !== bReady) return aReady ? -1 : 1;
    if (aClaimed !== bClaimed) return aClaimed ? 1 : -1;
    return 0;
  });

  return (
    <DrawerShell
      title="Aquarium Goals"
      subtitle={`${completedCount} of ${GAME_GOALS.length} completed · Level ${progress.level}`}
    >
      <div className="divide-y divide-[#192422]/8">
        {ordered.map((goal) => {
          const current = Math.min(goal.target, computeGoalCurrent(goal.id, stateSlice));
          const claimed = progress.claimedGoalIds.includes(goal.id);
          const ready = !claimed && current >= goal.target;
          const pct = Math.round((current / goal.target) * 100);

          return (
            <div key={goal.id} className="py-3 first:pt-1">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <h3
                      className={`text-sm font-semibold truncate ${
                        claimed ? 'text-[#6e7d79] line-through' : 'text-[#192422]'
                      }`}
                    >
                      {goal.title}
                    </h3>
                  </div>
                  <p className="text-[11px] text-[#4a5956] mt-0.5 leading-snug">
                    {goal.description}
                  </p>
                </div>

                {claimed ? (
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#1d615c] shrink-0 pt-0.5">
                    <Check size={13} />
                    Done
                  </span>
                ) : ready ? (
                  <button
                    type="button"
                    onClick={() => claimGoalReward(goal.id)}
                    className="min-h-[34px] px-3 rounded-xl bg-[#a36c24] hover:bg-[#8c5c1d] text-[#f7f5f0] text-xs font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                  >
                    <Gift size={13} />
                    Claim
                  </button>
                ) : (
                  <span className="text-xs font-medium text-[#6e7d79] tabular-nums shrink-0 pt-0.5">
                    {current}/{goal.target}
                  </span>
                )}
              </div>

              {!claimed && (
                <div className="mt-2 h-1.5 rounded-full bg-[#e3dfd4] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${Math.max(ready ? 100 : 4, pct)}%`,
                      backgroundColor: ready ? '#a36c24' : '#1d615c',
                    }}
                  />
                </div>
              )}

              <div className="mt-1.5 text-[11px] text-[#6e7d79] tabular-nums">
                Reward: +{goal.rewardCoins} coins · +{goal.rewardXp} XP
                {goal.rewardFood ? ` · +${goal.rewardFood} food` : ''}
              </div>
            </div>
          );
        })}
      </div>
    </DrawerShell>
  );
}
