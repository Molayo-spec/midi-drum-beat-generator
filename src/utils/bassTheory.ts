import { BassScale } from './bassTypes';

export const KEYS = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export const SCALE_INTERVALS: Record<BassScale, number[]> = {
  major: [0, 2, 4, 5, 7, 9, 11],
  minor: [0, 2, 3, 5, 7, 8, 10],
  minorPentatonic: [0, 3, 5, 7, 10],
  majorPentatonic: [0, 2, 4, 7, 9],
};

export function getKeyRootMidi(key: string): number {
  const index = KEYS.indexOf(key);
  if (index === -1) return 36; // fallback C2
  return 36 + index;
}

export interface BassNoteInfo {
  note: number;
  name: string;
  octave: number;
}

export function midiToNoteName(midi: number): string {
  const noteNames = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const name = noteNames[midi % 12];
  const octave = Math.floor(midi / 12) - 1;
  return `${name}${octave}`;
}

export function getMidiNotesForScale(key: string, scale: BassScale): BassNoteInfo[] {
  const rootMidi = getKeyRootMidi(key);
  const intervals = SCALE_INTERVALS[scale] || SCALE_INTERVALS.minor;
  const list: BassNoteInfo[] = [];

  // Generate notes spanning octaves 2 and 3 within safety bounds [36, 60]
  for (const oct of [2, 3, 4]) {
    const octOffset = (oct - 2) * 12;
    for (const interval of intervals) {
      const midi = rootMidi + octOffset + interval;
      if (midi >= 36 && midi <= 60) {
        // Prevent duplicates
        if (!list.some(n => n.note === midi)) {
          list.push({
            note: midi,
            name: midiToNoteName(midi),
            octave: Math.floor(midi / 12) - 1,
          });
        }
      }
    }
  }

  return list.sort((a, b) => a.note - b.note);
}
