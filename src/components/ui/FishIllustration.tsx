import { FISH_SPECIES_MAP } from '../../data/fish';
import type { DecorationTypeId, FishSpeciesId } from '../../types/game';

interface FishIllustrationProps {
  speciesId: FishSpeciesId;
  className?: string;
  silhouette?: boolean;
}

/**
 * Bespoke crisp SVG side-profile illustrations for all 14 freshwater species.
 * Matches the 3D procedural models so the shop, inspector, and collection book feel cohesive.
 */
export function FishIllustration({
  speciesId,
  className = 'w-16 h-10',
  silhouette = false,
}: FishIllustrationProps) {
  const s = FISH_SPECIES_MAP[speciesId];
  const fill = silhouette ? '#9fa9a6' : s.primaryColor;
  const secondary = silhouette ? '#9fa9a6' : s.secondaryColor;
  const fin = silhouette ? '#b8c0bd' : s.finColor;
  const accent = silhouette ? '#88928f' : s.accentColor;

  return (
    <svg
      viewBox="0 0 120 72"
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-label={silhouette ? 'Undiscovered species' : s.name}
    >
      {speciesId === 'angelfish' && (
        <g>
          {/* Sweeping tall dorsal & anal ribbon fins */}
          <path d="M52 24 C42 6, 28 2, 16 4 C28 14, 34 24, 36 30 Z" fill={fin} opacity="0.88" />
          <path d="M52 48 C42 66, 28 70, 16 68 C28 58, 34 48, 36 42 Z" fill={fin} opacity="0.88" />
          {/* Graceful fork tail */}
          <path d="M36 36 L14 22 L22 36 L14 50 Z" fill={fin} opacity="0.85" />
          {/* Tall diamond body */}
          <path d="M88 36 L58 14 L34 36 L58 58 Z" fill={fill} />
          {!silhouette && (
            <>
              <path d="M74 26 L70 46 L76 48 L79 28 Z" fill={accent} opacity="0.78" />
              <path d="M58 15 L53 56 L60 57 L64 16 Z" fill={accent} opacity="0.82" />
              <path d="M44 26 L41 46 L46 49 L49 23 Z" fill={accent} opacity="0.75" />
            </>
          )}
        </g>
      )}

      {speciesId === 'betta' && (
        <g>
          {/* Flowing veil tail */}
          <path d="M40 36 C28 14, 10 10, 6 24 C4 36, 6 52, 12 60 C24 58, 34 48, 40 36 Z" fill={fin} opacity="0.88" />
          {/* Billowing dorsal & ventral fins */}
          <path d="M44 30 C46 14, 62 12, 74 24 L68 30 Z" fill={secondary} opacity="0.85" />
          <path d="M44 42 C46 58, 60 62, 72 48 L66 42 Z" fill={fin} opacity="0.88" />
          {/* Sleek body */}
          <ellipse cx="64" cy="36" rx="26" ry="11" fill={fill} />
          {!silhouette && (
            <ellipse cx="60" cy="32" rx="18" ry="5" fill={secondary} opacity="0.45" />
          )}
        </g>
      )}

      {speciesId === 'guppy' && (
        <g>
          {/* Broad fan tail */}
          <path d="M42 36 L14 14 C6 28, 6 44, 14 58 Z" fill={fin} opacity="0.92" />
          <path d="M50 28 C52 18, 62 18, 68 28 Z" fill={fin} opacity="0.8" />
          <ellipse cx="64" cy="36" rx="24" ry="9.5" fill={fill} />
          {!silhouette && (
            <>
              <ellipse cx="52" cy="36" rx="11" ry="8" fill={secondary} opacity="0.72" />
              <circle cx="56" cy="35" r="2.2" fill={accent} opacity="0.6" />
              <path d="M32 28 L16 20 M32 36 L12 36 M32 44 L16 52" stroke={secondary} strokeWidth="2" opacity="0.55" />
            </>
          )}
        </g>
      )}

      {speciesId === 'neon_tetra' && (
        <g>
          <path d="M36 36 L18 24 L24 36 L18 48 Z" fill={fin} opacity="0.85" />
          <path d="M54 27 L62 18 L68 27 Z" fill={fin} opacity="0.78" />
          <ellipse cx="64" cy="36" rx="28" ry="9.5" fill={fill} />
          {!silhouette && (
            <>
              <path d="M39 39 L68 39 L66 44 L40 42 Z" fill={accent} />
              <path d="M38 33 L86 33 L84 37.5 L38 36.5 Z" fill={secondary} />
            </>
          )}
        </g>
      )}

      {speciesId === 'goldfish' && (
        <g>
          {/* Double-veil rounded tail */}
          <path d="M40 36 C28 18, 14 14, 12 24 C18 32, 18 40, 12 48 C14 58, 28 54, 40 36 Z" fill={fin} opacity="0.88" />
          <path d="M52 20 C60 8, 72 10, 76 22 Z" fill={fin} opacity="0.85" />
          <path d="M52 52 C58 60, 66 58, 70 50 Z" fill={fin} opacity="0.8" />
          <ellipse cx="64" cy="36" rx="27" ry="18" fill={fill} />
          {!silhouette && (
            <>
              <ellipse cx="56" cy="40" rx="14" ry="8" fill={secondary} opacity="0.7" />
              <ellipse cx="72" cy="28" rx="9" ry="5" fill={accent} opacity="0.55" />
            </>
          )}
        </g>
      )}

      {speciesId === 'corydoras' && (
        <g>
          <path d="M36 38 L16 26 L22 38 L16 50 Z" fill={fin} opacity="0.82" />
          <path d="M56 26 L66 14 L72 26 Z" fill={fin} opacity="0.88" />
          {/* Sloped bottom-dweller snout & flat belly */}
          <path d="M34 38 C40 24, 68 22, 86 36 C92 41, 90 47, 82 47 L42 47 C36 47, 34 42, 34 38 Z" fill={fill} />
          {/* Twin whisker barbels */}
          <path d="M88 45 L97 50 M86 47 L93 54" stroke={accent} strokeWidth="2" strokeLinecap="round" />
          {!silhouette && (
            <>
              <circle cx="52" cy="35" r="2.6" fill={accent} opacity="0.65" />
              <circle cx="62" cy="32" r="2.2" fill={accent} opacity="0.65" />
              <circle cx="70" cy="37" r="2.4" fill={accent} opacity="0.55" />
              <circle cx="46" cy="40" r="2" fill={accent} opacity="0.55" />
            </>
          )}
        </g>
      )}

      {speciesId === 'harlequin_rasbora' && (
        <g>
          <path d="M36 36 L16 22 L23 36 L16 50 Z" fill={fin} opacity="0.86" />
          <path d="M54 25 L62 15 L69 25 Z" fill={fin} opacity="0.84" />
          <path d="M34 36 C44 21, 74 21, 92 36 C74 51, 44 51, 34 36 Z" fill={fill} />
          {!silhouette && (
            <path d="M36 36 L64 27 L60 45 Z" fill={accent} opacity="0.9" />
          )}
        </g>
      )}

      {speciesId === 'dwarf_gourami' && (
        <g>
          <path d="M34 36 L16 24 C14 32, 14 40, 16 48 Z" fill={fin} opacity="0.88" />
          <path d="M44 22 C56 14, 72 16, 78 26 L44 26 Z" fill={secondary} opacity="0.82" />
          <path d="M44 50 C56 58, 72 56, 78 46 L44 46 Z" fill={fin} opacity="0.85" />
          {/* Trailing feeler */}
          <path d="M68 49 C60 60, 48 64, 38 66" stroke={accent} strokeWidth="1.8" strokeLinecap="round" />
          <ellipse cx="62" cy="36" rx="28" ry="16" fill={fill} />
          {!silhouette && (
            <>
              <path d="M48 23 L42 49" stroke={secondary} strokeWidth="4" opacity="0.85" />
              <path d="M58 21 L52 51" stroke={secondary} strokeWidth="4" opacity="0.85" />
              <path d="M68 23 L62 49" stroke={secondary} strokeWidth="4" opacity="0.85" />
            </>
          )}
        </g>
      )}

      {speciesId === 'cardinal_tetra' && (
        <g>
          <path d="M36 36 L17 24 L23 36 L17 48 Z" fill={fin} opacity="0.86" />
          <path d="M54 27 L62 18 L68 27 Z" fill={fin} opacity="0.78" />
          <ellipse cx="64" cy="36" rx="29" ry="9.8" fill={fill} />
          {!silhouette && (
            <>
              <path d="M37 37.5 L91 37.5 L88 44 L39 42 Z" fill={accent} />
              <path d="M37 32 L89 32 L87 37.5 L37 36.5 Z" fill={secondary} />
            </>
          )}
        </g>
      )}

      {speciesId === 'pearl_danio' && (
        <g>
          <path d="M35 36 L14 22 L22 36 L14 50 Z" fill={fin} opacity="0.84" />
          <path d="M52 27 L60 17 L68 27 Z" fill={fin} opacity="0.78" />
          <ellipse cx="63" cy="36" rx="29" ry="9" fill={fill} />
          {!silhouette && (
            <>
              <path d="M38 35 L86 35 L84 39 L38 39 Z" fill={secondary} opacity="0.72" />
              <path d="M38 39 L78 39 L76 42.5 L39 42.5 Z" fill={accent} opacity="0.6" />
            </>
          )}
        </g>
      )}

      {speciesId === 'black_moor' && (
        <g>
          <path d="M39 36 C26 16, 12 10, 9 22 C16 31, 16 41, 9 50 C12 62, 26 56, 39 36 Z" fill={fin} opacity="0.92" />
          <path d="M51 19 C60 7, 72 9, 76 22 Z" fill={fin} opacity="0.9" />
          <path d="M52 53 C58 61, 66 59, 70 50 Z" fill={fin} opacity="0.88" />
          <ellipse cx="63" cy="36" rx="26" ry="18" fill={fill} />
          {!silhouette && (
            <ellipse cx="58" cy="40" rx="15" ry="7" fill={secondary} opacity="0.55" />
          )}
        </g>
      )}

      {speciesId === 'kuhli_loach' && (
        <g>
          <path d="M22 38 L10 32 L13 38 L10 44 Z" fill={fin} opacity="0.82" />
          <path d="M20 38 C32 30, 80 30, 98 37 C102 39, 102 44, 96 45 L24 45 C18 45, 18 40, 20 38 Z" fill={fill} />
          <path d="M98 44 L106 49 M96 45 L102 52" stroke={accent} strokeWidth="1.8" strokeLinecap="round" />
          {!silhouette && (
            <>
              <rect x="30" y="32" width="6" height="9" rx="2" fill={accent} opacity="0.9" />
              <rect x="44" y="31.5" width="6.5" height="9.5" rx="2" fill={accent} opacity="0.9" />
              <rect x="59" y="31.5" width="6.5" height="9.5" rx="2" fill={accent} opacity="0.9" />
              <rect x="74" y="32" width="6" height="9" rx="2" fill={accent} opacity="0.9" />
            </>
          )}
        </g>
      )}

      {speciesId === 'blue_ram' && (
        <g>
          <path d="M36 36 L16 24 L20 36 L16 48 Z" fill={fin} opacity="0.88" />
          {/* Spiky proud dorsal */}
          <path d="M40 24 L46 11 L52 19 L58 12 L64 19 L72 14 L78 24 Z" fill={secondary} opacity="0.92" />
          <path d="M46 49 C56 59, 68 57, 74 47 Z" fill={fin} opacity="0.85" />
          <ellipse cx="62" cy="36" rx="27" ry="15" fill={fill} />
          {!silhouette && (
            <>
              <circle cx="58" cy="35" r="4" fill={accent} opacity="0.8" />
              <circle cx="48" cy="32" r="1.8" fill={secondary} opacity="0.9" />
              <circle cx="67" cy="30" r="1.6" fill={secondary} opacity="0.9" />
              <circle cx="52" cy="40" r="1.5" fill={secondary} opacity="0.85" />
              <path d="M78 25 L76 47" stroke={accent} strokeWidth="2.8" opacity="0.72" />
            </>
          )}
        </g>
      )}

      {speciesId === 'discus' && (
        <g>
          <path d="M32 36 L15 24 L19 36 L15 48 Z" fill={fin} opacity="0.84" />
          <path d="M40 18 C54 6, 72 8, 82 22 L42 22 Z" fill={secondary} opacity="0.85" />
          <path d="M40 54 C54 66, 72 64, 82 50 L42 50 Z" fill={fin} opacity="0.85" />
          <circle cx="60" cy="36" r="24" fill={fill} />
          {!silhouette && (
            <>
              <path d="M40 28 C52 24, 68 32, 81 28" stroke={secondary} strokeWidth="3.2" strokeLinecap="round" opacity="0.85" />
              <path d="M38 36 C52 32, 68 40, 82 36" stroke={secondary} strokeWidth="3.2" strokeLinecap="round" opacity="0.85" />
              <path d="M40 44 C52 40, 68 48, 80 44" stroke={secondary} strokeWidth="3.2" strokeLinecap="round" opacity="0.85" />
            </>
          )}
        </g>
      )}

      {/* Glossy eye */}
      {!silhouette && (
        <g>
          <circle
            cx={
              speciesId === 'kuhli_loach'
                ? 90
                : speciesId === 'corydoras'
                ? 78
                : speciesId === 'angelfish' || speciesId === 'discus'
                ? 74
                : 79
            }
            cy={speciesId === 'kuhli_loach' ? 37 : speciesId === 'corydoras' ? 35 : 33}
            r={speciesId === 'black_moor' ? 6.2 : speciesId === 'kuhli_loach' ? 2.5 : 3.8}
            fill={speciesId === 'black_moor' ? '#d9a44a' : '#f5f3ea'}
          />
          <circle
            cx={
              speciesId === 'kuhli_loach'
                ? 90.8
                : speciesId === 'corydoras'
                ? 79
                : speciesId === 'angelfish' || speciesId === 'discus'
                ? 75
                : 80
            }
            cy={speciesId === 'kuhli_loach' ? 37 : speciesId === 'corydoras' ? 35 : 33}
            r={speciesId === 'black_moor' ? 3.5 : speciesId === 'kuhli_loach' ? 1.4 : 2.1}
            fill="#172021"
          />
          <circle
            cx={
              speciesId === 'kuhli_loach'
                ? 91.2
                : speciesId === 'corydoras'
                ? 79.8
                : speciesId === 'angelfish' || speciesId === 'discus'
                ? 75.8
                : 80.8
            }
            cy={speciesId === 'kuhli_loach' ? 36.4 : speciesId === 'corydoras' ? 34.1 : 32.1}
            r="0.8"
            fill="#ffffff"
          />
        </g>
      )}
    </svg>
  );
}

/**
 * Clean minimal SVG icons for aquarium decorations in the Decor shop (no emojis!).
 */
export function DecorationIcon({ typeId, className = 'w-11 h-11' }: { typeId: DecorationTypeId; className?: string }) {
  switch (typeId) {
    case 'amazon_sword':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <path d="M24 42 C18 28, 12 18, 14 8 C22 16, 24 28, 24 42Z" fill="#3f7c49" />
          <path d="M24 42 C30 28, 36 18, 34 8 C26 16, 24 28, 24 42Z" fill="#4f8e52" />
          <path d="M24 42 C20 26, 20 14, 24 5 C28 14, 28 26, 24 42Z" fill="#63a45f" />
          <rect x="18" y="40" width="12" height="3" rx="1.5" fill="#69533c" />
        </svg>
      );
    case 'vallisneria':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <path d="M16 42 C14 30, 18 18, 13 6" stroke="#528f52" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M24 42 C26 28, 20 16, 25 4" stroke="#67a65c" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M32 42 C34 30, 29 18, 34 8" stroke="#478048" strokeWidth="3.5" strokeLinecap="round" />
        </svg>
      );
    case 'anubias_cluster':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <ellipse cx="24" cy="36" rx="15" ry="7" fill="#707572" />
          <ellipse cx="16" cy="24" rx="7" ry="4.5" transform="rotate(-24 16 24)" fill="#2d613b" />
          <ellipse cx="32" cy="24" rx="7" ry="4.5" transform="rotate(24 32 24)" fill="#3b7849" />
          <ellipse cx="24" cy="18" rx="6.5" ry="5" fill="#468c55" />
        </svg>
      );
    case 'java_fern':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <path d="M24 40 C16 32, 10 22, 8 12 C16 18, 22 28, 24 40Z" fill="#3c6e3b" />
          <path d="M24 40 C32 32, 38 22, 40 12 C32 18, 26 28, 24 40Z" fill="#4c8446" />
          <path d="M24 40 C20 28, 20 18, 24 7 C28 18, 28 28, 24 40Z" fill="#5e9654" />
        </svg>
      );
    case 'red_ludwigia':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <path d="M24 42 L24 8" stroke="#7d4132" strokeWidth="2.5" strokeLinecap="round" />
          <ellipse cx="16" cy="32" rx="6.5" ry="3.5" transform="rotate(-18 16 32)" fill="#a8443b" />
          <ellipse cx="32" cy="28" rx="6.5" ry="3.5" transform="rotate(18 32 28)" fill="#a8443b" />
          <ellipse cx="17" cy="20" rx="6" ry="3.2" transform="rotate(-22 17 20)" fill="#c95c47" />
          <ellipse cx="31" cy="16" rx="6" ry="3.2" transform="rotate(22 31 16)" fill="#cf644c" />
        </svg>
      );
    case 'river_boulder':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <path d="M8 38 C8 22, 18 16, 28 18 C36 20, 42 28, 40 38 Z" fill="#888c85" />
          <path d="M16 20 C21 16, 29 17, 32 21 C26 22, 20 22, 16 20 Z" fill="#4e7544" />
        </svg>
      );
    case 'seiryu_spire':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <path d="M12 40 L22 8 L30 40 Z" fill="#6e767b" />
          <path d="M24 40 L34 18 L40 40 Z" fill="#596268" />
          <path d="M8 40 L14 28 L20 40 Z" fill="#7c858b" />
        </svg>
      );
    case 'amber_pebbles':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <ellipse cx="16" cy="34" rx="9" ry="5.5" fill="#b38b63" />
          <ellipse cx="31" cy="33" rx="10" ry="6" fill="#8c7d6b" />
          <ellipse cx="24" cy="27" rx="7" ry="4.5" fill="#c7a47b" />
        </svg>
      );
    case 'moss_ball':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <circle cx="21" cy="30" r="12" fill="#3f7841" />
          <circle cx="34" cy="36" r="6.5" fill="#4f8b4e" />
          <circle cx="17" cy="26" r="3" fill="#629e5f" opacity="0.5" />
        </svg>
      );
    case 'spider_driftwood':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <path d="M8 38 C16 26, 28 20, 40 12" stroke="#8f6948" strokeWidth="5" strokeLinecap="round" />
          <path d="M20 28 C28 30, 34 34, 40 40" stroke="#7c593c" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M24 23 C18 16, 12 14, 8 15" stroke="#8f6948" strokeWidth="3" strokeLinecap="round" />
        </svg>
      );
    case 'arch_cave':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <path d="M8 40 C8 16, 40 16, 40 40 L31 40 C31 27, 17 27, 17 40 Z" fill="#767a73" />
          <path d="M15 22 C20 17, 28 17, 33 22 Z" fill="#49733f" />
        </svg>
      );
    case 'slate_shelter':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <rect x="8" y="26" width="8" height="14" rx="1" fill="#525759" />
          <rect x="32" y="26" width="8" height="14" rx="1" fill="#525759" />
          <rect x="6" y="21" width="36" height="7" rx="1.5" fill="#686e70" />
          <rect x="13" y="15" width="22" height="6" rx="1.5" fill="#5b6163" />
        </svg>
      );
    case 'bonsai_driftwood':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <path d="M16 42 C18 32, 26 26, 24 14" stroke="#7c593c" strokeWidth="4.5" strokeLinecap="round" />
          <path d="M22 24 L12 20 M24 22 L35 19" stroke="#7c593c" strokeWidth="3" strokeLinecap="round" />
          <ellipse cx="24" cy="12" rx="11" ry="5" fill="#4f8e52" />
          <ellipse cx="12" cy="19" rx="7" ry="3.8" fill="#457a44" />
          <ellipse cx="35" cy="18" rx="7.5" ry="4" fill="#5c9450" />
        </svg>
      );
    case 'sunken_amphora':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <ellipse cx="24" cy="30" rx="13" ry="8" transform="rotate(-12 24 30)" fill="#b87654" />
          <rect x="32" y="20" width="8" height="10" rx="2" transform="rotate(-12 32 20)" fill="#9e6243" />
          <ellipse cx="39" cy="24" rx="3" ry="5" transform="rotate(-12 39 24)" fill="#5c3624" />
          <ellipse cx="20" cy="23" rx="6" ry="2.8" fill="#4d7843" />
        </svg>
      );
    case 'amber_spot':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <rect x="16" y="34" width="16" height="6" rx="2" fill="#6b5338" />
          <circle cx="24" cy="24" r="9" fill="#ffe3a8" opacity="0.45" />
          <rect x="17" y="19" width="14" height="11" rx="3" transform="rotate(-24 24 24)" fill="#6b5338" />
          <ellipse cx="29" cy="21" rx="4" ry="5.5" transform="rotate(-24 29 21)" fill="#ffd485" />
        </svg>
      );
    case 'moon_glow_orb':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <circle cx="24" cy="24" r="14" fill="#8ee6f5" opacity="0.32" />
          <rect x="14" y="34" width="20" height="6" rx="3" fill="#626b70" />
          <circle cx="24" cy="24" r="10" fill="#bceff7" />
          <circle cx="20" cy="20" r="3" fill="#ffffff" opacity="0.85" />
        </svg>
      );
    case 'coral_lantern':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <circle cx="24" cy="24" r="14" fill="#ffb59c" opacity="0.35" />
          <path d="M12 32 C12 22, 18 18, 24 24 C30 18, 36 22, 36 32 Z" fill="#f2b8a2" />
          <circle cx="24" cy="26" r="6" fill="#ffe8d6" />
          <rect x="14" y="33" width="20" height="4" rx="2" fill="#4d5c50" />
        </svg>
      );
    case 'bubble_led_bar':
      return (
        <svg viewBox="0 0 48 48" className={className} fill="none">
          <rect x="6" y="18" width="36" height="12" rx="6" fill="#78b8ff" opacity="0.35" />
          <rect x="6" y="25" width="36" height="6" rx="2" fill="#2b3338" />
          <rect x="9" y="22" width="30" height="3.5" rx="1.5" fill="#8cc8ff" />
        </svg>
      );
  }
}
