export type BassScale = 'major' | 'minor' | 'minorPentatonic' | 'majorPentatonic';

export type BassSoundPreset = 'sub' | 'pluck';

export interface BassStep {
  active: boolean;
  midiNote: number;     // e.g. 36
  noteName: string;     // e.g. "C"
  octave: number;       // e.g. 2
  velocity: number;     // 1~127
  lengthSteps: number;  // 1~16 steps
  offset: number;       // -12~12 ticks
}

export interface BassPattern {
  patternLength: 16 | 32 | 64;
  bpm: number;
  key: string;          // e.g. "C", "D#"
  scale: BassScale;
  soundPreset: BassSoundPreset;
  steps: BassStep[];
}

export const createEmptyBassSteps = (length: number): BassStep[] => {
  return Array.from({ length }, () => ({
    active: false,
    midiNote: 36,
    noteName: 'C',
    octave: 2,
    velocity: 95,
    lengthSteps: 1,
    offset: 0
  }));
};
