import { useState } from 'react';
import { Download, Smartphone } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return (
      <div className="flex items-center gap-1.5 text-xs font-medium text-[#1d615c]">
        <Smartphone size={14} />
        Installed on device
      </div>
    );
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className="min-h-[36px] px-3.5 rounded-xl bg-[#1d615c] hover:bg-[#174f4b] text-[#f7f5f0] text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
      >
        <Download size={14} />
        Install App
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowGuide(true)}
          className="min-h-[36px] px-3 rounded-xl bg-[#e6e1d6] hover:bg-[#dad4c6] text-[#192422] text-xs font-medium flex items-center gap-1.5 cursor-pointer"
        >
          <Smartphone size={14} />
          Add to Home
        </button>

        {showGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#192422]/35 p-4">
            <div
              className="max-w-xs w-full rounded-2xl border p-5 shadow-2xl"
              style={{
                backgroundColor: 'var(--surface-panel-solid)',
                borderColor: 'var(--border-strong)',
              }}
            >
              <h3 className="font-display text-lg font-semibold text-[#192422] mb-2">
                Install on iPhone or iPad
              </h3>
              <p className="text-xs text-[#4a5956] leading-relaxed mb-4">
                1. Tap the <strong>Share</strong> button in Safari.
                <br />
                2. Scroll down and select <strong>Add to Home Screen</strong>.
              </p>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-full min-h-[38px] rounded-xl bg-[#1d615c] text-[#f7f5f0] text-xs font-medium cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return (
    <span className="text-[11px] text-[#6e7d79]">
      Ready offline
    </span>
  );
}
