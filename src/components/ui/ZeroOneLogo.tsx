interface ZeroOneMarkProps {
  className?: string;
  size?: number;
  color?: string;
}

/**
 * High-precision vector mark traced from the ZeroOne Studio perspective portal emblem.
 * Renders infinitely sharp at any display density (1080p, 4K, Retina).
 */
export function ZeroOneMark({
  className = '',
  size = 96,
  color = '#FFFFFF',
}: ZeroOneMarkProps) {
  const height = Math.round((size * 184) / 152);
  return (
    <svg
      width={size}
      height={height}
      viewBox="0 0 152 184"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={className}
      shapeRendering="geometricPrecision"
    >
      {/* Left perspective '0' portal with evenodd rounded inner aperture */}
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        fill={color}
        d={[
          // Outer rounded perspective frame
          'M 0 85',
          'Q 0 71 14 64',
          'L 74 33',
          'Q 89 26 89 41',
          'L 89 133',
          'Q 89 145 77 148',
          'L 15 168',
          'Q 0 172 0 157',
          'Z',
          // Inner rounded aperture cutout
          'M 29 82',
          'Q 29 72 38 67',
          'L 67 51',
          'Q 77 46 77 56',
          'L 77 127',
          'Q 77 135 68 138',
          'L 39 148',
          'Q 29 151 29 141',
          'Z',
        ].join(' ')}
      />
      {/* Right solid perspective '1' monolith */}
      <path
        fill={color}
        d="M 102 31 L 151 1 L 151 183 L 102 153 Z"
      />
    </svg>
  );
}

interface ZeroOneLockupProps {
  className?: string;
}

/**
 * Full monochrome ZeroOne Studio lockup matching the user's brand art in
 * infinite vector resolution.
 */
export function ZeroOneLockup({ className = '' }: ZeroOneLockupProps) {
  return (
    <div className={`flex flex-col items-center text-center select-none ${className}`}>
      <ZeroOneMark size={118} color="#FFFFFF" className="mb-7 sm:mb-8 w-24 sm:w-[118px] h-auto" />

      <h1
        className="font-sans text-4xl sm:text-[54px] font-medium text-white leading-none tracking-[0.22em] pl-[0.22em]"
        style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif" }}
      >
        ZeroOne
      </h1>

      <div className="mt-4 sm:mt-5 flex items-center justify-center gap-4 sm:gap-5 w-full max-w-[340px]">
        <span className="h-px flex-1 bg-white/80" aria-hidden="true" />
        <span
          className="text-[11px] sm:text-[13px] font-normal text-white/95 tracking-[0.46em] pl-[0.46em] uppercase leading-none whitespace-nowrap"
          style={{ fontFamily: "'Plus Jakarta Sans', 'Inter', system-ui, sans-serif" }}
        >
          Studio
        </span>
        <span className="h-px flex-1 bg-white/80" aria-hidden="true" />
      </div>
    </div>
  );
}
