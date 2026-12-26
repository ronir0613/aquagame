import type { PersistedGameState } from '../types/game';

export const SAVE_STORAGE_KEY = 'fish_out_save_v1';
export const SAVE_SCHEMA_VERSION = 1;

export function saveGameState(state: PersistedGameState): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const payload: PersistedGameState = {
      ...state,
      version: SAVE_SCHEMA_VERSION,
      savedAt: Date.now(),
    };
    window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(payload));
    return true;
  } catch {
    return false;
  }
}

export function loadGameState(): PersistedGameState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedGameState>;
    if (!parsed || typeof parsed !== 'object') return null;
    if (parsed.version !== SAVE_SCHEMA_VERSION) return null;
    if (!Array.isArray(parsed.fish) || !parsed.conditions || !parsed.progress) return null;
    return parsed as PersistedGameState;
  } catch {
    return null;
  }
}

export function clearGameState(): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(SAVE_STORAGE_KEY);
  } catch {
    // Ignore storage errors (private mode / quota)
  }
}

export function exportSaveJson(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(SAVE_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PersistedGameState>;
    if (!parsed || parsed.version !== SAVE_SCHEMA_VERSION) return null;
    return JSON.stringify(parsed, null, 2);
  } catch {
    return null;
  }
}

export function validateAndImportSaveJson(raw: string): PersistedGameState | null {
  try {
    const parsed = JSON.parse(raw) as Partial<PersistedGameState>;
    if (!parsed || typeof parsed !== 'object') return null;
    if (parsed.version !== SAVE_SCHEMA_VERSION) return null;
    if (!Array.isArray(parsed.fish) || !parsed.conditions || !parsed.progress) return null;
    if (typeof parsed.coins !== 'number' || !Number.isFinite(parsed.coins)) return null;
    const safe: PersistedGameState = {
      ...(parsed as PersistedGameState),
      savedAt: Date.now(),
    };
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(SAVE_STORAGE_KEY, JSON.stringify(safe));
    }
    return safe;
  } catch {
    return null;
  }
}
