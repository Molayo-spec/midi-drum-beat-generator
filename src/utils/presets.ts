import { DrumGrid, InstrumentId, createEmptyGrid } from '../types';
import { clampVelocity } from './velocity';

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
        { step: 9, velocity: 115 },
        { step: 11, velocity: 105 }
      ],
      snare: [
        { step: 5, velocity: 125 },
        { step: 13, velocity: 125 }
      ],
      closedHat: [
        { step: 1, velocity: 105 },
        { step: 3, velocity: 75 },
        { step: 5, velocity: 105 },
        { step: 7, velocity: 75 },
        { step: 9, velocity: 105 },
        { step: 11, velocity: 75 },
        { step: 13, velocity: 105 },
        { step: 15, velocity: 75 }
      ],
      openHat: [
        { step: 16, velocity: 60 }
      ],
      clap: []
    }
  },
  {
    id: 'indiepop',
    name: 'Indie Pop',
    description: '헐렁하고 사람 손맛이 있는 중간 텐션의 팝 밴드 드럼 패턴',
    recommendedTempo: 104,
    pattern: {
      kick: [
        { step: 1, velocity: 112 },
        { step: 7, velocity: 88 },
        { step: 11, velocity: 96 },
        { step: 14, velocity: 78 }
      ],
      snare: [
        { step: 5, velocity: 108 },
        { step: 13, velocity: 112 },
        { step: 15, velocity: 38 }
      ],
      closedHat: [
        { step: 1, velocity: 88 },
        { step: 3, velocity: 58 },
        { step: 5, velocity: 82 },
        { step: 7, velocity: 60 },
        { step: 9, velocity: 86 },
        { step: 11, velocity: 58 },
        { step: 13, velocity: 84 },
        { step: 15, velocity: 62 },
        { step: 16, velocity: 50 }
      ],
      openHat: [
        { step: 16, velocity: 72 }
      ],
      clap: [
        { step: 13, velocity: 55 }
      ]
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
        { step: 9, velocity: 115 },
        { step: 11, velocity: 95 }
      ],
      snare: [
        { step: 5, velocity: 122 },
        { step: 13, velocity: 120 },
        { step: 15, velocity: 40 } // 고스트 스네어
      ],
      closedHat: [
        { step: 1, velocity: 90 },
        { step: 3, velocity: 65 },
        { step: 5, velocity: 85 },
        { step: 7, velocity: 60 },
        { step: 9, velocity: 90 },
        { step: 11, velocity: 65 },
        { step: 13, velocity: 85 },
        { step: 15, velocity: 70 }
      ],
      openHat: [
        { step: 12, velocity: 85 }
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
        { step: 1, velocity: 122 },
        { step: 7, velocity: 110 },
        { step: 11, velocity: 105 },
        { step: 15, velocity: 115 }
      ],
      snare: [
        { step: 9, velocity: 122 }
      ],
      closedHat: [
        { step: 1, velocity: 95 },
        { step: 2, velocity: 40 },
        { step: 3, velocity: 80 },
        { step: 4, velocity: 40 },
        { step: 5, velocity: 95 },
        { step: 6, velocity: 50 },
        { step: 7, velocity: 80 },
        { step: 8, velocity: 45 },
        { step: 9, velocity: 95 },
        { step: 10, velocity: 40 },
        { step: 11, velocity: 85 },
        { step: 12, velocity: 45 },
        { step: 13, velocity: 95 },
        { step: 14, velocity: 50 },
        { step: 15, velocity: 80 },
        { step: 16, velocity: 45 }
      ],
      openHat: [
        { step: 16, velocity: 90 }
      ],
      clap: [
        { step: 9, velocity: 118 }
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
        { step: 4, velocity: 90 },
        { step: 7, velocity: 115 },
        { step: 10, velocity: 85 },
        { step: 14, velocity: 95 }
      ],
      snare: [
        { step: 5, velocity: 118 },
        { step: 13, velocity: 118 },
        { step: 7, velocity: 38 },  // 고스트 스네어
        { step: 12, velocity: 32 }, // 고스트 스네어
        { step: 14, velocity: 38 }  // 고스트 스네어
      ],
      closedHat: [
        { step: 1, velocity: 105 },
        { step: 3, velocity: 55 },
        { step: 5, velocity: 95 },
        { step: 7, velocity: 50 },
        { step: 9, velocity: 105 },
        { step: 11, velocity: 60 },
        { step: 13, velocity: 95 },
        { step: 15, velocity: 55 }
      ],
      openHat: [
        { step: 8, velocity: 85 },
        { step: 16, velocity: 90 }
      ],
      clap: [
        { step: 4, velocity: 50 },  // Rim 대용
        { step: 12, velocity: 45 }  // Rim 대용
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
        { step: 5, velocity: 118 },
        { step: 13, velocity: 118 }
      ],
      closedHat: [
        { step: 2, velocity: 80 },
        { step: 6, velocity: 80 },
        { step: 10, velocity: 80 },
        { step: 14, velocity: 80 }
      ],
      openHat: [
        { step: 3, velocity: 115 },
        { step: 7, velocity: 115 },
        { step: 11, velocity: 115 },
        { step: 15, velocity: 115 }
      ],
      clap: [
        { step: 5, velocity: 120 },
        { step: 13, velocity: 120 }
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
        { step: 1, velocity: 90 },
        { step: 9, velocity: 80 }
      ],
      snare: [
        { step: 5, velocity: 80 },
        { step: 13, velocity: 75 },
        { step: 7, velocity: 25 },  // 고스트 스네어
        { step: 15, velocity: 25 }  // 고스트 스네어
      ],
      closedHat: [
        { step: 1, velocity: 55 },
        { step: 5, velocity: 45 },
        { step: 9, velocity: 55 },
        { step: 13, velocity: 45 }
      ],
      openHat: [],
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
        { step: 9, velocity: 120 },
        { step: 12, velocity: 100 }
      ],
      snare: [
        { step: 5, velocity: 118 },
        { step: 8, velocity: 110 },
        { step: 13, velocity: 118 },
        { step: 16, velocity: 110 }
      ],
      closedHat: [
        { step: 1, velocity: 85 },
        { step: 3, velocity: 70 },
        { step: 5, velocity: 80 },
        { step: 7, velocity: 75 },
        { step: 9, velocity: 85 },
        { step: 11, velocity: 70 },
        { step: 13, velocity: 80 },
        { step: 15, velocity: 75 }
      ],
      openHat: [],
      clap: [
        { step: 5, velocity: 105 },
        { step: 8, velocity: 95 },
        { step: 13, velocity: 105 },
        { step: 16, velocity: 95 }
      ]
    }
  }
];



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
