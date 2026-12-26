import { Camera, Clock, EyeOff, Gauge, Moon, Pause, Play, Sun, Sunrise, Sunset, Video, X } from 'lucide-react';
import { CAMERA_PRESETS, LIGHTING_MOODS } from '../../data/gameplay';
import { useGameStore } from '../../store/gameStore';
import type { LightingMood } from '../../types/game';
import { formatTimeOfDay, getPhaseLabel } from '../../utils/dayNight';

const MOOD_ICONS: Record<LightingMood, React.ReactNode> = {
  dawn: <Sunrise size={14} />,
  daylight: <Sun size={14} />,
  golden: <Sunset size={14} />,
  moonlight: <Moon size={14} />,
};

/**
 * Compact floating popover opened from the top bar View button.
 * Lets players control the 24h Day/Night cycle, Camera Angle, Tank Pace, or snap a PNG photo.
 */
export function ViewMenu() {
  const open = useGameStore((s) => s.viewMenuOpen);
  const lightingMood = useGameStore((s) => s.settings.lightingMood);
  const timeOfDay = useGameStore((s) => s.settings.timeOfDay);
  const autoDayNight = useGameStore((s) => s.settings.autoDayNight);
  const gameSpeed = useGameStore((s) => s.settings.gameSpeed);
  const cameraPreset = useGameStore((s) => s.cameraPreset);
  const setViewMenuOpen = useGameStore((s) => s.setViewMenuOpen);
  const setLightingMood = useGameStore((s) => s.setLightingMood);
  const setTimeOfDay = useGameStore((s) => s.setTimeOfDay);
  const toggleAutoDayNight = useGameStore((s) => s.toggleAutoDayNight);
  const setCameraPreset = useGameStore((s) => s.setCameraPreset);
  const setGameSpeed = useGameStore((s) => s.setGameSpeed);
  const togglePhotoMode = useGameStore((s) => s.togglePhotoMode);
  const requestPhotoSnapshot = useGameStore((s) => s.requestPhotoSnapshot);

  if (!open) return null;

  const phaseLabel = getPhaseLabel(timeOfDay);

  return (
    <div
      role="dialog"
      aria-label="View and atmosphere options"
      className="panel-enter fixed z-30 right-3 top-[60px] md:right-6 md:top-[66px] w-[286px] max-w-[calc(100vw-24px)] rounded-2xl border shadow-xl p-3.5"
      style={{
        backgroundColor: 'var(--surface-panel)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      <div className="flex items-center justify-between mb-2.5">
        <span className="font-display text-base font-semibold text-[#192422]">
          Day Cycle & View
        </span>
        <button
          type="button"
          onClick={() => setViewMenuOpen(false)}
          aria-label="Close view menu"
          className="p-1 rounded-lg text-[#6e7d79] hover:bg-[#e5e0d5] hover:text-[#192422] cursor-pointer"
        >
          <X size={15} />
        </button>
      </div>

      {/* Continuous 24h Day & Night Cycle */}
      <div className="mb-3 pb-3 border-b border-[#192422]/10">
        <div className="flex items-center justify-between mb-2">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[#192422] tabular-nums">
            <Clock size={13} className="text-[#1d615c]" />
            <span>{formatTimeOfDay(timeOfDay)}</span>
            <span className="text-[#6e7d79]">· {phaseLabel}</span>
          </div>
          <button
            type="button"
            onClick={toggleAutoDayNight}
            className={`min-h-[26px] px-2 rounded-lg text-[11px] font-medium flex items-center gap-1 transition-colors cursor-pointer ${
              autoDayNight
                ? 'bg-[#1d615c] text-[#f7f5f0]'
                : 'bg-[#ebe7de] hover:bg-[#e0dad0] text-[#4a5956]'
            }`}
          >
            {autoDayNight ? <Pause size={10} /> : <Play size={10} />}
            {autoDayNight ? 'Auto On' : 'Auto Off'}
          </button>
        </div>

        <input
          type="range"
          min={0}
          max={23.95}
          step={0.1}
          value={timeOfDay}
          onChange={(e) => setTimeOfDay(parseFloat(e.target.value))}
          aria-label="Time of day"
          className="w-full mb-2"
        />

        <div className="grid grid-cols-2 gap-1.5">
          {LIGHTING_MOODS.map((m) => {
            const active = !autoDayNight && lightingMood === m.id && Math.abs(timeOfDay - m.targetHour) < 0.8;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setLightingMood(m.id)}
                className={`min-h-[34px] px-2.5 rounded-xl text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#1d615c] text-[#f7f5f0]'
                    : 'bg-[#ebe7de] hover:bg-[#e0dad0] text-[#192422]'
                }`}
              >
                {MOOD_ICONS[m.id]}
                <span>{m.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Camera View Presets */}
      <div className="mb-3">
        <div className="text-[11px] font-medium text-[#6e7d79] mb-1.5 flex items-center gap-1">
          <Video size={12} />
          Camera View
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          {CAMERA_PRESETS.map((p) => {
            const active = cameraPreset === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => setCameraPreset(p.id)}
                className={`min-h-[34px] px-2.5 rounded-xl text-xs font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#1d615c] text-[#f7f5f0]'
                    : 'bg-[#ebe7de] hover:bg-[#e0dad0] text-[#192422]'
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Game Pace */}
      <div className="mb-3">
        <div className="text-[11px] font-medium text-[#6e7d79] mb-1.5 flex items-center gap-1">
          <Gauge size={12} />
          Tank Pace
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {([1, 2, 4] as const).map((spd) => (
            <button
              key={spd}
              type="button"
              onClick={() => setGameSpeed(spd)}
              className={`min-h-[34px] rounded-xl text-xs font-semibold tabular-nums transition-colors cursor-pointer ${
                gameSpeed === spd
                  ? 'bg-[#a36c24] text-[#f7f5f0]'
                  : 'bg-[#ebe7de] hover:bg-[#e0dad0] text-[#192422]'
              }`}
            >
              {spd}×
            </button>
          ))}
        </div>
      </div>

      {/* Photo Mode (Hide All UI) & High-Res Snapshots */}
      <div className="space-y-1.5">
        <button
          type="button"
          onClick={togglePhotoMode}
          className="w-full min-h-[38px] px-3 rounded-xl bg-[#1d615c] hover:bg-[#174f4b] text-[#f7f5f0] text-xs font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
        >
          <EyeOff size={14} />
          Hide All UI · Photo Mode
        </button>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => requestPhotoSnapshot(2)}
            className="min-h-[34px] px-2.5 rounded-xl bg-[#192422] hover:bg-[#2a3836] text-[#f7f5f0] text-[11px] font-medium flex items-center justify-center gap-1 transition-colors cursor-pointer"
          >
            <Camera size={13} />
            2× HD PNG
          </button>
          <button
            type="button"
            onClick={() => requestPhotoSnapshot(4)}
            className="min-h-[34px] px-2.5 rounded-xl bg-[#192422] hover:bg-[#2a3836] text-[#f7f5f0] text-[11px] font-medium flex items-center justify-center gap-1 transition-colors cursor-pointer"
          >
            <Camera size={13} />
            4K PNG
          </button>
        </div>
      </div>
    </div>
  );
}
