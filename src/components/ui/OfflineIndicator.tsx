import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-[58px] left-1/2 -translate-x-1/2 z-40 px-3 py-1.5 rounded-full border shadow-sm text-[11px] font-medium text-[#192422] flex items-center gap-1.5 pointer-events-none"
      style={{
        backgroundColor: 'var(--surface-panel-solid)',
        borderColor: 'rgba(163, 108, 36, 0.35)',
      }}
    >
      <WifiOff size={12} className="text-[#a36c24]" />
      Playing offline · Progress saved locally
    </div>
  );
}
