import { FISH_SPECIES } from '../../data/fish';
import { useGameStore } from '../../store/gameStore';
import { DrawerShell } from '../ui/DrawerShell';
import { FishIllustration } from '../ui/FishIllustration';

export function CollectionPanel() {
  const discovered = useGameStore((s) => s.progress.discoveredSpecies);
  const counts = useGameStore((s) => s.progress.speciesCounts);
  const fish = useGameStore((s) => s.fish);

  const pct = Math.round((discovered.length / FISH_SPECIES.length) * 100);

  return (
    <DrawerShell
      title="Collection Book"
      subtitle={`${discovered.length} of ${FISH_SPECIES.length} species discovered · ${pct}%`}
    >
      <div className="h-1.5 rounded-full bg-[#e3dfd4] overflow-hidden mb-3.5">
        <div
          className="h-full rounded-full bg-[#1d615c] transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>

      <div className="divide-y divide-[#192422]/8">
        {FISH_SPECIES.map((species) => {
          const isFound = discovered.includes(species.id);
          const activeFish = fish.filter((f) => f.speciesId === species.id);
          const totalSeen = counts[species.id] ?? 0;

          // Highest growth stage currently in tank
          const stageOrder = ['Juvenile', 'Young', 'Adult', 'Mature'] as const;
          let bestStage: string | null = null;
          if (activeFish.length > 0) {
            bestStage = activeFish.reduce((best, f) =>
              stageOrder.indexOf(f.growthStage) > stageOrder.indexOf(best as typeof f.growthStage)
                ? f.growthStage
                : best
            , activeFish[0].growthStage);
          }

          return (
            <div key={species.id} className="py-3 first:pt-1 flex items-center gap-3">
              <div
                className={`w-[74px] h-[52px] rounded-xl flex items-center justify-center shrink-0 ${
                  isFound ? 'bg-[#dce7e5]' : 'bg-[#e6e2d8]'
                }`}
              >
                <FishIllustration
                  speciesId={species.id}
                  className="w-[62px] h-[38px]"
                  silhouette={!isFound}
                />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <h3
                    className={`text-sm font-semibold truncate ${
                      isFound ? 'text-[#192422]' : 'text-[#6e7d79]'
                    }`}
                  >
                    {isFound ? species.name : 'Undiscovered'}
                  </h3>
                  <span className="text-[11px] text-[#6e7d79] shrink-0">
                    {species.rarity}
                  </span>
                </div>
                {isFound ? (
                  <>
                    <div className="text-[11px] italic text-[#6e7d79] truncate">
                      {species.scientificName}
                    </div>
                    <p className="text-[11px] text-[#4a5956] leading-snug mt-1">
                      {species.description}
                    </p>
                    <div className="text-[11px] text-[#1d615c] mt-1 tabular-nums">
                      Raised: {totalSeen}
                      {activeFish.length > 0 ? ` · In tank: ${activeFish.length}` : ''}
                      {bestStage ? ` · Stage: ${bestStage}` : ''}
                    </div>
                  </>
                ) : (
                  <p className="text-[11px] text-[#6e7d79] mt-0.5">
                    Unlocks in the Fish Shop at Level {species.unlockLevel}.
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </DrawerShell>
  );
}
