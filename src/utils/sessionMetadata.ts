import { DrumGrid, INSTRUMENTS } from '../types';
import { BassScale, BassSoundPreset, BassStep } from './bassTypes';
import { GENRE_PRESETS } from './presets';

export interface SessionMetadataInput {
  bpm: number;
  patternLength: 16 | 32 | 64;
  key: string;
  scale: BassScale;
  selectedBassStrategy: string;
  genrePresetId?: string;
  appliedTimingLabel?: string;
  previewKit?: 'clean' | 'punchy';
  soundPreset: BassSoundPreset;
  drumGrid: DrumGrid;
  bassSteps: BassStep[];
}

export interface SessionMetadata {
  schema: string;
  sourceApp: string;
  createdBy: string;
  format: string;
  version: number;
  bpm: number;
  timeSignature: string;
  ppq: number;
  ticksPerStep: number;
  patternLength: number;
  bars: number;
  key: string;
  scale: string;
  genrePreset: string;
  groovePreset: string;
  bassStrategy: string;
  drumKit: string;
  bassSound: string;
  rhythmIntensity: 'low' | 'medium' | 'high';
  mood: string;
  density: {
    drums: number;
    bass: number;
  };
  tracks: {
    index: number;
    name: string;
    type: 'drums' | 'bass';
    channel: number;
  }[];
  chords: string[];
  chordSource: string;
  harmonyConfidence: number;
  toplineHints: {
    recommendedRegister: 'low' | 'mid' | 'high';
    phraseDensity: 'low' | 'medium' | 'high';
    avoidTooBusyMelody: boolean;
    safeScaleDegrees: number[];
    strongBeatSteps: number[];
  };
}

export function buildSessionMetadata(input: SessionMetadataInput): SessionMetadata {
  const {
    bpm,
    patternLength,
    key,
    scale,
    selectedBassStrategy,
    genrePresetId,
    appliedTimingLabel,
    previewKit,
    soundPreset,
    drumGrid,
    bassSteps,
  } = input;

  // 1. Calculate Drum Density & Avg Velocity
  let activeDrumEvents = 0;
  let totalDrumVelocity = 0;
  INSTRUMENTS.forEach((inst) => {
    const steps = drumGrid[inst.id];
    if (steps) {
      steps.forEach((step) => {
        if (step.active) {
          activeDrumEvents++;
          totalDrumVelocity += step.velocity || 90;
        }
      });
    }
  });
  const instrumentCount = INSTRUMENTS.length; // 5
  const drumDensity = activeDrumEvents / (patternLength * instrumentCount);
  const avgDrumVelocity = activeDrumEvents > 0 ? totalDrumVelocity / activeDrumEvents : 0;

  // 2. Calculate Bass Density & Avg Velocity
  let activeBassSteps = 0;
  let totalBassVelocity = 0;
  bassSteps.forEach((step) => {
    if (step.active) {
      activeBassSteps++;
      totalBassVelocity += step.velocity || 95;
    }
  });
  const bassDensity = activeBassSteps / patternLength;
  const avgBassVelocity = activeBassSteps > 0 ? totalBassVelocity / activeBassSteps : 0;

  // 3. Rhythm Intensity heuristic
  // low: density is low and velocities are low
  // high: density is high or average velocity is high
  // medium: otherwise
  const totalDensity = drumDensity + bassDensity;
  let rhythmIntensity: 'low' | 'medium' | 'high' = 'medium';
  if (totalDensity > 0.55 || avgDrumVelocity > 105 || avgBassVelocity > 105) {
    rhythmIntensity = 'high';
  } else if (totalDensity < 0.22 && avgDrumVelocity < 85 && avgBassVelocity < 85) {
    rhythmIntensity = 'low';
  }

  // 4. Mood heuristic based on scale
  let mood = 'neutral';
  if (scale.toLowerCase().includes('major')) {
    mood = 'happy';
  } else if (scale.toLowerCase().includes('minor')) {
    mood = 'dark';
  }

  // 5. Presets human-readable names
  const genreMatch = GENRE_PRESETS.find((p) => p.id === genrePresetId);
  const genrePreset = genreMatch ? genreMatch.name : (genrePresetId || 'Custom');
  
  // Clean groove label
  let groovePreset = 'Standard';
  if (appliedTimingLabel) {
    if (appliedTimingLabel.startsWith('Groove: ')) {
      groovePreset = appliedTimingLabel.replace('Groove: ', '');
    } else if (appliedTimingLabel.startsWith('Basic: ')) {
      groovePreset = appliedTimingLabel.replace('Basic: ', '');
    } else {
      groovePreset = appliedTimingLabel;
    }
  }

  // Map strategy keys to readable text
  const strategyLabels: Record<string, string> = {
    'generate-drums': 'Generate from Drums',
    'root-follow': 'Root Follow',
    'indie-pulse': 'Indie Pulse',
    'pop-bounce': 'Pop Bounce Bass',
    'edm-offbeat': 'EDM Offbeat',
    'trap-sub': 'Trap Sub',
    'ballad-root-hold': 'Ballad Root Hold',
    'funk-pocket': 'Funk Pocket Bass',
    'reggaeton-dembow': 'Reggaeton Dembow Bass',
  };
  const bassStrategy = strategyLabels[selectedBassStrategy] || selectedBassStrategy;

  const drumKit = previewKit === 'clean' ? 'Clean' : 'Punchy';
  const bassSound = soundPreset === 'sub' ? 'Sub' : 'Pluck';

  // 6. Topline Hints
  // If bass is sub-heavy, suggest mid register to leave space. If major, high works nicely.
  const recommendedRegister: 'low' | 'mid' | 'high' = 
    soundPreset === 'sub' ? 'mid' : (scale.toLowerCase().includes('major') ? 'high' : 'mid');
  
  const phraseDensity = rhythmIntensity;
  const avoidTooBusyMelody = drumDensity > 0.42 || bassDensity > 0.38;

  const safeScaleDegrees = scale.toLowerCase().includes('pentatonic') 
    ? [1, 2, 3, 5, 6] 
    : [1, 3, 5];

  const strongBeatSteps = [1, 5, 9, 13];

  return {
    schema: 'mdbg.session.v1',
    sourceApp: 'midi-drum-beat-generator',
    createdBy: 'MIDI Drum Beat Generator',
    format: 'session-midi',
    version: 1,

    bpm,
    timeSignature: '4/4',
    ppq: 128,
    ticksPerStep: 32,
    patternLength,
    bars: patternLength / 16,

    key,
    scale,

    genrePreset,
    groovePreset,
    bassStrategy,
    drumKit,
    bassSound,

    rhythmIntensity,
    mood,
    density: {
      drums: parseFloat(drumDensity.toFixed(4)),
      bass: parseFloat(bassDensity.toFixed(4)),
    },

    tracks: [
      {
        index: 1,
        name: 'Drums',
        type: 'drums',
        channel: 10,
      },
      {
        index: 2,
        name: 'Bass',
        type: 'bass',
        channel: 1,
      },
    ],

    chords: [],
    chordSource: 'none',
    harmonyConfidence: 0,

    toplineHints: {
      recommendedRegister,
      phraseDensity,
      avoidTooBusyMelody,
      safeScaleDegrees,
      strongBeatSteps,
    },
  };
}
