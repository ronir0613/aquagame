import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import { useGameStore } from '../../store/gameStore';

interface DrawerShellProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
}

/**
 * Responsive floating drawer:
 * - Desktop: sleek side panel on the right edge leaving ~75% of the aquarium completely clear.
 * - Mobile: smooth bottom sheet rising above the bottom toolbar with comfortable touch spacing.
 */
export function DrawerShell({ title, subtitle, children }: DrawerShellProps) {
  const setActivePanel = useGameStore((s) => s.setActivePanel);

  return (
    <section
      role="dialog"
      aria-label={title}
      className="panel-enter fixed z-30 left-2 right-2 bottom-[84px] max-h-[62vh] md:left-auto md:right-5 md:top-[68px] md:bottom-[90px] md:max-h-none md:w-[356px] rounded-2xl border shadow-xl flex flex-col overflow-hidden"
      style={{
        backgroundColor: 'var(--surface-panel)',
        borderColor: 'var(--border-subtle)',
      }}
    >
      {/* Mobile sheet grab bar */}
      <div className="md:hidden pt-2 pb-1 flex justify-center shrink-0" aria-hidden="true">
        <div className="w-10 h-1 rounded-full bg-[#192422]/15" />
      </div>

      <div className="px-4 py-3 border-b border-[#192422]/10 flex items-center justify-between gap-3 shrink-0">
        <div className="min-w-0">
          <h2 className="font-display text-lg font-semibold text-[#192422] leading-tight truncate">
            {title}
          </h2>
          {subtitle && (
            <p className="text-[11px] text-[#6e7d79] mt-0.5 truncate">{subtitle}</p>
          )}
        </div>
        <button
          type="button"
          onClick={() => setActivePanel('none')}
          aria-label={`Close ${title}`}
          className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-[#4a5956] hover:bg-[#e5e0d5] hover:text-[#192422] transition-colors shrink-0 cursor-pointer"
        >
          <X size={18} />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto panel-scroll px-4 py-3">{children}</div>
    </section>
  );
}
