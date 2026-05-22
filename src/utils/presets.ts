import { DrumGrid, InstrumentId, createEmptyGrid } from '../types';

export type PresetStep = number | { step: number; velocity?: number };

export interface GenrePreset {
  id: string;
  name: string;
  description: string;
  recommendedTempo: number;
  pattern: Record<InstrumentId, PresetStep[]>; // 1-based step numbers or steps with dynamics
}

export const GENRE_PRESETS: GenrePreset[] = [
  {
    id: 'rock',
    name: 'Rock',
    description: '기본 8비트 록 드럼 패턴 (하이햇 강약 대비 및 백비트 악센트)',
    recommendedTempo: 120,
    pattern: {
      kick: [
        { step: 1, velocity: 120 },
        { step: 7, velocity: 100 },
        { step: 11, velocity: 120 }
      ],
      snare: [
        { step: 5, velocity: 120 },
        { step: 13, velocity: 120 }
      ],
      closedHat: [
        { step: 1, velocity: 110 },
        { step: 3, velocity: 80 },
        { step: 5, velocity: 110 },
        { step: 7, velocity: 80 },
        { step: 9, velocity: 110 },
        { step: 11, velocity: 80 },
        { step: 13, velocity: 110 },
        { step: 15, velocity: 80 }
      ],
      openHat: [
        { step: 16, velocity: 110 }
      ],
      clap: []
    }
  },
  {
    id: 'hiphop',
    name: 'Hip-hop',
    description: '묵직한 붐뱁 힙합 기본 패턴 (레이어드 고스트 롤 포함)',
    recommendedTempo: 92,
    pattern: {
      kick: [
        { step: 1, velocity: 120 },
        { step: 4, velocity: 90 },
        { step: 9, velocity: 120 },
        { step: 11, velocity: 85 }
      ],
      snare: [
        { step: 5, velocity: 120 },
        { step: 13, velocity: 120 },
        { step: 15, velocity: 45 } // 고스트 스네어
      ],
      closedHat: [
        { step: 1, velocity: 115 },
        { step: 3, velocity: 80 },
        { step: 5, velocity: 100 },
        { step: 7, velocity: 80 },
        { step: 9, velocity: 110 },
        { step: 11, velocity: 80 },
        { step: 13, velocity: 105 },
        { step: 15, velocity: 75 }
      ],
      openHat: [
        { step: 12, velocity: 95 }
      ],
      clap: []
    }
  },
  {
    id: 'trap',
    name: 'Trap',
    description: '트랩 하프타임 패턴 (하이햇 롤 강약 다이내믹스)',
    recommendedTempo: 140,
    pattern: {
      kick: [
        { step: 1, velocity: 120 },
        { step: 7, velocity: 110 },
        { step: 10, velocity: 85 },
        { step: 12, velocity: 100 },
        { step: 15, velocity: 115 }
      ],
      snare: [
        { step: 9, velocity: 120 }
      ],
      closedHat: [
        { step: 1, velocity: 115 },
        { step: 2, velocity: 80 },
        { step: 3, velocity: 100 },
        { step: 5, velocity: 120 },
        { step: 6, velocity: 85 },
        { step: 7, velocity: 100 },
        { step: 9, velocity: 115 },
        { step: 10, velocity: 80 },
        { step: 11, velocity: 105 },
        { step: 13, velocity: 120 },
        { step: 14, velocity: 90 },
        { step: 15, velocity: 100 }
      ],
      openHat: [
        { step: 16, velocity: 95 }
      ],
      clap: [
        { step: 9, velocity: 110 }
      ]
    }
  },
  {
    id: 'funk',
    name: 'Funk',
    description: '역동적인 펑키 그루브 (디테일한 고스트 스네어 배치)',
    recommendedTempo: 105,
    pattern: {
      kick: [
        { step: 1, velocity: 120 },
        { step: 4, velocity: 95 },
        { step: 7, velocity: 110 },
        { step: 11, velocity: 100 },
        { step: 14, velocity: 90 }
      ],
      snare: [
        { step: 5, velocity: 120 },
        { step: 13, velocity: 120 },
        { step: 7, velocity: 40 },  // 고스트 스네어
        { step: 12, velocity: 35 }, // 고스트 스네어
        { step: 14, velocity: 40 }  // 고스트 스네어
      ],
      closedHat: [
        { step: 1, velocity: 110 },
        { step: 3, velocity: 75 },
        { step: 5, velocity: 100 },
        { step: 7, velocity: 80 },
        { step: 9, velocity: 110 },
        { step: 11, velocity: 75 },
        { step: 13, velocity: 105 },
        { step: 15, velocity: 80 }
      ],
      openHat: [
        { step: 8, velocity: 95 },
        { step: 16, velocity: 100 }
      ],
      clap: [
        { step: 4, velocity: 110 },  // Rim/Perc 대용
        { step: 12, velocity: 100 }  // Rim/Perc 대용
      ]
    }
  },
  {
    id: 'edm',
    name: 'EDM',
    description: '4-on-the-floor 강력한 비트 (오프비트 오픈햇 및 Snare+Clap 레이어)',
    recommendedTempo: 128,
    pattern: {
      kick: [
        { step: 1, velocity: 125 },
        { step: 5, velocity: 125 },
        { step: 9, velocity: 125 },
        { step: 13, velocity: 125 }
      ],
      snare: [
        { step: 5, velocity: 120 },
        { step: 13, velocity: 120 }
      ],
      closedHat: [],
      openHat: [
        { step: 1, velocity: 120 },  // Crash 느낌
        { step: 3, velocity: 110 },
        { step: 7, velocity: 110 },
        { step: 11, velocity: 110 },
        { step: 15, velocity: 110 }
      ],
      clap: [
        { step: 5, velocity: 115 },
        { step: 13, velocity: 115 }
      ]
    }
  },
  {
    id: 'ballad',
    name: 'Ballad',
    description: '느리고 섬세한 발라드 루프 (고스트 노트와 부드러운 하이햇)',
    recommendedTempo: 72,
    pattern: {
      kick: [
        { step: 1, velocity: 115 },
        { step: 9, velocity: 100 }
      ],
      snare: [
        { step: 5, velocity: 120 },
        { step: 13, velocity: 120 },
        { step: 7, velocity: 35 },  // 고스트 스네어
        { step: 15, velocity: 35 }  // 고스트 스네어
      ],
      closedHat: [
        { step: 1, velocity: 100 },
        { step: 5, velocity: 95 },
        { step: 9, velocity: 100 },
        { step: 13, velocity: 95 }
      ],
      openHat: [
        { step: 16, velocity: 85 }
      ],
      clap: []
    }
  },
  {
    id: 'reggaeton',
    name: 'Reggaeton',
    description: 'Dembow 계열 라틴 댄스홀 (탄력 있는 악센트와 묵직한 당김음)',
    recommendedTempo: 96,
    pattern: {
      kick: [
        { step: 1, velocity: 120 },
        { step: 4, velocity: 100 },
        { step: 7, velocity: 115 },
        { step: 11, velocity: 100 },
        { step: 14, velocity: 115 }
      ],
      snare: [
        { step: 5, velocity: 120 },
        { step: 9, velocity: 120 },
        { step: 13, velocity: 120 }
      ],
      closedHat: [
        { step: 1, velocity: 100 },
        { step: 3, velocity: 80 },
        { step: 5, velocity: 95 },
        { step: 7, velocity: 85 },
        { step: 9, velocity: 100 },
        { step: 11, velocity: 80 },
        { step: 13, velocity: 95 },
        { step: 15, velocity: 85 }
      ],
      openHat: [],
      clap: [
        { step: 4, velocity: 90 },
        { step: 5, velocity: 105 },
        { step: 9, velocity: 105 },
        { step: 12, velocity: 90 },
        { step: 13, velocity: 105 },
        { step: 16, velocity: 95 }
      ]
    }
  }
];

export const clampVelocity = (value: any): number => {
  if (value === undefined || value === null || typeof value !== 'number' || Number.isNaN(value)) {
    return 100;
  }
  return Math.max(1, Math.min(127, Math.round(value)));
};

// Helper to convert 1-based step numbers to 0-based grid cell representation and scale it to patternLength
export const buildPresetGrid = (pattern: Record<InstrumentId, PresetStep[]>, targetLength: number): DrumGrid => {
  const grid = createEmptyGrid(targetLength);
  const baseLength = 16;
  const repeatCount = Math.ceil(targetLength / baseLength);

  (Object.keys(pattern) as InstrumentId[]).forEach(instId => {
    const activeSteps = pattern[instId];
    if (!Array.isArray(activeSteps)) return; // Safely ignore non-array step containers

    for (let r = 0; r < repeatCount; r++) {
      const offset = r * baseLength;
      activeSteps.forEach(presetStep => {
        if (presetStep === null || presetStep === undefined) return; // Safely ignore null/undefined steps

        let step1Based: number;
        let velVal = 100; // default velocity

        if (typeof presetStep === 'number') {
          step1Based = presetStep;
        } else if (typeof presetStep === 'object' && 'step' in presetStep) {
          step1Based = presetStep.step;
          velVal = clampVelocity(presetStep.velocity);
        } else {
          return; // Safely ignore unknown/invalid step structures
        }

        // Validate step1Based is a valid integer between 1 and 16
        if (
          typeof step1Based !== 'number' ||
          Number.isNaN(step1Based) ||
          !Number.isInteger(step1Based) ||
          step1Based < 1 ||
          step1Based > 16
        ) {
          return; // Safely ignore out-of-bounds or non-integer steps
        }

        const step0Based = step1Based - 1;
        const globalIdx = offset + step0Based;
        if (globalIdx >= 0 && globalIdx < targetLength) {
          grid[instId][globalIdx] = {
            active: true,
            velocity: velVal,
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
