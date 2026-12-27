import { AlertTriangle, Moon, Settings, SlidersHorizontal, Sun, Volume2, VolumeX } from 'lucide-react';
import { useGameStore } from '../../store/gameStore';
import { getTankHealthAlerts, getUsedCapacity } from '../../systems/AquariumSystem';
import { formatTimeOfDay, getPhaseLabel } from '../../utils/dayNight';

/**
 * Compact single-row top bar with brand mark, unboxed live metrics + XP progression strip,
 * live day/night clock, View/Atmosphere popover trigger, Audio toggle, and Settings button.
 */
export function TopBar() {
  const coins = useGameStore((s) => Math.floor(s.coins));
  const temperature = useGameStore((s) => s.conditions.temperature);
  const cleanliness = useGameStore((s) => Math.round(s.conditions.cleanliness));
  const capacity = useGameStore((s) => s.conditions.capacity);
  const fish = useGameStore((s) => s.fish);
  const progress = useGameStore((s) => s.progress);
  const muted = useGameStore((s) => s.settings.muted);
  const gameSpeed = useGameStore((s) => s.settings.gameSpeed);
  const timeOfDay = useGameStore((s) => s.settings.timeOfDay);
  const activePanel = useGameStore((s) => s.activePanel);
  const viewMenuOpen = useGameStore((s) => s.viewMenuOpen);
  const toggleMute = useGameStore((s) => s.toggleMute);
  const setActivePanel = useGameStore((s) => s.setActivePanel);
  const setViewMenuOpen = useGameStore((s) => s.setViewMenuOpen);

  const conditions = useGameStore((s) => s.conditions);
  const usedCap = getUsedCapacity(fish);
  const alerts = getTankHealthAlerts(conditions, fish);
  const topAlert = alerts[0] ?? null;
  const xpPct = Math.min(100, Math.round((progress.xp / Math.max(1, progress.xpToNext)) * 100));
  const phase = getPhaseLabel(timeOfDay);
  const isNight = phase === 'Night' || phase === 'Dusk';

  return (
    <header className="fixed top-0 inset-x-0 z-20 safe-top safe-left safe-right pointer-events-none">
      <div className="mx-auto max-w-[1440px] flex items-center justify-between gap-3 px-3 py-2.5 md:px-6 md:py-3">
        {/* Zone 1: Brand Wordmark */}
        <div
          className="pointer-events-auto flex items-center gap-2 px-3 py-2 rounded-xl border shadow-sm"
          style={{
            backgroundColor: 'var(--surface-panel)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <span
            title="LastVector Game Studio"
            className="relative w-6 h-6 rounded-md bg-black text-white text-[9px] font-bold tracking-tight flex items-center justify-center shrink-0 leading-none"
          >
            <span className="absolute top-[3px] left-[3px] w-1.5 h-1.5 border-t border-l border-white/80" aria-hidden="true" />
            <span className="absolute bottom-[3px] right-[3px] w-1.5 h-1.5 border-b border-r border-white/80" aria-hidden="true" />
            LV
          </span>
          <span className="font-display text-lg md:text-xl font-semibold tracking-tight text-[#192422] whitespace-nowrap shrink-0 leading-none">
            Fish Out
          </span>
        </div>

        {/* Zone 2: Clean Unboxed Status Metrics + Compact XP Bar */}
        <div
          className="pointer-events-auto hidden sm:flex items-center gap-2.5 md:gap-3.5 px-4 py-1.5 rounded-xl border shadow-sm text-xs md:text-sm tabular-nums text-[#4a5956]"
          style={{
            backgroundColor: 'var(--surface-panel)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <span className="font-semibold text-[#a36c24] whitespace-nowrap shrink-0">
            {coins.toLocaleString()} coins
          </span>
          <span aria-hidden="true" className="text-[#b5b3aa]">·</span>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className="whitespace-nowrap font-medium text-[#192422]">
              Lv {progress.level}
            </span>
            <div className="w-12 h-1.5 rounded-full bg-[#e0dbd0] overflow-hidden" title={`${progress.xp}/${progress.xpToNext} XP`}>
              <div
                className="h-full rounded-full bg-[#1d615c] transition-all duration-300"
                style={{ width: `${Math.max(5, xpPct)}%` }}
              />
            </div>
          </div>
          <span aria-hidden="true" className="text-[#b5b3aa]">·</span>
          <span
            className={`whitespace-nowrap shrink-0 ${
              cleanliness < 50 ? 'text-[#b9533e] font-medium' : ''
            }`}
          >
            {cleanliness}% clean
          </span>
          <span aria-hidden="true" className="text-[#b5b3aa]">·</span>
          <span className="whitespace-nowrap shrink-0">{temperature.toFixed(1)}°C</span>
          <span aria-hidden="true" className="hidden md:inline text-[#b5b3aa]">·</span>
          <span className="hidden md:inline whitespace-nowrap shrink-0">
            {usedCap}/{capacity} space
          </span>
          <span aria-hidden="true" className="text-[#b5b3aa]">·</span>
          <button
            type="button"
            onClick={() => setViewMenuOpen(!viewMenuOpen)}
            title={`Time of day: ${phase} (click to adjust)`}
            className="flex items-center gap-1 whitespace-nowrap shrink-0 text-[#192422] hover:text-[#1d615c] cursor-pointer"
          >
            {isNight ? (
              <Moon size={13} className="text-[#3e6485]" />
            ) : (
              <Sun size={13} className="text-[#c28229]" />
            )}
            <span>{formatTimeOfDay(timeOfDay)}</span>
          </button>
          {gameSpeed > 1 && (
            <>
              <span aria-hidden="true" className="text-[#b5b3aa]">·</span>
              <span className="font-semibold text-[#a36c24] whitespace-nowrap shrink-0">
                {gameSpeed}×
              </span>
            </>
          )}
          {topAlert && (
            <>
              <span aria-hidden="true" className="text-[#b5b3aa]">·</span>
              <button
                type="button"
                onClick={() => setActivePanel('care')}
                className={`flex items-center gap-1 whitespace-nowrap shrink-0 font-semibold cursor-pointer ${
                  topAlert.severity === 'critical' ? 'text-[#b9533e]' : 'text-[#a36c24]'
                }`}
              >
                <AlertTriangle size={13} />
                <span>{topAlert.label}</span>
              </button>
            </>
          )}
        </div>

        {/* Mobile compact coin & level readout */}
        <div
          className="pointer-events-auto sm:hidden flex items-center gap-2 px-3 py-2 rounded-xl border shadow-sm text-xs tabular-nums"
          style={{
            backgroundColor: 'var(--surface-panel)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <span className="font-semibold text-[#a36c24] whitespace-nowrap shrink-0">
            {coins} coins
          </span>
          <span aria-hidden="true" className="text-[#b5b3aa]">·</span>
          <span className="text-[#192422] font-medium whitespace-nowrap shrink-0">
            Lv {progress.level}
          </span>
          <span aria-hidden="true" className="text-[#b5b3aa]">·</span>
          <span className="flex items-center gap-1 text-[#4a5956] whitespace-nowrap shrink-0">
            {isNight ? <Moon size={12} /> : <Sun size={12} className="text-[#c28229]" />}
            {formatTimeOfDay(timeOfDay)}
          </span>
        </div>

        {/* Zone 3: View/Mood, Audio & Settings */}
        <div
          className="pointer-events-auto flex items-center gap-0.5 p-1 rounded-xl border shadow-sm shrink-0"
          style={{
            backgroundColor: 'var(--surface-panel)',
            borderColor: 'var(--border-subtle)',
          }}
        >
          <button
            type="button"
            onClick={() => setViewMenuOpen(!viewMenuOpen)}
            aria-label="Atmosphere and camera options"
            title="Atmosphere & Camera"
            className={`min-w-[36px] min-h-[36px] px-2 flex items-center justify-center gap-1 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
              viewMenuOpen
                ? 'bg-[#1d615c] text-[#f7f5f0]'
                : 'text-[#3b4a47] hover:bg-[#e5e0d5]'
            }`}
          >
            <SlidersHorizontal size={16} />
            <span className="hidden md:inline">View</span>
          </button>
          <button
            type="button"
            onClick={toggleMute}
            aria-label={muted ? 'Unmute sound' : 'Mute sound'}
            title={muted ? 'Unmute sound' : 'Mute sound'}
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg text-[#3b4a47] hover:bg-[#e5e0d5] transition-colors cursor-pointer"
          >
            {muted ? <VolumeX size={17} /> : <Volume2 size={17} className="text-[#1d615c]" />}
          </button>
          <button
            type="button"
            onClick={() => setActivePanel('settings')}
            aria-label="Settings"
            title="Settings"
            className={`min-w-[36px] min-h-[36px] flex items-center justify-center rounded-lg transition-colors cursor-pointer ${
              activePanel === 'settings'
                ? 'bg-[#1d615c] text-[#f7f5f0]'
                : 'text-[#3b4a47] hover:bg-[#e5e0d5]'
            }`}
          >
            <Settings size={17} />
          </button>
        </div>
      </div>
    </header>
  );
}
