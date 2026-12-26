import { Award, CheckCircle2, Info, AlertCircle } from 'lucide-react';
import { useGameStore } from '../../store/gameStore';

export function ToastBanner() {
  const toasts = useGameStore((s) => s.toasts);
  const dismissToast = useGameStore((s) => s.dismissToast);

  if (toasts.length === 0) return null;
  const latest = toasts[toasts.length - 1];

  const icon =
    latest.tone === 'discovery' ? (
      <Award size={18} className="text-[#a36c24] shrink-0" />
    ) : latest.tone === 'success' ? (
      <CheckCircle2 size={18} className="text-[#1d615c] shrink-0" />
    ) : latest.tone === 'warning' ? (
      <AlertCircle size={18} className="text-[#b9533e] shrink-0" />
    ) : (
      <Info size={18} className="text-[#346f8c] shrink-0" />
    );

  return (
    <div className="fixed top-16 md:top-18 left-1/2 -translate-x-1/2 z-40 max-w-[92vw] pointer-events-none">
      <button
        type="button"
        onClick={() => dismissToast(latest.id)}
        className={`pointer-events-auto toast-enter flex items-center gap-3 px-4 py-2.5 rounded-xl border shadow-md text-left cursor-pointer ${
          latest.tone === 'discovery' ? 'celebrate-bounce' : ''
        }`}
        style={{
          backgroundColor: 'var(--surface-panel-solid)',
          borderColor:
            latest.tone === 'discovery'
              ? 'rgba(163, 108, 36, 0.35)'
              : latest.tone === 'warning'
              ? 'rgba(185, 83, 62, 0.35)'
              : 'var(--border-subtle)',
        }}
      >
        {icon}
        <div className="min-w-0">
          <div className="text-xs md:text-sm font-semibold text-[#192422] leading-tight">
            {latest.title}
          </div>
          {latest.subtitle && (
            <div className="text-[11px] md:text-xs text-[#4a5956] leading-tight mt-0.5">
              {latest.subtitle}
            </div>
          )}
        </div>
      </button>
    </div>
  );
}
