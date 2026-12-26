/**
 * Subtle Android/mobile haptic feedback wrapper.
 * Safely no-ops on desktop browsers or devices without vibration support.
 */
export const haptics = {
  tap() {
    try {
      navigator.vibrate?.(10);
    } catch {
      // Ignore unsupported vibration API errors
    }
  },
  success() {
    try {
      navigator.vibrate?.([14, 30, 18]);
    } catch {
      // Ignore
    }
  },
  warn() {
    try {
      navigator.vibrate?.([30, 45, 30]);
    } catch {
      // Ignore
    }
  },
};
