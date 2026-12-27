import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Droplets,
  Equal,
  Eye,
  Fish,
  Mountain,
  Move,
  RotateCcw,
  RotateCw,
  ShoppingBag,
  Sparkles,
  Target,
  Trash2,
  Trees,
  Waves,
  X,
} from 'lucide-react';
import { DECORATION_MAP } from '../../data/decorations';
import { FOOD_TYPES } from '../../data/gameplay';
import { getClaimableGoalsCount, useGameStore } from '../../store/gameStore';
import { getTankHealthAlerts } from '../../systems/AquariumSystem';
import { canClaimDailyReward } from '../../systems/EconomySystem';

/**
 * Unified collapsible bottom game dock.
 * Adds inline food-type selector during Feed mode and Goals tab with claimable indicator.
 */
export function BottomToolbar() {
  const interactionMode = useGameStore((s) => s.interactionMode);
  const activePanel = useGameStore((s) => s.activePanel);
  const foodCount = useGameStore((s) => s.foodCount);
  const foodInventory = useGameStore((s) => s.foodInventory);
  const selectedFoodType = useGameStore((s) => s.selectedFoodType);
  const placingType = useGameStore((s) => s.placingDecorationType);
  const selectedDecorationId = useGameStore((s) => s.selectedDecorationId);
  const decorations = useGameStore((s) => s.decorations);
  const hudCollapsed = useGameStore((s) => s.hudCollapsed);
  const progress = useGameStore((s) => s.progress);
  const fish = useGameStore((s) => s.fish);
  const ownedUpgrades = useGameStore((s) => s.ownedUpgrades);

  const setInteractionMode = useGameStore((s) => s.setInteractionMode);
  const setActivePanel = useGameStore((s) => s.setActivePanel);
  const setSelectedFoodType = useGameStore((s) => s.setSelectedFoodType);
  const toggleHudCollapsed = useGameStore((s) => s.toggleHudCollapsed);
  const selectDecoration = useGameStore((s) => s.selectDecoration);
  const startMovingDecoration = useGameStore((s) => s.startMovingDecoration);
  const rotatePlacedDecoration = useGameStore((s) => s.rotatePlacedDecoration);
  const removeDecoration = useGameStore((s) => s.removeDecoration);
  const rotatePlacement = useGameStore((s) => s.rotatePlacement);
  const cancelPlacement = useGameStore((s) => s.cancelPlacement);
  const terrainBrush = useGameStore((s) => s.terrainBrush);
  const terrainBrushSize = useGameStore((s) => s.terrainBrushSize);
  const setTerrainBrush = useGameStore((s) => s.setTerrainBrush);
  const setTerrainBrushSize = useGameStore((s) => s.setTerrainBrushSize);
  const resetCustomTerrain = useGameStore((s) => s.resetCustomTerrain);

  const conditions = useGameStore((s) => s.conditions);
  const notifications = useGameStore((s) => s.settings.notifications);
  const alertsEnabled = notifications ? notifications.enabled : true;
  const rewardReady =
    canClaimDailyReward(progress) &&
    alertsEnabled &&
    (notifications ? notifications.dailyRewardReminders : true);
  const alerts = getTankHealthAlerts(conditions, fish);
  const showCareAlerts =
    alertsEnabled && (notifications ? notifications.healthAlerts || notifications.waterAlerts : true);
  const needsCare = showCareAlerts && alerts.length > 0;
  const criticalAlerts = showCareAlerts ? alerts.filter((a) => a.severity === 'critical').length : 0;
  const claimableGoals = getClaimableGoalsCount({ progress, fish, ownedUpgrades });

  if (interactionMode === 'decorate' && placingType) {
    const def = DECORATION_MAP[placingType];
    return (
      <div className="fixed bottom-0 inset-x-0 z-30 flex justify-center safe-bottom px-3 pb-3 md:pb-5 pointer-events-none">
        <div
          className="pointer-events-auto flex items-center gap-3 px-4 py-2.5 rounded-2xl border shadow-lg max-w-[95vw]"
          style={{
            backgroundColor: 'var(--surface-panel)',
            borderColor: 'var(--border-strong)',
          }}
        >
          <div className="text-xs md:text-sm min-w-0">
            <div className="font-semibold text-[#192422] truncate">Placing {def?.name}</div>
            <div className="text-[11px] text-[#4a5956] truncate">Tap an open spot on the sand</div>
          </div>
          <button
            type="button"
            onClick={rotatePlacement}
            className="min-h-[40px] px-3 flex items-center gap-1.5 rounded-xl bg-[#ebe7de] hover:bg-[#ded9cd] text-[#192422] text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCw size={15} />
            Rotate
          </button>
          <button
            type="button"
            onClick={cancelPlacement}
            className="min-h-[40px] px-3 flex items-center gap-1.5 rounded-xl bg-[#192422] hover:bg-[#2a3836] text-[#f7f5f0] text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <X size={15} />
            Cancel
          </button>
        </div>
      </div>
    );
  }

  // Contextual bar when a placed decoration is tapped in Arrange mode
  const selectedDec = selectedDecorationId
    ? decorations.find((d) => d.id === selectedDecorationId)
    : null;
  if (interactionMode === 'arrange' && selectedDec) {
    const def = DECORATION_MAP[selectedDec.typeId];
    return (
      <div className="fixed bottom-0 inset-x-0 z-30 flex justify-center safe-bottom px-3 pb-3 md:pb-5 pointer-events-none">
        <div
          className="pointer-events-auto flex items-center gap-2 sm:gap-2.5 px-3.5 py-2.5 rounded-2xl border shadow-lg max-w-[96vw] overflow-x-auto"
          style={{
            backgroundColor: 'var(--surface-panel)',
            borderColor: 'var(--border-strong)',
          }}
        >
          <div className="text-xs min-w-0 pr-1">
            <div className="font-semibold text-[#192422] truncate">{def?.name}</div>
            <div className="text-[11px] text-[#6e7d79] capitalize truncate">
              {def?.category} · +{def?.happinessBonus} comfort
            </div>
          </div>
          <button
            type="button"
            onClick={() => startMovingDecoration(selectedDec.id)}
            className="min-h-[38px] px-2.5 flex items-center gap-1.5 rounded-xl bg-[#1d615c] hover:bg-[#174f4b] text-[#f7f5f0] text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Move size={14} />
            Move
          </button>
          <button
            type="button"
            onClick={() => rotatePlacedDecoration(selectedDec.id)}
            className="min-h-[38px] px-2.5 flex items-center gap-1.5 rounded-xl bg-[#ebe7de] hover:bg-[#ded9cd] text-[#192422] text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCw size={14} />
            Rotate
          </button>
          <button
            type="button"
            onClick={() => removeDecoration(selectedDec.id)}
            title={`Sell for +${Math.floor((def?.price ?? 0) * 0.6)} coins`}
            className="min-h-[38px] px-2.5 flex items-center gap-1 rounded-xl bg-[#ebe7de] hover:bg-[#ecd7d2] text-[#b9533e] text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Trash2 size={14} />
            Sell
          </button>
          <button
            type="button"
            onClick={() => selectDecoration(null)}
            aria-label="Done arranging item"
            className="min-h-[38px] px-2.5 flex items-center rounded-xl bg-[#192422] text-[#f7f5f0] text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
          >
            <X size={14} />
          </button>
        </div>
      </div>
    );
  }

  // Contextual floating brush bar during Free-Roam Terrain Sculpting
  if (interactionMode === 'sculpt') {
    const brushes = [
      { id: 'raise' as const, label: 'Raise', icon: <ArrowUp size={14} />, activeBg: 'bg-[#1d615c]' },
      { id: 'lower' as const, label: 'Lower', icon: <ArrowDown size={14} />, activeBg: 'bg-[#b9533e]' },
      { id: 'smooth' as const, label: 'Smooth', icon: <Waves size={14} />, activeBg: 'bg-[#3d6c87]' },
      { id: 'flatten' as const, label: 'Level', icon: <Equal size={14} />, activeBg: 'bg-[#a36c24]' },
    ];
    const sizes = [
      { label: 'S', value: 0.58 },
      { label: 'M', value: 0.95 },
      { label: 'L', value: 1.45 },
    ];
    return (
      <div className="fixed bottom-0 inset-x-0 z-30 flex flex-col items-center gap-1.5 safe-bottom px-2 pb-3 md:pb-5 pointer-events-none">
        <div
          className="pointer-events-auto flex items-center gap-1.5 px-2.5 py-2 rounded-2xl border shadow-lg max-w-[97vw] overflow-x-auto"
          style={{
            backgroundColor: 'var(--surface-panel)',
            borderColor: 'var(--border-strong)',
          }}
        >
          <div className="flex items-center gap-1 pr-1.5 border-r border-[#192422]/10 shrink-0">
            {brushes.map((b) => {
              const active = terrainBrush === b.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setTerrainBrush(b.id)}
                  className={`min-h-[38px] px-2.5 rounded-xl flex items-center gap-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active ? `${b.activeBg} text-[#f7f5f0]` : 'bg-[#ebe7de] hover:bg-[#ded9cd] text-[#192422]'
                  }`}
                >
                  {b.icon}
                  <span>{b.label}</span>
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-1 pr-1.5 border-r border-[#192422]/10 shrink-0">
            {sizes.map((sz) => {
              const active = Math.abs(terrainBrushSize - sz.value) < 0.1;
              return (
                <button
                  key={sz.label}
                  type="button"
                  onClick={() => setTerrainBrushSize(sz.value)}
                  className={`min-w-[34px] min-h-[38px] rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                    active ? 'bg-[#192422] text-[#f7f5f0]' : 'bg-[#ebe7de] hover:bg-[#ded9cd] text-[#192422]'
                  }`}
                  title={`Brush size ${sz.label}`}
                >
                  {sz.label}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={resetCustomTerrain}
            className="min-h-[38px] px-2.5 flex items-center gap-1 rounded-xl bg-[#ebe7de] hover:bg-[#ecd7d2] text-[#4a5956] hover:text-[#b9533e] text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
            title="Reset sand to current terrain preset"
          >
            <RotateCcw size={14} />
            Reset
          </button>
          <button
            type="button"
            onClick={() => setInteractionMode('inspect')}
            className="min-h-[38px] px-3 flex items-center gap-1 rounded-xl bg-[#192422] hover:bg-[#2a3836] text-[#f7f5f0] text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer"
          >
            Done
          </button>
        </div>
        <div className="text-[11px] font-medium text-[#192422] flex items-center gap-1.5">
          <Mountain size={12} className="text-[#1d615c]" />
          <span>Drag anywhere on the sand to sculpt hills, valleys & riverbeds</span>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed bottom-0 inset-x-0 z-20 flex flex-col items-center safe-bottom pointer-events-none px-2 pb-2 md:pb-4">
      {/* Inline Food Type Picker when Feed mode is active */}
      {interactionMode === 'feed' && !hudCollapsed && (
        <div
          className="pointer-events-auto mb-2 flex items-center gap-1 p-1 rounded-xl border shadow-md max-w-[95vw]"
          style={{
            backgroundColor: 'var(--surface-panel)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          {FOOD_TYPES.map((ft) => {
            const count = foodInventory[ft.id] ?? 0;
            const active = selectedFoodType === ft.id;
            return (
              <button
                key={ft.id}
                type="button"
                onClick={() => setSelectedFoodType(ft.id)}
                className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-medium flex items-center gap-1.5 whitespace-nowrap transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#1d615c] text-[#f7f5f0]'
                    : 'text-[#32403d] hover:bg-[#e5e0d5]'
                }`}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0 border border-black/15"
                  style={{ backgroundColor: ft.color }}
                  aria-hidden="true"
                />
                <span>{ft.id === 'flakes' ? 'Flakes' : ft.id === 'wafers' ? 'Wafers' : 'Shrimp'}</span>
                <span className={`tabular-nums ${active ? 'text-[#cde6e4]' : 'text-[#6e7d79]'}`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Subtle Collapse Handle */}
      <button
        type="button"
        onClick={toggleHudCollapsed}
        className="pointer-events-auto mb-1.5 px-3 py-1 rounded-full border text-[11px] font-medium text-[#4a5956] hover:text-[#192422] flex items-center gap-1 shadow-sm transition-colors cursor-pointer"
        style={{
          backgroundColor: 'var(--surface-panel)',
          borderColor: 'var(--border-subtle)',
        }}
        aria-label={hudCollapsed ? 'Show controls' : 'Hide controls'}
      >
        {hudCollapsed ? (
          <>
            <ChevronUp size={13} />
            Controls
          </>
        ) : (
          <>
            <ChevronDown size={13} />
            Hide
          </>
        )}
      </button>

      {/* Main Dock */}
      <nav
        aria-label="Aquarium actions"
        className={`pointer-events-auto w-full sm:w-auto max-w-[97vw] transition-transform duration-200 ease-out ${
          hudCollapsed ? 'translate-y-[140%] opacity-0 pointer-events-none' : 'translate-y-0 opacity-100'
        }`}
      >
        <div
          className="flex items-center justify-between sm:justify-center gap-0.5 sm:gap-1 p-1.5 rounded-2xl border shadow-md overflow-x-auto"
          style={{
            backgroundColor: 'var(--surface-panel)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <DockButton
            active={interactionMode === 'inspect' && activePanel === 'none'}
            onClick={() => {
              setInteractionMode('inspect');
              if (activePanel !== 'none') setActivePanel('none');
            }}
            icon={<Eye size={17} />}
            label="Observe"
          />

          <DockButton
            active={interactionMode === 'feed'}
            onClick={() => {
              setInteractionMode(interactionMode === 'feed' ? 'inspect' : 'feed');
              if (activePanel !== 'none') setActivePanel('none');
            }}
            icon={<Sparkles size={17} />}
            label="Feed"
            sublabel={String(foodCount)}
          />

          <DockButton
            active={interactionMode === 'arrange'}
            onClick={() => {
              setInteractionMode(interactionMode === 'arrange' ? 'inspect' : 'arrange');
              if (activePanel !== 'none') setActivePanel('none');
            }}
            icon={<Move size={17} />}
            label="Move"
          />

          <DockButton
            active={false}
            onClick={() => {
              setInteractionMode('sculpt');
              if (activePanel !== 'none') setActivePanel('none');
            }}
            icon={<Mountain size={17} />}
            label="Sculpt"
          />

          <div className="w-px h-7 bg-[#192422]/10 mx-0.5 shrink-0 hidden sm:block" aria-hidden="true" />

          <DockButton
            active={activePanel === 'fish_shop'}
            onClick={() => setActivePanel('fish_shop')}
            icon={<ShoppingBag size={17} />}
            label="Shop"
          />

          <DockButton
            active={activePanel === 'decor_shop'}
            onClick={() => setActivePanel('decor_shop')}
            icon={<Trees size={17} />}
            label="Decor"
          />

          <DockButton
            active={activePanel === 'care'}
            onClick={() => setActivePanel('care')}
            icon={<Droplets size={17} />}
            label="Care"
            attention={rewardReady || needsCare}
            badgeCount={criticalAlerts > 0 ? criticalAlerts : undefined}
          />

          <DockButton
            active={activePanel === 'goals'}
            onClick={() => setActivePanel('goals')}
            icon={<Target size={17} />}
            label="Goals"
            badgeCount={claimableGoals}
          />

          <DockButton
            active={activePanel === 'collection'}
            onClick={() => setActivePanel('collection')}
            icon={<BookOpen size={17} />}
            label="Book"
          />
        </div>

        {interactionMode === 'feed' && (
          <div className="mt-1.5 text-center text-[11px] font-medium text-[#192422] flex items-center justify-center gap-1.5">
            <Fish size={12} className="text-[#1d615c]" />
            <span>Tap anywhere on the tank to drop food</span>
          </div>
        )}
        {interactionMode === 'arrange' && (
          <div className="mt-1.5 text-center text-[11px] font-medium text-[#192422] flex items-center justify-center gap-1.5">
            <Move size={12} className="text-[#1d615c]" />
            <span>Tap any plant, rock, cave, or light to move or rotate it</span>
          </div>
        )}
      </nav>
    </div>
  );
}

interface DockButtonProps {
  active: boolean;
  onClick: () => void;
  icon: React.ReactNode;
  label: string;
  sublabel?: string;
  attention?: boolean;
  badgeCount?: number;
}

function DockButton({
  active,
  onClick,
  icon,
  label,
  sublabel,
  attention,
  badgeCount,
}: DockButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`relative min-h-[46px] min-w-[46px] sm:min-w-[68px] sm:min-h-[44px] px-1.5 sm:px-2.5 py-1.5 rounded-xl flex flex-col sm:flex-row items-center justify-center gap-0.5 sm:gap-1.5 text-[10px] sm:text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
        active
          ? 'bg-[#1d615c] text-[#f7f5f0]'
          : 'text-[#32403d] hover:bg-[#e7e2d6]'
      }`}
    >
      {icon}
      <span>{label}</span>
      {sublabel !== undefined && (
        <span
          className={`tabular-nums text-[9px] sm:text-[11px] ${
            active ? 'text-[#cde6e4]' : 'text-[#6e7d79]'
          }`}
        >
          {sublabel}
        </span>
      )}
      {attention && !active && !badgeCount && (
        <span
          aria-hidden="true"
          className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#b9533e]"
        />
      )}
      {badgeCount !== undefined && badgeCount > 0 && (
        <span className="absolute -top-1 -right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#a36c24] text-[#f7f5f0] text-[10px] font-bold flex items-center justify-center tabular-nums">
          {badgeCount}
        </span>
      )}
    </button>
  );
}
