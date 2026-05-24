import { DrumGrid, InstrumentId, Step } from '@/types';
import { clampVelocity } from './velocity';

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

        // Shift offset by ±4 MIDI ticks (bound within safety range)
        step.offset = Math.max(-12, Math.min(12, rnd.nextInt(-4, 4)));
      }
    });
  });

  return output;
};

// 2. Apply Fill: Inserts genre-specific fills at the end of the pattern length (overwriting the last 4 steps)
export const applyFill = (
  grid: DrumGrid,
  patternLength: number,
  seed: number,
  selectedPresetId?: string
): DrumGrid => {
  const output = cloneGrid(grid);

  // Target last 4 steps
  const targetEnd = patternLength;
  const targetStart = patternLength - 4;

  const plannedFills: Record<InstrumentId, Map<number, number>> = {
    kick: new Map(),
    snare: new Map(),
    closedHat: new Map(),
    openHat: new Map(),
    clap: new Map()
  };

  const setFillNote = (inst: InstrumentId, globalStepIdx: number, velocity: number) => {
    if (globalStepIdx >= targetStart && globalStepIdx < targetEnd) {
      plannedFills[inst].set(globalStepIdx, clampVelocity(velocity));
    }
  };

  const getGlobalStep = (localFillStep: number): number => {
    return targetStart + (localFillStep - 1);
  };

  const genre = selectedPresetId || '';

  if (genre === 'rock') {
    // Snare crescendo + final crash openHat / kick hit
    // Step 1: Snare crescendo start + Kick punch
    setFillNote('snare', getGlobalStep(1), 70);
    setFillNote('kick', getGlobalStep(1), 110);

    // Step 2: Snare crescendo
    setFillNote('snare', getGlobalStep(2), 85);

    // Step 3: Snare crescendo + Kick punch
    setFillNote('snare', getGlobalStep(3), 105);
    setFillNote('kick', getGlobalStep(3), 110);

    // Step 4: Snare accent + final crash hat
    setFillNote('snare', getGlobalStep(4), 125);
    setFillNote('openHat', getGlobalStep(4), 120);
  }
  else if (genre === 'hiphop') {
    // Laid back ghost snare roll + kick syncopations
    // Step 1: Hat + Snare hit
    setFillNote('closedHat', getGlobalStep(1), 80);
    setFillNote('snare', getGlobalStep(1), 105);

    // Step 2: Hat + ghost snare + syncopated kick
    setFillNote('closedHat', getGlobalStep(2), 70);
    setFillNote('snare', getGlobalStep(2), 40); // ghost
    setFillNote('kick', getGlobalStep(2), 95);

    // Step 3: Hat + Snare backbeat
    setFillNote('closedHat', getGlobalStep(3), 85);
    setFillNote('snare', getGlobalStep(3), 118);

    // Step 4: Kick punch + openHat
    setFillNote('kick', getGlobalStep(4), 110);
    setFillNote('openHat', getGlobalStep(4), 95);
  }
  else if (genre === 'trap') {
    // Step 1: closedHat crescendo start
    setFillNote('closedHat', getGlobalStep(1), 60);

    // Step 2: closedHat crescendo + snare accent
    setFillNote('closedHat', getGlobalStep(2), 80);
    setFillNote('snare', getGlobalStep(2), 110);

    // Step 3: closedHat crescendo + clap accent
    setFillNote('closedHat', getGlobalStep(3), 95);
    setFillNote('clap', getGlobalStep(3), 115);

    // Step 4: closedHat crescendo peak + openHat
    setFillNote('closedHat', getGlobalStep(4), 115);
    setFillNote('openHat', getGlobalStep(4), 90);
  }
  else if (genre === 'funk') {
    // Step 1: Hat + Snare ghost + Kick punch
    setFillNote('closedHat', getGlobalStep(1), 90);
    setFillNote('snare', getGlobalStep(1), 35); // ghost
    setFillNote('kick', getGlobalStep(1), 115);

    // Step 2: Hat + Snare accent
    setFillNote('closedHat', getGlobalStep(2), 75);
    setFillNote('snare', getGlobalStep(2), 95);

    // Step 3: Hat + Snare backbeat + Kick pocket
    setFillNote('closedHat', getGlobalStep(3), 90);
    setFillNote('snare', getGlobalStep(3), 110);
    setFillNote('kick', getGlobalStep(3), 95);

    // Step 4: Hat + Snare ghost + Open Hat accent
    setFillNote('closedHat', getGlobalStep(4), 70);
    setFillNote('snare', getGlobalStep(4), 38); // ghost
    setFillNote('openHat', getGlobalStep(4), 85);
  }
  else if (genre === 'edm') {
    // Snare/Clap build-up crescendo + massive 4th step impact
    // Step 1: Snare crescendo start + Kick impact
    setFillNote('snare', getGlobalStep(1), 80);
    setFillNote('kick', getGlobalStep(1), 120);

    // Step 2: Snare crescendo + Kick impact
    setFillNote('snare', getGlobalStep(2), 95);
    setFillNote('kick', getGlobalStep(2), 120);

    // Step 3: Snare crescendo + Clap crescendo + Kick impact
    setFillNote('snare', getGlobalStep(3), 110);
    setFillNote('clap', getGlobalStep(3), 110);
    setFillNote('kick', getGlobalStep(3), 120);

    // Step 4: Snare max + Clap max + Kick final + Open Hat accent
    setFillNote('snare', getGlobalStep(4), 125);
    setFillNote('clap', getGlobalStep(4), 125);
    setFillNote('kick', getGlobalStep(4), 125);
    setFillNote('openHat', getGlobalStep(4), 110);
  }
  else if (genre === 'ballad') {
    // Very gentle snare fill with low velocity
    // Step 1: soft Closed Hat + Kick pocket
    setFillNote('closedHat', getGlobalStep(1), 50);
    setFillNote('kick', getGlobalStep(1), 90);

    // Step 2: Snare ghost note
    setFillNote('snare', getGlobalStep(2), 30); // ghost

    // Step 3: Snare soft hit
    setFillNote('snare', getGlobalStep(3), 50);

    // Step 4: Snare soft accent + Closed Hat
    setFillNote('snare', getGlobalStep(4), 70);
    setFillNote('closedHat', getGlobalStep(4), 50);
  }
  else if (genre === 'reggaeton') {
    // Dembow syncopation accents maintaining kick power
    // Step 1: Kick + Snare + Clap accent
    setFillNote('kick', getGlobalStep(1), 120);
    setFillNote('snare', getGlobalStep(1), 115);
    setFillNote('clap', getGlobalStep(1), 100);

    // Step 2: Closed Hat timing pocket
    setFillNote('closedHat', getGlobalStep(2), 75);

    // Step 3: Snare + Clap syncopated hit
    setFillNote('snare', getGlobalStep(3), 110);
    setFillNote('clap', getGlobalStep(3), 95);

    // Step 4: Kick + Snare + Closed Hat
    setFillNote('kick', getGlobalStep(4), 115);
    setFillNote('snare', getGlobalStep(4), 90);
    setFillNote('closedHat', getGlobalStep(4), 80);
  }
  else if (genre === 'indiepop') {
    // Indie Pop Fill: soft snare pickup, kick support, very soft open hat
    // Step 1: kick punch
    setFillNote('kick', getGlobalStep(1), 95);
    // Step 2: soft snare
    setFillNote('snare', getGlobalStep(2), 45);
    // Step 3: soft snare
    setFillNote('snare', getGlobalStep(3), 60);
    // Step 4: snare pickup + soft openHat
    setFillNote('snare', getGlobalStep(4), 90);
    setFillNote('openHat', getGlobalStep(4), 55);
  }
  else {
    setFillNote('snare', getGlobalStep(1), 70);
    setFillNote('snare', getGlobalStep(2), 85);
    setFillNote('snare', getGlobalStep(3), 100);
    setFillNote('snare', getGlobalStep(4), 115);
  }

  // Enforce Max Event Limits per genre in the final 4 steps
  const maxEventsMap: Record<string, number> = {
    ballad: 6,
    rock: 8,
    hiphop: 10,
    funk: 10,
    trap: 10,
    edm: 12,
    reggaeton: 10,
    indiepop: 6
  };
  const maxEvents = maxEventsMap[genre] || 10;

  // Gather all planned notes
  interface PlannedNote {
    inst: InstrumentId;
    stepIdx: number;
    velocity: number;
  }
  const allPlanned: PlannedNote[] = [];
  const instruments: InstrumentId[] = ['kick', 'snare', 'closedHat', 'openHat', 'clap'];

  instruments.forEach(inst => {
    plannedFills[inst].forEach((velocity, stepIdx) => {
      allPlanned.push({ inst, stepIdx, velocity });
    });
  });

  // If we exceed the limit, sort and trim
  if (allPlanned.length > maxEvents) {
    const getInstPriority = (inst: InstrumentId): number => {
      if (inst === 'kick') return 0;
      if (inst === 'snare') return 1;
      if (inst === 'clap') return 2;
      if (inst === 'closedHat') return 3;
      if (inst === 'openHat') return 4;
      return 5;
    };

    allPlanned.sort((a, b) => {
      const priA = getInstPriority(a.inst);
      const priB = getInstPriority(b.inst);
      if (priA !== priB) return priA - priB;
      return b.velocity - a.velocity;
    });

    // Clear plannedFills
    instruments.forEach(inst => plannedFills[inst].clear());

    // Write back only the allowed ones
    allPlanned.slice(0, maxEvents).forEach(note => {
      plannedFills[note.inst].set(note.stepIdx, note.velocity);
    });
  }

  // Apply the collected fills to the output grid, keeping the original offsets if applicable
  instruments.forEach(inst => {
    for (let i = targetStart; i < targetEnd; i++) {
      const originalStep = grid[inst][i];
      const targetVelocity = plannedFills[inst].get(i);

      if (targetVelocity !== undefined) {
        if (originalStep && originalStep.active) {
          // Keep the original offset, update velocity
          output[inst][i] = {
            ...originalStep,
            velocity: targetVelocity
          };
        } else {
          // Create new note with offset 0
          output[inst][i] = {
            active: true,
            velocity: targetVelocity,
            offset: 0
          };
        }
      } else {
        // Deactivate step (follow standard empty step schema)
        output[inst][i] = {
          active: false,
          velocity: 100,
          offset: 0
        };
      }
    }
  });

  return output;
};

// Helper to ensure at least one visible active state change in Bar 2 (steps 16-31)
export const ensureVisibleBar2Mutation = (
  originalGrid: DrumGrid,
  resultGrid: DrumGrid,
  rnd: SeededRandom
): DrumGrid => {
  const output = cloneGrid(resultGrid);
  const instruments = Object.keys(output) as InstrumentId[];
  const bar2Start = 16;
  const bar2End = 32;

  const getVisibleChangeCount = (g: DrumGrid): number => {
    let count = 0;
    instruments.forEach(inst => {
      for (let i = bar2Start; i < bar2End; i++) {
        const originalStep = originalGrid[inst]?.[i];
        const resultStep = g[inst]?.[i];
        if (originalStep && resultStep) {
          if (originalStep.active !== resultStep.active) {
            count++;
          }
        }
      }
    });
    return count;
  };

  let count = getVisibleChangeCount(output);

  if (count === 0) {
    // 1. Find inactive closedHats in Bar 2
    const inactiveClosedHats: number[] = [];
    for (let i = bar2Start; i < bar2End; i++) {
      if (output['closedHat']?.[i] && !output['closedHat'][i].active) {
        inactiveClosedHats.push(i);
      }
    }

    if (inactiveClosedHats.length > 0) {
      const idx = inactiveClosedHats[rnd.nextInt(0, inactiveClosedHats.length - 1)];
      output['closedHat'][idx] = {
        active: true,
        velocity: 70,
        offset: 0
      };
    } else {
      // 2. Find inactive openHats
      const inactiveOpenHats: number[] = [];
      for (let i = bar2Start; i < bar2End; i++) {
        if (output['openHat']?.[i] && !output['openHat'][i].active) {
          inactiveOpenHats.push(i);
        }
      }

      if (inactiveOpenHats.length > 0) {
        const idx = inactiveOpenHats[rnd.nextInt(0, inactiveOpenHats.length - 1)];
        output['openHat'][idx] = {
          active: true,
          velocity: 75,
          offset: 0
        };
      } else {
        // 3. Find inactive claps
        const inactiveClaps: number[] = [];
        for (let i = bar2Start; i < bar2End; i++) {
          if (output['clap']?.[i] && !output['clap'][i].active) {
            inactiveClaps.push(i);
          }
        }

        if (inactiveClaps.length > 0) {
          const idx = inactiveClaps[rnd.nextInt(0, inactiveClaps.length - 1)];
          output['clap'][idx] = {
            active: true,
            velocity: 80,
            offset: 0
          };
        } else {
          // 4. Deactivate closedHat at index 31
          if (output['closedHat']?.[31]) {
            output['closedHat'][31] = {
              active: false,
              velocity: 100,
              offset: 0
            };
          }
        }
      }
    }

    // Re-verify count after fallback
    count = getVisibleChangeCount(output);
    if (count === 0) {
      console.error("ERROR: Fallback applied, but BAR 2 VISIBLE CHANGE COUNT is still 0!");
    }
  }

  console.log("BAR 2 VISIBLE CHANGE COUNT:", count);

  return output;
};

// 7. Apply Bar Variation: Creates deterministic variations bar by bar
export const applyBarVariation = (
  grid: DrumGrid,
  patternLength: number,
  seed: number,
  selectedPresetId?: string
): DrumGrid => {
  let output = cloneGrid(grid);
  if (patternLength === 16) {
    return output; // No variation for 1-bar patterns
  }

  const rnd = new SeededRandom(seed);
  const instruments = Object.keys(output) as InstrumentId[];
  const genre = selectedPresetId || '';

  const isCoreStep = (inst: InstrumentId, idx: number): boolean => {
    const localIdx = idx % 16;
    if (inst === 'kick' && (localIdx % 8 === 0)) return true;
    if ((inst === 'snare' || inst === 'clap') && (localIdx % 8 === 4)) return true;
    return false;
  };

  // Define variation rates based on genre guidelines
  let changeProbClosedHat = 0.2;
  let changeProbOpenHat = 0.15;
  let changeProbSecondary = 0.25;

  if (genre === 'ballad') {
    // Very low variation
    changeProbClosedHat = 0.05;
    changeProbOpenHat = 0.02;
    changeProbSecondary = 0.05;
  } else if (genre === 'hiphop') {
    // Low variation
    changeProbClosedHat = 0.12;
    changeProbOpenHat = 0.08;
    changeProbSecondary = 0.15;
  } else if (genre === 'rock' || genre === 'edm') {
    // Low to Medium variation, keep steady backbeat
    changeProbClosedHat = 0.18;
    changeProbOpenHat = 0.12;
    changeProbSecondary = 0.2;
  } else if (genre === 'trap') {
    // Medium variation, mostly closedHat rolls
    changeProbClosedHat = 0.35; // high variation for hat rolls
    changeProbOpenHat = 0.1;
    changeProbSecondary = 0.15;
  } else if (genre === 'funk') {
    // Medium to high variation, ghost/hat dynamics
    changeProbClosedHat = 0.3;
    changeProbOpenHat = 0.25;
    changeProbSecondary = 0.35;
  } else if (genre === 'reggaeton') {
    // Medium variation, preserve core dembow syncopation
    changeProbClosedHat = 0.2;
    changeProbOpenHat = 0.15;
    changeProbSecondary = 0.22;
  } else if (genre === 'indiepop') {
    // Low to Medium variation
    changeProbClosedHat = 0.15;
    changeProbOpenHat = 0.1;
    changeProbSecondary = 0.15;
  }

  const applyWeakVariation = (barIdx: number, limitSteps: number = 16) => {
    const startStep = barIdx * 16;
    const endStep = startStep + limitSteps;
    let changed = 0;

    instruments.forEach(inst => {
      for (let i = startStep; i < endStep; i++) {
        // Protect last 4 steps of Bar 4 for Apply Fill
        if (barIdx === 3 && i >= 60) continue;

        const step = output[inst][i];
        if (!step) continue;

        if (inst === 'closedHat' || inst === 'openHat') {
          const prob = inst === 'closedHat' ? changeProbClosedHat : changeProbOpenHat;
          if (step.active) {
            // Apply slight dynamics change
            if (rnd.next() < prob) {
              const originalVel = step.velocity;
              const velChange = rnd.nextInt(-10, 10);
              step.velocity = clampVelocity(originalVel + velChange);
              changed++;
            }
          } else {
            // Add a ghost note - only on natural steps!
            const isNaturalStep = (i % 2 === 0);
            if (inst === 'closedHat' && isNaturalStep && rnd.next() < prob * 0.5) {
              step.active = true;
              step.velocity = rnd.nextInt(50, 70); // weak hat range
              step.offset = 0;
              changed++;
            }
          }
        }
      }
    });

    // Fallback if no changes occurred
    if (changed === 0) {
      const chosenStepIdx = rnd.nextInt(startStep, endStep - 1);
      const step = output['closedHat'][chosenStepIdx];
      if (step) {
        if (!step.active) {
          output['closedHat'][chosenStepIdx] = {
            active: true,
            velocity: rnd.nextInt(60, 75),
            offset: 0
          };
        } else {
          step.velocity = clampVelocity(step.velocity + (rnd.next() < 0.5 ? 8 : -8));
        }
      }
    }
  };

  const applyMediumVariation = (barIdx: number) => {
    const startStep = barIdx * 16;
    const endStep = startStep + 16;

    instruments.forEach(inst => {
      for (let i = startStep; i < endStep; i++) {
        // Protect last 4 steps of Bar 4 for Apply Fill
        if (barIdx === 3 && i >= 60) continue;

        const step = output[inst][i];
        if (!step) continue;

        if (inst === 'closedHat' || inst === 'openHat') {
          const prob = inst === 'closedHat' ? changeProbClosedHat * 1.2 : changeProbOpenHat * 1.2;
          if (step.active) {
            if (rnd.next() < prob * 0.3) { // Reduced deactivation probability
              step.active = false;
              step.velocity = 100;
              step.offset = 0;
            } else if (rnd.next() < prob) {
              const velChange = rnd.nextInt(-12, 12);
              step.velocity = clampVelocity(step.velocity + velChange);
            }
          } else {
            // Only add hat on natural steps (even steps)
            if (rnd.next() < prob * 0.6 && (i % 2 === 0)) {
              step.active = true;
              step.velocity = rnd.nextInt(55, 80);
              step.offset = 0;
            }
          }
        } else {
          // Keep core backbeat solid
          if (!isCoreStep(inst, i)) {
            // Additional protection for genre-specific core steps
            if (genre === 'edm' && inst === 'kick') continue; // EDM 4-on-the-floor kick must not be mutated
            if (genre === 'reggaeton' && (inst === 'kick' || inst === 'snare' || inst === 'clap')) {
              const localIdx = i % 16;
              if (inst === 'kick' && [0, 3, 8, 11].includes(localIdx)) continue;
              if ((inst === 'snare' || inst === 'clap') && [4, 7, 12, 15].includes(localIdx)) continue;
            }
            if (genre === 'ballad' && (inst === 'kick' || inst === 'snare')) {
              if (step.active) continue; // Ballad has sparse structure, do not delete active kick/snare
            }

            if (step.active) {
              if (rnd.next() < changeProbSecondary) {
                // Delete notes very selectively
                if (rnd.next() < 0.25) {
                  step.active = false;
                  step.velocity = 100;
                  step.offset = 0;
                } else {
                  // Make it a ghost note
                  step.velocity = rnd.nextInt(25, 48); // ghost range (25-50)
                }
              }
            } else {
              // Add secondary syncopations (mostly kick or ghost snare) at natural locations!
              const localIdx = i % 16;
              if (inst === 'kick' && [2, 6, 10, 14].includes(localIdx)) {
                if (rnd.next() < changeProbSecondary * 0.4) {
                  step.active = true;
                  step.velocity = rnd.nextInt(85, 105);
                  step.offset = 0;
                }
              } else if (inst === 'snare' && [7, 11, 13, 15].includes(localIdx)) {
                if (rnd.next() < changeProbSecondary * 0.6) {
                  step.active = true;
                  step.velocity = rnd.nextInt(25, 48); // ghost snare!
                  step.offset = 0;
                }
              } else if (inst === 'clap' && genre !== 'funk' && genre !== 'ballad' && genre !== 'hiphop') {
                if (rnd.next() < changeProbSecondary * 0.2) {
                  step.active = true;
                  step.velocity = rnd.nextInt(80, 105);
                  step.offset = 0;
                }
              }
            }
          }
        }
      }
    });
  };

  // 1. Apply general variation
  if (patternLength === 32) {
    applyWeakVariation(1);
  } else if (patternLength === 64) {
    applyWeakVariation(1);
    applyMediumVariation(2);
    applyWeakVariation(3, 12);
  }

  // 2. Ensure Bar 2 has a visible change relative to the original grid
  output = ensureVisibleBar2Mutation(grid, output, rnd);

  // 3. Print development-only visible changes summary per bar
  if (process.env.NODE_ENV === 'development') {
    const barChanges = [0, 0, 0, 0];
    let totalChanged = 0;

    for (let bar = 0; bar < 4; bar++) {
      const start = bar * 16;
      const end = start + 16;
      let barChangeCount = 0;

      instruments.forEach(inst => {
        for (let i = start; i < end; i++) {
          const originalStep = grid[inst]?.[i];
          const mutatedStep = output[inst]?.[i];
          if (originalStep && mutatedStep) {
            const activeChanged = originalStep.active !== mutatedStep.active;
            const velocityChanged = originalStep.active && mutatedStep.active && (Math.abs(originalStep.velocity - mutatedStep.velocity) >= 5);
            const offsetChanged = originalStep.active && mutatedStep.active && (originalStep.offset !== mutatedStep.offset);

            if (activeChanged || velocityChanged || offsetChanged) {
              barChangeCount++;
            }
          }
        }
      });

      barChanges[bar] = barChangeCount;
      totalChanged += barChangeCount;
    }

    console.log('=== BAR VARIATION CHANGE SUMMARY ===');
    console.log(`BAR 1 VISIBLE CHANGE COUNT: ${barChanges[0]}`);
    console.log(`BAR 2 VISIBLE CHANGE COUNT: ${barChanges[1]}`);
    console.log(`BAR 3 VISIBLE CHANGE COUNT: ${barChanges[2]}`);
    console.log(`BAR 4 VISIBLE CHANGE COUNT: ${barChanges[3]}`);
    console.log(`TOTAL VARIATION CHANGES: ${totalChanged}`);

    if (totalChanged > 25) {
      console.warn(`[WARNING] High variation change count detected (${totalChanged}). Original groove may feel disjointed.`);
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
export const swing = (grid: DrumGrid, swingAmount: number, _bpm: number): DrumGrid => {
  const output = cloneGrid(grid);
  if (_bpm) { /* noop */ }

  // Swing delays the even steps (0-indexed: 1, 3, 5, 7, 9, 11, 13, 15)
  // Max delay is 50% of the step duration (delays it halfway to the next step)
  // 50% delay corresponds to 16 ticks (half of 32 ticks).
  const delayTicks = Math.round((swingAmount / 100.0) * 16);
  const clampedDelay = Math.max(0, Math.min(12, delayTicks)); // Clamped to safe range

  (Object.keys(output) as InstrumentId[]).forEach(inst => {
    output[inst].forEach((step, idx) => {
      // Even steps are odd indices (1, 3, 5, etc.)
      if (idx % 2 === 1) {
        if (step.active) {
          step.offset = clampedDelay;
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
