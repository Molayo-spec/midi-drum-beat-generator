import { DrumGrid, InstrumentId } from '@/types';
import { SeededRandom } from './variations';

/**
 * Clamps the timing offset value to integer within safety range of -12 to +12 ticks.
 */
export function clampOffset(value: unknown): number {
  if (typeof value !== 'number' || isNaN(value)) {
    return 0;
  }
  const rounded = Math.round(value);
  return Math.max(-12, Math.min(12, rounded));
}

/**
 * Resets all timing offsets to 0.
 * Active and velocity states are preserved.
 */
export function resetOffsets(grid: DrumGrid): DrumGrid {
  const newGrid = {} as DrumGrid;
  const instrumentIds = Object.keys(grid) as InstrumentId[];

  instrumentIds.forEach(instId => {
    newGrid[instId] = grid[instId].map(step => ({
      ...step,
      offset: 0
    }));
  });

  return newGrid;
}

/**
 * Delays the off-beat 16th note steps by swingTicks.
 * swingTicks range: 0 ~ 12.
 */
export function applySwing(grid: DrumGrid, patternLength: number, swingTicks: number): DrumGrid {
  const newGrid = {} as DrumGrid;
  const clampedSwing = Math.max(0, Math.min(12, Math.round(swingTicks)));
  const instrumentIds = Object.keys(grid) as InstrumentId[];

  instrumentIds.forEach(instId => {
    newGrid[instId] = grid[instId].map((step, index) => {
      if (index >= patternLength) {
        return { ...step, offset: 0 };
      }
      if (step.active) {
        const isOffBeat = index % 2 === 1;
        return {
          ...step,
          offset: isOffBeat ? clampedSwing : 0
        };
      } else {
        return { ...step, offset: 0 };
      }
    });
  });

  return newGrid;
}

/**
 * Adds deterministic random timing offsets to active steps.
 * amountTicks range: 0 ~ 8.
 */
export function applyHumanizeTiming(
  grid: DrumGrid,
  patternLength: number,
  amountTicks: number,
  seed: number
): DrumGrid {
  const newGrid = {} as DrumGrid;
  const clampedAmount = Math.max(0, Math.min(8, Math.round(amountTicks)));
  const rnd = new SeededRandom(seed);
  const instrumentIds: InstrumentId[] = ['kick', 'snare', 'closedHat', 'openHat', 'clap'];

  instrumentIds.forEach(instId => {
    newGrid[instId] = grid[instId].map((step, index) => {
      if (index >= patternLength) {
        return { ...step, offset: 0 };
      }
      if (step.active) {
        const offsetVal = rnd.nextInt(-clampedAmount, clampedAmount);
        return {
          ...step,
          offset: offsetVal
        };
      } else {
        return { ...step, offset: 0 };
      }
    });
  });

  return newGrid;
}

/**
 * Applies a laid-back groove where snare/clap/hats are slightly delayed (+2 ~ +5 ticks)
 * and kick is kept on grid (0 or -1).
 */
export function applyLaidBackGroove(grid: DrumGrid, patternLength: number): DrumGrid {
  const newGrid = {} as DrumGrid;
  const instrumentIds: InstrumentId[] = ['kick', 'snare', 'closedHat', 'openHat', 'clap'];

  instrumentIds.forEach(instId => {
    newGrid[instId] = grid[instId].map((step, index) => {
      if (index >= patternLength) {
        return { ...step, offset: 0 };
      }
      if (step.active) {
        let offsetVal = 0;
        if (instId === 'kick') {
          offsetVal = 0;
        } else if (instId === 'snare' || instId === 'clap') {
          offsetVal = 4;
        } else if (instId === 'closedHat' || instId === 'openHat') {
          offsetVal = 3;
        }
        return {
          ...step,
          offset: clampOffset(offsetVal)
        };
      } else {
        return { ...step, offset: 0 };
      }
    });
  });

  return newGrid;
}

/**
 * Applies a push groove where kick and hats are slightly pushed ahead (-2 ~ -4 ticks).
 */
export function applyPushGroove(grid: DrumGrid, patternLength: number): DrumGrid {
  const newGrid = {} as DrumGrid;
  const instrumentIds: InstrumentId[] = ['kick', 'snare', 'closedHat', 'openHat', 'clap'];

  instrumentIds.forEach(instId => {
    newGrid[instId] = grid[instId].map((step, index) => {
      if (index >= patternLength) {
        return { ...step, offset: 0 };
      }
      if (step.active) {
        let offsetVal = 0;
        if (instId === 'kick') {
          offsetVal = -3;
        } else if (instId === 'closedHat') {
          offsetVal = -2;
        }
        return {
          ...step,
          offset: clampOffset(offsetVal)
        };
      } else {
        return { ...step, offset: 0 };
      }
    });
  });

  return newGrid;
}

export type GroovePresetId =
  | 'kpop-tight'
  | 'kpop-bounce'
  | 'pop-tight'
  | 'pop-bounce'
  | 'jersey-bounce'
  | 'trap-loose'
  | 'funk-pocket'
  | 'reggaeton-push'
  | 'ballad-human';

/**
 * Applies a specific genre groove preset timing feel.
 */
export function applyGroovePreset(
  grid: DrumGrid,
  patternLength: number,
  presetId: GroovePresetId,
  seed: number
): DrumGrid {
  const newGrid = {} as DrumGrid;
  const rnd = new SeededRandom(seed);
  const instrumentIds: InstrumentId[] = ['kick', 'snare', 'closedHat', 'openHat', 'clap'];

  instrumentIds.forEach(instId => {
    newGrid[instId] = grid[instId].map((step, index) => {
      if (index >= patternLength) {
        return { ...step, offset: 0 };
      }
      if (step.active) {
        let offsetVal = 0;
        
        if (presetId === 'kpop-tight') {
          if (instId === 'kick') {
            offsetVal = 0;
          } else if (instId === 'snare' || instId === 'clap') {
            offsetVal = 1;
          } else if (instId === 'closedHat' || instId === 'openHat') {
            offsetVal = rnd.nextInt(-1, 2);
          }
        } 
        else if (presetId === 'kpop-bounce') {
          if (instId === 'kick') {
            offsetVal = 0;
          } else if (instId === 'snare' || instId === 'clap') {
            offsetVal = 2;
          } else if (instId === 'closedHat' || instId === 'openHat') {
            if (index % 2 === 1) {
              offsetVal = rnd.nextInt(3, 5);
            } else {
              offsetVal = 0;
            }
          }
        } 
        else if (presetId === 'pop-tight') {
          if (instId === 'kick') {
            offsetVal = rnd.next() < 0.5 ? 0 : -1;
          } else if (instId === 'snare') {
            offsetVal = 1;
          } else if (instId === 'clap') {
            offsetVal = 1;
          } else if (instId === 'closedHat') {
            offsetVal = rnd.nextInt(-1, 1);
          } else if (instId === 'openHat') {
            offsetVal = rnd.next() < 0.5 ? 1 : 2;
          }
        }
        else if (presetId === 'pop-bounce') {
          if (instId === 'kick') {
            offsetVal = rnd.next() < 0.5 ? 0 : -1;
          } else if (instId === 'snare') {
            offsetVal = 2;
          } else if (instId === 'clap') {
            offsetVal = rnd.next() < 0.5 ? 2 : 3;
          } else if (instId === 'closedHat') {
            const isStrongBeat = index % 4 === 0;
            if (isStrongBeat) {
              offsetVal = rnd.next() < 0.5 ? 0 : 1;
            } else {
              offsetVal = rnd.next() < 0.5 ? -1 : 2;
            }
          } else if (instId === 'openHat') {
            offsetVal = rnd.next() < 0.5 ? 2 : 3;
          }
        }
        else if (presetId === 'jersey-bounce') {
          if (instId === 'kick') {
            offsetVal = rnd.nextInt(0, 2);
          } else if (instId === 'closedHat' || instId === 'clap') {
            if (index % 2 === 1) {
              offsetVal = 8;
            } else {
              offsetVal = 0;
            }
          } else {
            if (index % 2 === 1) {
              offsetVal = 6;
            } else {
              offsetVal = 0;
            }
          }
        } 
        else if (presetId === 'trap-loose') {
          if (instId === 'kick') {
            offsetVal = 0;
          } else if (instId === 'snare' || instId === 'clap') {
            offsetVal = rnd.nextInt(1, 3);
          } else if (instId === 'closedHat') {
            offsetVal = rnd.nextInt(-4, 4);
          } else if (instId === 'openHat') {
            offsetVal = rnd.nextInt(-3, 3);
          }
        } 
        else if (presetId === 'funk-pocket') {
          if (instId === 'kick') {
            if (index % 8 === 0) {
              offsetVal = rnd.next() < 0.5 ? -2 : 0;
            } else {
              offsetVal = 0;
            }
          } else if (instId === 'snare' || instId === 'clap') {
            offsetVal = rnd.nextInt(4, 6);
          } else if (instId === 'closedHat' || instId === 'openHat') {
            offsetVal = rnd.nextInt(2, 5);
          }
        } 
        else if (presetId === 'reggaeton-push') {
          if (instId === 'kick') {
            if (index % 8 !== 0) {
              offsetVal = rnd.nextInt(-4, -2);
            } else {
              offsetVal = 0;
            }
          } else if (instId === 'snare' || instId === 'clap') {
            offsetVal = rnd.nextInt(0, 2);
          } else if (instId === 'closedHat' || instId === 'openHat') {
            offsetVal = rnd.nextInt(1, 3);
          }
        } 
        else if (presetId === 'ballad-human') {
          if (instId === 'kick' || instId === 'snare') {
            offsetVal = rnd.nextInt(-1, 1);
          } else if (instId === 'closedHat' || instId === 'openHat' || instId === 'clap') {
            offsetVal = rnd.nextInt(-2, 3);
          }
        }

        return {
          ...step,
          offset: clampOffset(offsetVal)
        };
      } else {
        return { ...step, offset: 0 };
      }
    });
  });

  return newGrid;
}
