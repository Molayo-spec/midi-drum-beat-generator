export type InstrumentId = 'kick' | 'snare' | 'closedHat' | 'openHat' | 'clap';

export interface Step {
  active: boolean;
  velocity: number; // 0 to 127
  offset: number;   // Timing offset in MIDI ticks (-12 to +12)
}

export type DrumGrid = Record<InstrumentId, Step[]>;

export interface Preset {
  id: string;
  name: string;
  bpm: number;
  grid: DrumGrid;
}

export interface InstrumentDetail {
  id: InstrumentId;
  name: string;
  note: number; // General MIDI Drum Note
  color: string; // CSS Class for active step
  lightColor: string; // CSS Class for active step glow/text
}

export const INSTRUMENTS: InstrumentDetail[] = [
  { id: 'kick', name: 'Kick', note: 36, color: 'bg-indigo-500', lightColor: 'text-indigo-400' },
  { id: 'snare', name: 'Snare', note: 38, color: 'bg-rose-500', lightColor: 'text-rose-400' },
  { id: 'closedHat', name: 'Closed Hat', note: 42, color: 'bg-amber-500', lightColor: 'text-amber-400' },
  { id: 'openHat', name: 'Open Hat', note: 46, color: 'bg-emerald-500', lightColor: 'text-emerald-400' },
  { id: 'clap', name: 'Clap', note: 39, color: 'bg-cyan-500', lightColor: 'text-cyan-400' },
];

export const createEmptyGrid = (length: number = 16): DrumGrid => {
  const instruments: InstrumentId[] = ['kick', 'snare', 'closedHat', 'openHat', 'clap'];
  const grid = {} as DrumGrid;
  
  instruments.forEach(inst => {
    grid[inst] = Array.from({ length }, () => ({
      active: false,
      velocity: 100,
      offset: 0
    }));
  });
  
  return grid;
};


