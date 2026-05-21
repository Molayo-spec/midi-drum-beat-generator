export type InstrumentId = 'kick' | 'snare' | 'closedHat' | 'openHat' | 'clap';

export interface Step {
  active: boolean;
  velocity: number; // 0 to 127
  offset: number;   // Timing offset in milliseconds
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

// Helper to easily define a grid from steps arrays (0-indexed step indexes)
const buildPresetGrid = (patterns: Record<InstrumentId, number[]>): DrumGrid => {
  const grid = createEmptyGrid();
  
  (Object.keys(patterns) as InstrumentId[]).forEach(inst => {
    patterns[inst].forEach(stepIdx => {
      if (stepIdx >= 0 && stepIdx < 16) {
        grid[inst][stepIdx].active = true;
      }
    });
  });
  
  return grid;
};

export const PRESETS: Preset[] = [
  {
    id: 'hiphop',
    name: 'Hip-hop',
    bpm: 90,
    grid: buildPresetGrid({
      kick: [0, 8, 11],
      snare: [4, 12],
      closedHat: [0, 2, 4, 6, 8, 10, 12, 14],
      openHat: [14],
      clap: [12]
    })
  },
  {
    id: 'trap',
    name: 'Trap',
    bpm: 140,
    grid: buildPresetGrid({
      kick: [0, 6, 9, 13],
      snare: [8],
      closedHat: [0, 2, 3, 4, 6, 8, 10, 11, 12, 14, 15],
      openHat: [14],
      clap: [4, 12]
    })
  },
  {
    id: 'house',
    name: 'House',
    bpm: 126,
    grid: buildPresetGrid({
      kick: [0, 4, 8, 12],
      snare: [4, 12],
      closedHat: [0, 2, 4, 6, 8, 10, 12, 14],
      openHat: [2, 6, 10, 14],
      clap: [4, 12]
    })
  },
  {
    id: 'rock',
    name: 'Rock',
    bpm: 120,
    grid: buildPresetGrid({
      kick: [0, 8, 10],
      snare: [4, 12],
      closedHat: [0, 2, 4, 6, 8, 10, 12, 14],
      openHat: [14],
      clap: []
    })
  },
  {
    id: 'funk',
    name: 'Funk',
    bpm: 105,
    grid: buildPresetGrid({
      kick: [0, 6, 10],
      snare: [4, 12, 15],
      closedHat: [0, 1, 2, 4, 6, 8, 9, 10, 12, 14],
      openHat: [14],
      clap: []
    })
  }
];
