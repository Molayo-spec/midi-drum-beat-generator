import { DrumGrid, INSTRUMENTS } from '../types';
import { BassSoundPreset, BassStep } from './bassTypes';
import { DrumPreviewEngine } from './drumPreviewEngine';
import { bassSynthEngine } from './bassSynthEngine';

const countActiveDrumEvents = (grid: DrumGrid | null): number => {
  if (!grid) return 0;
  let count = 0;
  for (const instId in grid) {
    const steps = grid[instId as keyof DrumGrid];
    if (Array.isArray(steps)) {
      for (let i = 0; i < steps.length; i++) {
        if (steps[i] && steps[i].active) {
          count++;
        }
      }
    }
  }
  return count;
};

export type CombinedPreviewMode = 'bass-only' | 'drum-bass';

export interface CombinedPreviewInput {
  mode: CombinedPreviewMode;
  bpm: number;
  patternLength: 16 | 32 | 64;
  drumGrid?: DrumGrid;
  bassSteps: BassStep[];
  drumPreviewKit?: 'clean' | 'punchy';
  bassSoundPreset: BassSoundPreset;
  onStep?: (step: number) => void;
  startStep?: number;
}

interface LastDrumTrigger {
  stepIdx: number;
  time: number;
}

class CombinedPreviewEngine {
  private isPlaying = false;
  private timerId: NodeJS.Timeout | null = null;
  private playbackToken = 0;

  private mode: CombinedPreviewMode = 'bass-only';
  private bpm = 120;
  private patternLength: 16 | 32 | 64 = 16;
  private drumGrid: DrumGrid | null = null;
  private bassSteps: BassStep[] = [];
  private drumPreviewKit: 'clean' | 'punchy' = 'punchy';
  private bassSoundPreset: BassSoundPreset = 'sub';
  
  private drumEngine: DrumPreviewEngine | null = null;
  private onStepCallback?: (step: number) => void;
  private currentStep = 0;

  // Duplicate trigger guard state for drums
  private lastDrumTriggers: Record<string, LastDrumTrigger> = {};

  start(input: CombinedPreviewInput) {
    if (this.isPlaying) return;

    this.playbackToken++;
    const localToken = this.playbackToken;

    this.isPlaying = true;
    this.mode = input.mode;
    this.bpm = input.bpm;
    this.patternLength = input.patternLength;
    this.drumGrid = input.drumGrid || null;
    this.bassSteps = input.bassSteps;
    this.drumPreviewKit = input.drumPreviewKit || 'punchy';
    this.bassSoundPreset = input.bassSoundPreset;
    this.onStepCallback = input.onStep;
    this.currentStep = input.startStep !== undefined ? input.startStep : 0;
    this.lastDrumTriggers = {};

    const ctx = bassSynthEngine.getAudioContext();
    if (!ctx) {
      this.isPlaying = false;
      return;
    }

    if (ctx.state === 'suspended') {
      ctx.resume();
    }

    if (process.env.NODE_ENV === 'development') {
      console.log(`[Combined Preview] start mode=${this.mode} bpm=${this.bpm} patternLength=${this.patternLength} token=${localToken}`);
    }

    // Initialize/configure DrumPreviewEngine
    if (!this.drumEngine) {
      this.drumEngine = new DrumPreviewEngine(ctx, {
        masterVolume: 85,
        kit: this.drumPreviewKit
      });
    } else {
      this.drumEngine.setKit(this.drumPreviewKit);
    }

    // Set BPM and preset on Bass Synth Engine
    bassSynthEngine.setBpm(this.bpm);
    bassSynthEngine.setSoundPreset(this.bassSoundPreset);

    const runStep = (stepIdx: number) => {
      if (!this.isPlaying || localToken !== this.playbackToken) return;

      const now = ctx.currentTime;

      // 1. Play drum sounds if in drum-bass mode
      if (this.mode === 'drum-bass' && this.drumGrid && this.drumEngine) {
        const drumEventsCount = countActiveDrumEvents(this.drumGrid);
        if (drumEventsCount === 0) {
          if (process.env.NODE_ENV === 'development' && stepIdx === 0) {
            console.log('[Combined Preview] no playable drum events; fallback to bass-only');
          }
        } else {
          const stepDuration = 60 / this.bpm / 4;
          let drumTriggeredCount = 0;

          INSTRUMENTS.forEach(inst => {
            const steps = this.drumGrid![inst.id];
            const s = steps ? steps[stepIdx] : null;
            if (s && s.active) {
              const offsetSec = (s.offset / 32) * stepDuration;
              const targetTime = now + offsetSec;

              // Duplicate trigger guard check
              const last = this.lastDrumTriggers[inst.id];
              const timeDelta = last ? Math.abs(targetTime - last.time) : 999;
              if (last && last.stepIdx === stepIdx && timeDelta < 0.08) {
                if (process.env.NODE_ENV === 'development') {
                  console.log(`[Combined Preview] duplicate skipped step=${stepIdx} type=${inst.id}`);
                }
                return;
              }

              this.lastDrumTriggers[inst.id] = { stepIdx, time: targetTime };
              drumTriggeredCount++;

              let startTime = targetTime;
              if (startTime < now + 0.005) {
                startTime = now + 0.005;
              }
              this.drumEngine!.playInstrument(inst.id, startTime, s.velocity);
            }
          });

          if (process.env.NODE_ENV === 'development' && drumTriggeredCount > 0) {
            const bassStep = this.bassSteps[stepIdx];
            const bassActive = !!(bassStep && bassStep.active);
            console.log(`[Combined Preview] step=${stepIdx} drumEvents=${drumTriggeredCount} bassActive=${bassActive}`);
          }
        }
      }

      // 2. Play bass sound (both modes)
      const bassStep = this.bassSteps[stepIdx];
      if (bassStep && bassStep.active) {
        bassSynthEngine.playBassNote(
          bassStep.midiNote,
          bassStep.velocity,
          bassStep.lengthSteps,
          bassStep.offset,
          stepIdx
        );
      }

      // Trigger visual UI update callback
      if (this.onStepCallback) {
        this.onStepCallback(stepIdx);
      }
    };

    // Trigger first step immediately
    runStep(this.currentStep);

    const intervalMs = (60 / this.bpm / 4) * 1000;
    this.timerId = setInterval(() => {
      if (!this.isPlaying || localToken !== this.playbackToken) {
        if (this.timerId) {
          clearInterval(this.timerId);
          this.timerId = null;
        }
        return;
      }
      this.currentStep = (this.currentStep + 1) % this.patternLength;
      runStep(this.currentStep);
    }, intervalMs);
  }

  stop(reason: string = 'user') {
    if (process.env.NODE_ENV === 'development' && this.isPlaying) {
      console.log(`[Combined Preview] stop reason=${reason} token=${this.playbackToken}`);
    }
    this.playbackToken++;
    this.isPlaying = false;
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
    // Bass Synth Engine stops itself cleanly with a short release fade-out
    bassSynthEngine.stopAll(reason);
  }

  dispose() {
    this.stop('dispose');
    if (this.drumEngine) {
      this.drumEngine.dispose();
      this.drumEngine = null;
    }
  }

  updateParams(params: Partial<CombinedPreviewInput>) {
    if (params.bpm !== undefined && params.bpm !== this.bpm) {
      this.bpm = params.bpm;
      bassSynthEngine.setBpm(this.bpm);
      if (this.isPlaying) {
        this.restartInterval();
      }
    }
    if (params.mode !== undefined) {
      this.mode = params.mode;
    }
    if (params.drumGrid !== undefined) {
      this.drumGrid = params.drumGrid;
    }
    if (params.bassSteps !== undefined) {
      this.bassSteps = params.bassSteps;
    }
    if (params.drumPreviewKit !== undefined) {
      this.drumPreviewKit = params.drumPreviewKit;
      if (this.drumEngine) {
        this.drumEngine.setKit(this.drumPreviewKit);
      }
    }
    if (params.bassSoundPreset !== undefined) {
      this.bassSoundPreset = params.bassSoundPreset;
      bassSynthEngine.setSoundPreset(this.bassSoundPreset);
    }
    if (params.patternLength !== undefined) {
      this.patternLength = params.patternLength;
    }
  }

  setBpm(bpm: number) {
    this.updateParams({ bpm });
  }

  setMode(mode: CombinedPreviewMode) {
    this.updateParams({ mode });
  }

  isRunning(): boolean {
    return this.isPlaying;
  }

  private restartInterval() {
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
    const intervalMs = (60 / this.bpm / 4) * 1000;
    const localToken = this.playbackToken;

    const runStep = (stepIdx: number) => {
      if (!this.isPlaying || localToken !== this.playbackToken) return;

      const ctx = bassSynthEngine.getAudioContext();
      if (!ctx) return;
      const now = ctx.currentTime;

      // 1. Play drum sounds if in drum-bass mode
      if (this.mode === 'drum-bass' && this.drumGrid && this.drumEngine) {
        const drumEventsCount = countActiveDrumEvents(this.drumGrid);
        if (drumEventsCount === 0) {
          if (process.env.NODE_ENV === 'development' && stepIdx === 0) {
            console.log('[Combined Preview] no playable drum events; fallback to bass-only');
          }
        } else {
          const stepDuration = 60 / this.bpm / 4;
          let drumTriggeredCount = 0;

          INSTRUMENTS.forEach(inst => {
            const steps = this.drumGrid![inst.id];
            const s = steps ? steps[stepIdx] : null;
            if (s && s.active) {
              const offsetSec = (s.offset / 32) * stepDuration;
              const targetTime = now + offsetSec;

              // Duplicate trigger guard check
              const last = this.lastDrumTriggers[inst.id];
              const timeDelta = last ? Math.abs(targetTime - last.time) : 999;
              if (last && last.stepIdx === stepIdx && timeDelta < 0.08) {
                if (process.env.NODE_ENV === 'development') {
                  console.log(`[Combined Preview] duplicate skipped step=${stepIdx} type=${inst.id}`);
                }
                return;
              }

              this.lastDrumTriggers[inst.id] = { stepIdx, time: targetTime };
              drumTriggeredCount++;

              let startTime = targetTime;
              if (startTime < now + 0.005) {
                startTime = now + 0.005;
              }
              this.drumEngine!.playInstrument(inst.id, startTime, s.velocity);
            }
          });

          if (process.env.NODE_ENV === 'development' && drumTriggeredCount > 0) {
            const bassStep = this.bassSteps[stepIdx];
            const bassActive = !!(bassStep && bassStep.active);
            console.log(`[Combined Preview] step=${stepIdx} drumEvents=${drumTriggeredCount} bassActive=${bassActive}`);
          }
        }
      }

      // 2. Play bass sound (both modes)
      const bassStep = this.bassSteps[stepIdx];
      if (bassStep && bassStep.active) {
        bassSynthEngine.playBassNote(
          bassStep.midiNote,
          bassStep.velocity,
          bassStep.lengthSteps,
          bassStep.offset,
          stepIdx
        );
      }

      // Trigger visual UI update callback
      if (this.onStepCallback) {
        this.onStepCallback(stepIdx);
      }
    };

    this.timerId = setInterval(() => {
      if (!this.isPlaying || localToken !== this.playbackToken) {
        if (this.timerId) {
          clearInterval(this.timerId);
          this.timerId = null;
        }
        return;
      }
      this.currentStep = (this.currentStep + 1) % this.patternLength;
      runStep(this.currentStep);
    }, intervalMs);
  }
}

export const combinedPreviewEngine = new CombinedPreviewEngine();
