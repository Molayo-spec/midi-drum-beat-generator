import { BassPattern } from './bassTypes';

export const safeStorage = {
  getItem(key: string): string | null {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        return localStorage.getItem(key);
      }
    } catch (e) {
      console.warn(`localStorage read failed for key "${key}":`, e);
    }
    return null;
  },
  setItem(key: string, value: string): void {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        localStorage.setItem(key, value);
      }
    } catch (e) {
      console.warn(`localStorage write failed for key "${key}":`, e);
    }
  },
  removeItem(key: string): void {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        localStorage.removeItem(key);
      }
    } catch (e) {
      console.warn(`localStorage remove failed for key "${key}":`, e);
    }
  }
};

export const STORAGE_KEYS = {
  DRUM_SNAPSHOT: 'midi_drum_snapshot_for_bass',
  BASS_DRAFT: 'midi_bass_draft'
};

export interface DrumSnapshot {
  patternLength: 16 | 32 | 64;
  bpm: number;
  selectedPresetId?: string;
  appliedTimingLabel?: string;
  previewKit?: 'clean' | 'punchy';
  grid: Record<string, { active: boolean; velocity: number; offset: number }[]>;
}

export function saveDrumSnapshot(snapshot: DrumSnapshot): void {
  safeStorage.setItem(STORAGE_KEYS.DRUM_SNAPSHOT, JSON.stringify(snapshot));
}

export function loadDrumSnapshot(): DrumSnapshot | null {
  const data = safeStorage.getItem(STORAGE_KEYS.DRUM_SNAPSHOT);
  if (!data) return null;
  try {
    const parsed = JSON.parse(data);
    if (parsed && typeof parsed === 'object' && parsed.grid) {
      return parsed as DrumSnapshot;
    }
  } catch (e) {
    console.error('Failed to parse drum snapshot:', e);
  }
  return null;
}

export function saveBassDraft(pattern: BassPattern): void {
  safeStorage.setItem(STORAGE_KEYS.BASS_DRAFT, JSON.stringify(pattern));
}

export function loadBassDraft(): BassPattern | null {
  const data = safeStorage.getItem(STORAGE_KEYS.BASS_DRAFT);
  if (!data) return null;
  try {
    const parsed = JSON.parse(data);
    if (parsed && typeof parsed === 'object' && Array.isArray(parsed.steps)) {
      return parsed as BassPattern;
    }
  } catch (e) {
    console.error('Failed to parse bass draft:', e);
  }
  return null;
}
