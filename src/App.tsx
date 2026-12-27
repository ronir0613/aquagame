import { useEffect, useState } from 'react';
import { AlertTriangle, Award, Camera, Clock, Eye } from 'lucide-react';
import { FISH_SPECIES_MAP } from './data/fish';
import { AquariumScene } from './scenes/AquariumScene';
import { useGameStore } from './store/gameStore';
import { audioEngine } from './systems/AudioSystem';
import { CollectionPanel } from './components/collection/CollectionPanel';
import { DecorShopPanel } from './components/shop/DecorShopPanel';
import { FishShopPanel } from './components/shop/FishShopPanel';
import { BottomToolbar } from './components/ui/BottomToolbar';
import { CarePanel } from './components/ui/CarePanel';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { FishIllustration } from './components/ui/FishIllustration';
import { FishInspector } from './components/ui/FishInspector';
import { GoalsPanel } from './components/ui/GoalsPanel';
import { SettingsPanel } from './components/ui/SettingsPanel';
import { StudioIntro } from './components/ui/StudioIntro';
import { ToastBanner } from './components/ui/ToastBanner';
import { TopBar } from './components/ui/TopBar';
import { ViewMenu } from './components/ui/ViewMenu';
import { OfflineIndicator } from './components/ui/OfflineIndicator';

export default function App() {
  const [showIntro, setShowIntro] = useState(true);
  const activePanel = useGameStore((s) => s.activePanel);
  const photoMode = useGameStore((s) => s.photoMode);
  const discoveryCelebration = useGameStore((s) => s.discoveryCelebration);
  const awaySummary = useGameStore((s) => s.awaySummary);
  const clearDiscoveryCelebration = useGameStore((s) => s.clearDiscoveryCelebration);
  const dismissAwaySummary = useGameStore((s) => s.dismissAwaySummary);
  const setActivePanel = useGameStore((s) => s.setActivePanel);
  const togglePhotoMode = useGameStore((s) => s.togglePhotoMode);
  const requestPhotoSnapshot = useGameStore((s) => s.requestPhotoSnapshot);
  const stepSimulation = useGameStore((s) => s.stepSimulation);
  const saveNow = useGameStore((s) => s.saveNow);

  useEffect(() => {
    const initialSettings = useGameStore.getState().settings;
    audioEngine.setSoundscape(initialSettings.soundscape);
    audioEngine.setSfxEnabled(initialSettings.sfxEnabled ?? true);
    const simTimer = window.setInterval(() => {
      if (document.hidden) return;
      stepSimulation(1);
      const st = useGameStore.getState();
      if (st.settings.autoDayNight) {
        st.advanceTimeOfDay(0.06 * st.settings.gameSpeed);
      }
    }, 1000);

    const saveTimer = window.setInterval(() => {
      if (document.hidden) return;
      saveNow();
    }, 15000);

    const handleVisibility = () => {
      if (document.hidden) saveNow();
    };
    const handleBeforeUnload = () => saveNow();

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      window.clearInterval(simTimer);
      window.clearInterval(saveTimer);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('beforeunload', handleBeforeUnload);
      audioEngine.dispose();
    };
  }, [stepSimulation, saveNow]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'h' || e.key === 'H') {
        useGameStore.getState().toggleHudCollapsed();
      } else if (e.key === 'p' || e.key === 'P') {
        useGameStore.getState().togglePhotoMode();
      } else if (e.key === 'Escape') {
        const s = useGameStore.getState();
        if (s.photoMode) s.togglePhotoMode();
        else if (s.viewMenuOpen) s.setViewMenuOpen(false);
        else if (s.placingDecorationType) s.cancelPlacement();
        else if (s.selectedDecorationId) s.selectDecoration(null);
        else if (s.selectedFishId) s.selectFish(null);
        else if (s.activePanel !== 'none') s.setActivePanel('none');
        else if (s.interactionMode !== 'inspect') s.setInteractionMode('inspect');
      }
    };
    const onGlobalButtonClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const btn = target?.closest('button');
      if (!btn || btn.disabled) return;
      audioEngine.playClick();
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('click', onGlobalButtonClick, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('click', onGlobalButtonClick, true);
    };
  }, []);

  return (
    <ErrorBoundary>
      <main className="relative w-full h-full overflow-hidden select-none bg-[#e5e1d7]">
        {/* Full-viewport 3D Aquarium */}
        <div className="absolute inset-0">
          <AquariumScene />
        </div>

        {/* LastVector Game Studio Intro & Welcome Reveal */}
        {showIntro && (
          <StudioIntro
            onEnter={(enableAudio) => {
              useGameStore.getState().updateSettings({ muted: !enableAudio });
              setShowIntro(false);
            }}
          />
        )}

        {/* Non-obtrusive HUD (completely hidden in Photo Mode & Intro) */}
        {!photoMode && !showIntro && (
          <>
            <TopBar />
            <OfflineIndicator />
            <ViewMenu />
            <ToastBanner />

            {/* Individual Fish Inspector */}
            <FishInspector />

            {/* Contextual Panels / Bottom Sheets */}
            {activePanel === 'fish_shop' && <FishShopPanel />}
            {activePanel === 'decor_shop' && <DecorShopPanel />}
            {activePanel === 'care' && <CarePanel />}
            {activePanel === 'goals' && <GoalsPanel />}
            {activePanel === 'collection' && <CollectionPanel />}
            {activePanel === 'settings' && <SettingsPanel />}

            {/* Unified Collapsible Bottom Dock */}
            <BottomToolbar />
          </>
        )}

        {/* Whisper-quiet Photo Mode Bar (never captured in WebGL PNG) */}
        {photoMode && (
          <div className="fixed bottom-4 inset-x-0 z-40 flex justify-center safe-bottom px-3 pointer-events-none">
            <div
              className="pointer-events-auto flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border shadow-lg opacity-85 hover:opacity-100 transition-opacity"
              style={{
                backgroundColor: 'var(--surface-panel)',
                borderColor: 'var(--border-subtle)',
              }}
            >
              <button
                type="button"
                onClick={() => requestPhotoSnapshot(1)}
                className="min-h-[34px] px-2.5 rounded-full text-[11px] font-medium text-[#192422] hover:bg-[#e5e0d5] flex items-center gap-1 cursor-pointer"
              >
                <Camera size={13} />
                1×
              </button>
              <button
                type="button"
                onClick={() => requestPhotoSnapshot(2)}
                className="min-h-[34px] px-3 rounded-full bg-[#1d615c] hover:bg-[#174f4b] text-[#f7f5f0] text-[11px] font-medium flex items-center gap-1 cursor-pointer"
              >
                <Camera size={13} />
                2× HD
              </button>
              <button
                type="button"
                onClick={() => requestPhotoSnapshot(4)}
                className="min-h-[34px] px-3 rounded-full bg-[#192422] hover:bg-[#2a3836] text-[#f7f5f0] text-[11px] font-medium flex items-center gap-1 cursor-pointer"
              >
                <Camera size={13} />
                4K
              </button>
              <span className="w-px h-4 bg-[#192422]/15 mx-0.5" aria-hidden="true" />
              <button
                type="button"
                onClick={togglePhotoMode}
                aria-label="Show UI"
                className="min-h-[34px] px-2.5 rounded-full text-[11px] font-medium text-[#4a5956] hover:bg-[#e5e0d5] hover:text-[#192422] flex items-center gap-1 cursor-pointer"
              >
                <Eye size={13} />
                Show UI
              </button>
            </div>
          </div>
        )}

        {/* Celebratory Discovery Overlay */}
        {discoveryCelebration && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#192422]/30">
            <div
              className="panel-enter max-w-xs w-full rounded-2xl border shadow-2xl p-6 text-center"
              style={{
                backgroundColor: 'var(--surface-panel-solid)',
                borderColor: 'rgba(163, 108, 36, 0.35)',
              }}
            >
              <div className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-[#f5ead4] text-[#a36c24] mb-3">
                <Award size={20} />
              </div>
              <div className="text-xs font-medium text-[#a36c24] mb-1">
                New Species Discovered
              </div>
              <h2 className="font-display text-2xl font-semibold text-[#192422]">
                {FISH_SPECIES_MAP[discoveryCelebration].name}
              </h2>
              <div className="my-4 mx-auto w-36 h-22 rounded-xl bg-[#dce7e5] flex items-center justify-center celebrate-bounce">
                <FishIllustration speciesId={discoveryCelebration} className="w-28 h-16" />
              </div>
              <p className="text-xs text-[#4a5956] leading-relaxed mb-4">
                {FISH_SPECIES_MAP[discoveryCelebration].description}
              </p>
              <button
                type="button"
                onClick={clearDiscoveryCelebration}
                className="w-full min-h-[40px] rounded-xl bg-[#1d615c] hover:bg-[#174f4b] text-[#f7f5f0] text-sm font-medium transition-colors cursor-pointer"
              >
                Add to Collection
              </button>
            </div>
          </div>
        )}

        {/* Welcome Back / Offline Check-In Modal */}
        {awaySummary && !discoveryCelebration && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#192422]/30">
            <div
              className="panel-enter max-w-xs w-full rounded-2xl border shadow-2xl p-5"
              style={{
                backgroundColor: 'var(--surface-panel-solid)',
                borderColor: 'var(--border-strong)',
              }}
            >
              <div className="flex items-center gap-2 text-[#1d615c] text-xs font-semibold mb-1">
                <Clock size={14} />
                While You Were Away ({awaySummary.elapsedMinutes}m)
              </div>
              <h2 className="font-display text-xl font-semibold text-[#192422] mb-2">
                Aquarium Check-In
              </h2>
              <div className="space-y-1.5 text-xs text-[#4a5956] mb-3.5 tabular-nums">
                {awaySummary.coinsEarned > 0 && (
                  <div className="flex justify-between">
                    <span>Passive coins earned</span>
                    <span className="font-semibold text-[#a36c24]">+{awaySummary.coinsEarned}</span>
                  </div>
                )}
                {awaySummary.cleanlinessDrop > 0 && (
                  <div className="flex justify-between">
                    <span>Water cleanliness</span>
                    <span>-{awaySummary.cleanlinessDrop}%</span>
                  </div>
                )}
                {awaySummary.ammoniaRise > 0 && (
                  <div className="flex justify-between">
                    <span>Ammonia rise</span>
                    <span className={awaySummary.ammoniaRise >= 18 ? 'text-[#b9533e] font-medium' : ''}>
                      +{awaySummary.ammoniaRise}%
                    </span>
                  </div>
                )}
                {awaySummary.oxygenDrop > 0 && (
                  <div className="flex justify-between">
                    <span>Oxygen drop</span>
                    <span>-{awaySummary.oxygenDrop}%</span>
                  </div>
                )}
                {awaySummary.algaeRise > 0 && (
                  <div className="flex justify-between">
                    <span>Algae growth</span>
                    <span>+{awaySummary.algaeRise}%</span>
                  </div>
                )}
              </div>

              {(awaySummary.lostFish.length > 0 || awaySummary.sickFishNames.length > 0) && (
                <div className="mb-3.5 p-2.5 rounded-xl bg-[#f3e3df] border border-[#b9533e]/25 text-[11px] text-[#8c3526] flex items-start gap-2">
                  <AlertTriangle size={14} className="shrink-0 mt-0.5 text-[#b9533e]" />
                  <div>
                    {awaySummary.lostFish.length > 0 && (
                      <div className="font-semibold">
                        Lost: {awaySummary.lostFish.map((f) => f.nickname).join(', ')}
                      </div>
                    )}
                    {awaySummary.sickFishNames.length > 0 && (
                      <div>
                        Needs medicine: {awaySummary.sickFishNames.join(', ')}
                      </div>
                    )}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={dismissAwaySummary}
                  className="min-h-[38px] rounded-xl bg-[#ebe7de] hover:bg-[#ded9cd] text-[#192422] text-xs font-medium cursor-pointer"
                >
                  Dismiss
                </button>
                <button
                  type="button"
                  onClick={() => {
                    dismissAwaySummary();
                    setActivePanel('care');
                  }}
                  className="min-h-[38px] rounded-xl bg-[#1d615c] hover:bg-[#174f4b] text-[#f7f5f0] text-xs font-semibold cursor-pointer"
                >
                  Tend Tank
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </ErrorBoundary>
  );
}
