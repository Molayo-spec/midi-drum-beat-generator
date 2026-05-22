import { DrumGrid, InstrumentId, createEmptyGrid } from '../types';

export interface GenrePreset {
  id: string;
  name: string;
  description: string;
  recommendedTempo: number;
  pattern: Record<InstrumentId, number[]>; // 1-based step numbers
}

export const GENRE_PRESETS: GenrePreset[] = [
  {
    id: 'rock',
    name: 'Rock',
    description: '기본 8비트 록 드럼 패턴',
    recommendedTempo: 120,
    pattern: {
      kick: [1, 7, 11],
      snare: [5, 13],
      closedHat: [1, 3, 5, 7, 9, 11, 13, 15],
      openHat: [16],
      clap: []
    }
  },
  {
    id: 'hiphop',
    name: 'Hip-hop',
    description: '묵직한 붐뱁/힙합 기본 패턴',
    recommendedTempo: 92,
    pattern: {
      kick: [1, 4, 9, 11],
      snare: [5, 13],
      closedHat: [1, 3, 5, 7, 9, 11, 13, 15],
      openHat: [12],
      clap: []
    }
  },
  {
    id: 'trap',
    name: 'Trap',
    description: '트랩 하프타임 기본 패턴',
    recommendedTempo: 140,
    pattern: {
      kick: [1, 7, 10, 12, 15],
      snare: [9],
      closedHat: [1, 2, 3, 5, 6, 7, 9, 10, 11, 13, 14, 15],
      openHat: [16],
      clap: [9]
    }
  },
  {
    id: 'funk',
    name: 'Funk',
    description: '싱코페이션 있는 펑크 그루브 패턴',
    recommendedTempo: 105,
    pattern: {
      kick: [1, 4, 7, 11, 14],
      snare: [5, 13],
      closedHat: [1, 3, 5, 7, 9, 11, 13, 15],
      openHat: [8, 16],
      clap: [4, 12] // Rim/Perc (4, 12) 매핑
    }
  },
  {
    id: 'edm',
    name: 'EDM',
    description: '4-on-the-floor 댄스 기본 패턴',
    recommendedTempo: 128,
    pattern: {
      kick: [1, 5, 9, 13],
      snare: [5, 13],
      closedHat: [],
      openHat: [1, 3, 7, 11, 15], // Off-beat + Crash(1) 매핑
      clap: [5, 13]
    }
  },
  {
    id: 'ballad',
    name: 'Ballad',
    description: '느린 팝/발라드용 단순 패턴',
    recommendedTempo: 72,
    pattern: {
      kick: [1, 9],
      snare: [5, 13],
      closedHat: [1, 5, 9, 13],
      openHat: [16],
      clap: []
    }
  },
  {
    id: 'reggaeton',
    name: 'Reggaeton',
    description: 'Dembow 계열 리듬 기본 패턴',
    recommendedTempo: 96,
    pattern: {
      kick: [1, 4, 7, 11, 14],
      snare: [5, 9, 13],
      closedHat: [1, 3, 5, 7, 9, 11, 13, 15],
      openHat: [],
      clap: [4, 5, 9, 12, 13, 16] // Snare/Clap 레이어(5, 9, 13) + Rim/Perc(4, 12, 16)
    }
  }
];

// Helper to convert 1-based step numbers to 0-based grid cell representation and scale it to patternLength
export const buildPresetGrid = (pattern: Record<InstrumentId, number[]>, targetLength: number): DrumGrid => {
  const grid = createEmptyGrid(targetLength);
  const baseLength = 16;
  const repeatCount = Math.ceil(targetLength / baseLength);

  (Object.keys(pattern) as InstrumentId[]).forEach(instId => {
    const activeSteps1Based = pattern[instId];
    for (let r = 0; r < repeatCount; r++) {
      const offset = r * baseLength;
      activeSteps1Based.forEach(step1Based => {
        const step0Based = step1Based - 1;
        const globalIdx = offset + step0Based;
        if (globalIdx < targetLength) {
          grid[instId][globalIdx] = {
            active: true,
            velocity: 100,
            offset: 0
          };
        }
      });
    }
  });

  return grid;
};

// Create legacy option list for dropdown compatibility
export const PRESETS = GENRE_PRESETS.map(gp => ({
  id: gp.id,
  name: gp.name,
  bpm: gp.recommendedTempo,
  description: gp.description
}));
