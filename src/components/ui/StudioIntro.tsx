import { useEffect, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { audioEngine } from '../../systems/AudioSystem';
import { ZeroOneLockup, ZeroOneMark } from './ZeroOneLogo';

interface StudioIntroProps {
  onEnter: (enableAudio: boolean) => void;
}

/**
 * Monochrome black-and-white opening sequence for ZeroOne Atelier,
 * dissolving seamlessly into the "Take care of your aquarium" entry reveal
 * over the live breathing 3D tank.
 */
export function StudioIntro({ onEnter }: StudioIntroProps) {
  const [stage, setStage] = useState<'brand' | 'welcome' | 'exiting'>('brand');

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setStage((cur) => (cur === 'brand' ? 'welcome' : cur));
    }, 2400);
    return () => window.clearTimeout(timer);
  }, []);

  const handleSkipBrand = () => {
    if (stage === 'brand') {
      setStage('welcome');
    }
  };

  const handleEnter = (enableAudio: boolean) => {
    if (stage === 'exiting') return;
    if (enableAudio) {
      audioEngine.unlockAudio();
      audioEngine.setMuted(false);
      audioEngine.playClick();
      window.setTimeout(() => audioEngine.playIntroChime(), 60);
    } else {
      audioEngine.setMuted(true);
    }
    setStage('exiting');
    window.setTimeout(() => {
      onEnter(enableAudio);
    }, 420);
  };

  return (
    <div
      className={`fixed inset-0 z-[80] flex items-center justify-center overflow-hidden transition-opacity duration-500 ${
        stage === 'exiting' ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
      role="dialog"
      aria-modal="true"
      aria-label="ZeroOne Studio Intro"
    >
      {/* Pure Black & White ZeroOne Studio Splash */}
      <div
        onClick={handleSkipBrand}
        className={`absolute inset-0 bg-[#000000] text-[#ffffff] flex flex-col items-center justify-center px-6 cursor-pointer transition-opacity duration-700 ${
          stage === 'brand' ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        {/* Minimal architectural hairline corner marks */}
        <div className="pointer-events-none absolute inset-6 sm:inset-10 border border-white/10" />
        <div className="pointer-events-none absolute top-6 left-6 sm:top-10 sm:left-10 w-5 h-5 border-t border-l border-white/75" />
        <div className="pointer-events-none absolute top-6 right-6 sm:top-10 sm:right-10 w-5 h-5 border-t border-r border-white/75" />
        <div className="pointer-events-none absolute bottom-6 left-6 sm:bottom-10 sm:left-10 w-5 h-5 border-b border-l border-white/75" />
        <div className="pointer-events-none absolute bottom-6 right-6 sm:bottom-10 sm:right-10 w-5 h-5 border-b border-r border-white/75" />

        {/* Exact high-resolution vector ZeroOne Studio lockup */}
        <div className="w-full max-w-[460px] zeroone-rise">
          <ZeroOneLockup />
        </div>

        {/* Hairline progress bar */}
        <div className="absolute bottom-12 sm:bottom-16 w-36 h-[1.5px] bg-white/15 overflow-hidden">
          <div className="h-full bg-white zeroone-progress" />
        </div>
        <div className="absolute bottom-6 sm:bottom-10 text-[10px] tracking-[0.26em] text-white/35 uppercase">
          Tap to skip
        </div>
      </div>

      {/* Transition Welcome Overlay over the Live Breathing 3D Aquarium */}
      <div
        className={`absolute inset-0 flex flex-col items-center justify-center px-6 text-center transition-opacity duration-700 ${
          stage === 'welcome' ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
        style={{
          background:
            'radial-gradient(circle at 50% 45%, rgba(0, 0, 0, 0.28) 0%, rgba(0, 0, 0, 0.68) 100%)',
        }}
      >
        <div className="max-w-lg w-full flex flex-col items-center">
          {/* Tiny monochrome studio credit mark */}
          <div className="inline-flex items-center gap-2.5 mb-7 px-3.5 py-1.5 border border-white/25 bg-black/60 text-white text-[10px] font-medium tracking-[0.28em] uppercase">
            <ZeroOneMark size={13} color="#FFFFFF" />
            <span className="w-px h-3 bg-white/30" aria-hidden="true" />
            <span>ZeroOne Studio · Fish Out</span>
          </div>

          <h2 className="font-display text-4xl sm:text-5xl font-semibold tracking-tight text-white leading-[1.08] drop-shadow-lg">
            Take care of your aquarium
          </h2>

          <p className="mt-4 max-w-md text-sm sm:text-base text-white/80 leading-relaxed drop-shadow">
            Balance living water chemistry, sculpt the riverbed, feed your fish, and relax beside your cozy studio companion.
          </p>

          <div className="mt-8 flex flex-col items-center gap-3 w-full max-w-xs">
            <button
              type="button"
              onClick={() => handleEnter(true)}
              className="w-full min-h-[48px] px-6 rounded-full bg-white hover:bg-[#e8e8e8] active:scale-[0.98] text-black text-sm font-semibold tracking-wide shadow-2xl flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <Volume2 size={16} />
              Enter Aquarium
            </button>

            <button
              type="button"
              onClick={() => handleEnter(false)}
              className="min-h-[36px] px-4 text-xs font-medium text-white/75 hover:text-white flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <VolumeX size={13} />
              Enter silently
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
