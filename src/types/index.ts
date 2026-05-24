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
  { id: 'kick', name: 'Kick', note: 36, color: 'bg-[#7C84DE]', lightColor: 'text-[#7C84DE]' },
  { id: 'snare', name: 'Snare', note: 38, color: 'bg-[#E57C90]', lightColor: 'text-[#E57C90]' },
  { id: 'closedHat', name: 'Closed Hat', note: 42, color: 'bg-[#E5A96A]', lightColor: 'text-[#E5A96A]' },
  { id: 'openHat', name: 'Open Hat', note: 46, color: 'bg-[#6EBE9F]', lightColor: 'text-[#6EBE9F]' },
  { id: 'clap', name: 'Clap', note: 39, color: 'bg-[#62B1C2]', lightColor: 'text-[#62B1C2]' },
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


