import { DrumGrid, InstrumentId, createEmptyGrid, Step } from '@/types';

// Simple Seed-based Pseudo-Random Number Generator (LCG)
export class SeededRandom {
  private seed: number;

  constructor(seed: number) {
    // Ensure seed is a positive integer
    this.seed = Math.abs(Math.floor(seed)) || 1;
  }

  // Returns a float between 0 (inclusive) and 1 (exclusive)
  next(): number {
    this.seed = (this.seed * 1103515245 + 12345) & 0x7fffffff;
    return this.seed / 0x80000000;
  }

  // Returns an integer between min and max (inclusive)
  nextInt(min: number, max: number): number {
    return Math.floor(this.next() * (max - min + 1)) + min;
  }

  // Helper to shuffle an array deterministically
  shuffle<T>(array: T[]): T[] {
    const copy = [...array];
    for (let i = copy.length - 1; i > 0; i--) {
      const j = this.nextInt(0, i);
      const temp = copy[i];
      copy[i] = copy[j];
      copy[j] = temp;
    }
    return copy;
  }
}

// Deep clone a drum grid to avoid mutation side effects
export const cloneGrid = (grid: DrumGrid): DrumGrid => {
  const newGrid = {} as DrumGrid;
  (Object.keys(grid) as InstrumentId[]).forEach(inst => {
    newGrid[inst] = grid[inst].map(step => ({ ...step }));
  });
  return newGrid;
};

// Resize grid to target length (repeating if expanded, truncating if shrunk)
export const resizeGrid = (grid: DrumGrid, targetLength: number): DrumGrid => {
  const newGrid = {} as DrumGrid;
  const currentLength = grid['kick']?.length || 16;
  
  (Object.keys(grid) as InstrumentId[]).forEach(inst => {
    if (targetLength > currentLength) {
      // Expand: repeat current pattern
      const steps: Step[] = [];
      const repeatCount = Math.ceil(targetLength / currentLength);
      for (let i = 0; i < repeatCount; i++) {
        steps.push(...grid[inst].map(step => ({ ...step })));
      }
      newGrid[inst] = steps.slice(0, targetLength);
    } else {
      // Shrink: truncate
      newGrid[inst] = grid[inst].slice(0, targetLength).map(step => ({ ...step }));
    }
  });
  return newGrid;
};

// 1. Humanize: Adds slight random offsets to velocity and timing
export const humanize = (grid: DrumGrid, seed: number): DrumGrid => {
  const output = cloneGrid(grid);
  const rnd = new SeededRandom(seed);

  (Object.keys(output) as InstrumentId[]).forEach(inst => {
    output[inst].forEach(step => {
      if (step.active) {
        // Shift velocity by ±12 (bound between 40 and 127)
        const velChange = rnd.nextInt(-12, 12);
        step.velocity = Math.max(40, Math.min(127, step.velocity + velChange));

        // Shift offset by ±8 ms
        step.offset = rnd.nextInt(-8, 8);
      }
    });
  });

  return output;
};

// 2. Add Fills: Inserts standard fills at the end of the pattern length
export const addFills = (grid: DrumGrid, seed: number): DrumGrid => {
  const output = cloneGrid(grid);
  const rnd = new SeededRandom(seed);

  const totalSteps = output.snare.length;

  // Decide if we do a Snare fill, Closed Hat roll, or both
  const fillType = rnd.nextInt(0, 2);

  if (fillType === 0 || fillType === 2) {
    // Snare fill at the last 4 steps
    const snareSteps = [totalSteps - 4, totalSteps - 3, totalSteps - 2, totalSteps - 1];
    snareSteps.forEach((stepIdx, i) => {
      if (stepIdx >= 0 && stepIdx < totalSteps) {
        output.snare[stepIdx].active = true;
        // Crescendo velocity: 70 -> 85 -> 100 -> 115
        output.snare[stepIdx].velocity = 70 + i * 15;
        output.snare[stepIdx].offset = rnd.nextInt(-4, 4); // tight timing
      }
    });
  }

  if (fillType === 1 || fillType === 2) {
    // Hat fill (rapid roll on the last 2 steps)
    const stepA = totalSteps - 2;
    const stepB = totalSteps - 1;

    if (stepA >= 0 && stepA < totalSteps) {
      output.closedHat[stepA].active = true;
      output.closedHat[stepA].velocity = 95;
      output.closedHat[stepA].offset = -15; // slightly rushed
    }

    if (stepB >= 0 && stepB < totalSteps) {
      output.closedHat[stepB].active = true;
      output.closedHat[stepB].velocity = 110;
      output.closedHat[stepB].offset = 0;
    }
  }

  return output;
};

// 3. Simplify: Removes less critical/syncopated notes
export const simplify = (grid: DrumGrid, seed: number): DrumGrid => {
  const output = cloneGrid(grid);
  const rnd = new SeededRandom(seed);

  // Define core strong beats that we NEVER remove to keep the basic structure:
  // - Kick at 0 or 8
  // - Snare/Clap at 4 or 12
  const isCoreStep = (inst: InstrumentId, idx: number): boolean => {
    if (inst === 'kick' && (idx % 8 === 0)) return true;
    if ((inst === 'snare' || inst === 'clap') && (idx % 8 === 4)) return true;
    return false;
  };

  (Object.keys(output) as InstrumentId[]).forEach(inst => {
    output[inst].forEach((step, idx) => {
      if (step.active && !isCoreStep(inst, idx)) {
        // 55% chance to remove secondary notes
        if (rnd.next() < 0.55) {
          step.active = false;
        }
      }
    });
  });

  return output;
};

// 4. Randomize: Randomly toggles a few steps (adds or removes notes)
export const randomize = (grid: DrumGrid, seed: number): DrumGrid => {
  const output = cloneGrid(grid);
  const rnd = new SeededRandom(seed);

  // Select a random number of modifications (between 3 and 7)
  const numModifications = rnd.nextInt(3, 7);
  const instruments: InstrumentId[] = ['kick', 'snare', 'closedHat', 'openHat', 'clap'];

  for (let i = 0; i < numModifications; i++) {
    const inst = instruments[rnd.nextInt(0, instruments.length - 1)];
    const totalSteps = output[inst].length;
    const stepIdx = rnd.nextInt(0, totalSteps - 1);

    const step = output[inst][stepIdx];
    if (step.active) {
      // 70% chance to remove, 30% to leave as is (reduces clutter)
      if (rnd.next() < 0.7) {
        step.active = false;
      }
    } else {
      // Add a note
      step.active = true;
      step.velocity = rnd.nextInt(80, 110);
      step.offset = rnd.nextInt(-10, 10);
    }
  }

  return output;
};

// 5. Swing: Delays even steps relative to BPM to create a triplet/shuffle feel
export const swing = (grid: DrumGrid, swingAmount: number, bpm: number): DrumGrid => {
  const output = cloneGrid(grid);
  
  // Calculate 16th note step duration in milliseconds
  // 1 beat = 60000 / BPM ms
  // 16th note = 1 beat / 4 = 15000 / BPM ms
  const stepDurationMs = 15000.0 / bpm;
  
  // Swing delays the even steps (0-indexed: 1, 3, 5, 7, 9, 11, 13, 15)
  // Max delay is 50% of the step duration (delays it halfway to the next step)
  const delayMs = (swingAmount / 100.0) * stepDurationMs * 0.5;

  (Object.keys(output) as InstrumentId[]).forEach(inst => {
    output[inst].forEach((step, idx) => {
      // Even steps are odd indices (1, 3, 5, etc.)
      if (idx % 2 === 1) {
        if (step.active) {
          step.offset = delayMs;
        }
      } else {
        // Reset offset of odd steps to 0 (swing is relative)
        if (step.active && step.offset > 0) {
          step.offset = 0;
        }
      }
    });
  });

  return output;
};

// 6. Density: Adds or removes notes relative to the density factor (-5 to +5)
export const density = (grid: DrumGrid, densityFactor: number, seed: number): DrumGrid => {
  if (densityFactor === 0) return grid;
  
  const output = cloneGrid(grid);
  const rnd = new SeededRandom(seed);
  const instruments: InstrumentId[] = ['kick', 'snare', 'closedHat', 'openHat', 'clap'];

  if (densityFactor < 0) {
    // Decrease density: remove notes
    // Gather all currently active steps
    const activeSteps: { inst: InstrumentId; idx: number }[] = [];
    instruments.forEach(inst => {
      output[inst].forEach((step, idx) => {
        if (step.active) {
          activeSteps.push({ inst, idx });
        }
      });
    });

    if (activeSteps.length === 0) return output;

    // Calculate how many notes to remove (up to 60% of active notes at max -5 factor)
    const removeRatio = Math.abs(densityFactor) / 8.0; // max factor 5 / 8 = ~62%
    const numToRemove = Math.min(
      activeSteps.length - 1, // Always leave at least 1 note
      Math.floor(activeSteps.length * removeRatio)
    );

    // Shuffle active steps deterministically and deactivate the chosen ones
    const shuffledActive = rnd.shuffle(activeSteps);
    for (let i = 0; i < numToRemove; i++) {
      const { inst, idx } = shuffledActive[i];
      output[inst][idx].active = false;
    }
  } else {
    // Increase density: add notes
    // Gather all currently inactive steps
    const inactiveSteps: { inst: InstrumentId; idx: number }[] = [];
    instruments.forEach(inst => {
      output[inst].forEach((step, idx) => {
        if (!step.active) {
          inactiveSteps.push({ inst, idx });
        }
      });
    });

    if (inactiveSteps.length === 0) return output;

    // Calculate how many notes to add (up to 8 notes maximum)
    const addCount = Math.min(
      8,
      Math.floor((densityFactor / 5.0) * 6) + 1 // at factor 5, add up to 7 notes
    );

    // Shuffle inactive steps and activate the chosen ones
    const shuffledInactive = rnd.shuffle(inactiveSteps);
    for (let i = 0; i < Math.min(addCount, shuffledInactive.length); i++) {
      const { inst, idx } = shuffledInactive[i];
      const step = output[inst][idx];
      step.active = true;
      step.velocity = rnd.nextInt(85, 105);
      step.offset = rnd.nextInt(-5, 5);
    }
  }

  return output;
};
