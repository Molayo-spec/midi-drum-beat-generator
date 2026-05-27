import { BassStep, BassScale, createEmptyBassSteps } from './bassTypes';
import { getMidiNotesForScale, midiToNoteName } from './bassTheory';
import { DrumSnapshot } from './bassStorage';

export type BassStrategy =
  | 'generate-drums'
  | 'root-follow'
  | 'indie-pulse'
  | 'pop-bounce'
  | 'edm-offbeat'
  | 'trap-sub'
  | 'ballad-root-hold'
  | 'funk-pocket'
  | 'reggaeton-dembow';

export function generateBassline(
  drumSnapshot: DrumSnapshot | null,
  key: string,
  scale: BassScale,
  strategy: BassStrategy
): BassStep[] {
  const patternLength = drumSnapshot?.patternLength || 16;
  const steps = createEmptyBassSteps(patternLength);

  // 1. Get scale MIDI notes
  const notesInScale = getMidiNotesForScale(key, scale);
  if (notesInScale.length === 0) {
    return steps; // return empty steps on error
  }

  // 2. Identify core degrees
  const rootNote = notesInScale[0].note;
  const fifthNote = notesInScale.find(n => (n.note - rootNote) % 12 === 7)?.note || rootNote + 7;
  const octaveNote = notesInScale.find(n => (n.note - rootNote) % 12 === 0 && n.note !== rootNote)?.note || rootNote + 12;
  const thirdNote = notesInScale.find(n => (n.note - rootNote) % 12 === 3 || (n.note - rootNote) % 12 === 4)?.note || rootNote;

  const getSafeNote = (candidate: number): number => {
    if (candidate >= 36 && candidate <= 60) return candidate;
    return rootNote;
  };

  // Helper to resolve Note metadata
  const setStepNote = (stepIdx: number, midiNote: number, velocity: number = 95, length: number = 1, offset: number = 0) => {
    if (stepIdx >= 0 && stepIdx < patternLength) {
      steps[stepIdx] = {
        active: true,
        midiNote,
        noteName: midiToNoteName(midiNote).replace(/\d/, ''), // Strip octave number for noteName display if desired, or keep C2
        octave: Math.floor(midiNote / 12) - 1,
        velocity: Math.max(1, Math.min(127, Math.round(velocity))),
        lengthSteps: Math.max(1, Math.min(16, length)),
        offset: Math.max(-12, Math.min(12, offset))
      };
    }
  };

  // 3. Extract kick steps or fallback
  const kickSteps = drumSnapshot?.grid?.['kick'] || [];
  const activeKickIndices: number[] = [];
  for (let i = 0; i < patternLength; i++) {
    if (kickSteps[i]?.active) {
      activeKickIndices.push(i);
    }
  }

  // Fallback: If no kick exists, default kicks to step 1 and 9 (indices 0 and 8 in every 16 steps block)
  if (activeKickIndices.length === 0) {
    for (let i = 0; i < patternLength; i += 16) {
      activeKickIndices.push(i);     // step 1
      activeKickIndices.push(i + 8); // step 9
    }
  }

  // Strategy Execution
  if (strategy === 'root-follow') {
    activeKickIndices.forEach(idx => {
      setStepNote(idx, getSafeNote(rootNote), 95, 1, 0);
    });
  } 
  else if (strategy === 'generate-drums') {
    activeKickIndices.forEach(idx => {
      const localIdx = idx % 16;
      const kickVel = kickSteps[idx]?.velocity || 100;
      let pitch = rootNote;

      if (kickVel >= 110) {
        pitch = rootNote;
      } else if (localIdx % 4 !== 0) {
        pitch = octaveNote;
      } else {
        pitch = fifthNote;
      }

      const offsetVal = kickSteps[idx]?.offset || 0;
      setStepNote(idx, getSafeNote(pitch), kickVel, 1, offsetVal);
    });
  } 
  else if (strategy === 'indie-pulse') {
    // 8th note pulse syncopated feel (1, 3, 5, 7, 9, 11, 13, 14, 15)
    const localIndieSteps = [0, 2, 4, 6, 8, 10, 12, 13, 14];
    for (let idx = 0; idx < patternLength; idx++) {
      const localIdx = idx % 16;
      if (localIndieSteps.includes(localIdx)) {
        let pitch = rootNote;
        let vel = 90;

        if (localIdx === 0 || localIdx === 8) {
          pitch = rootNote;
          vel = 100;
        } else if (localIdx === 6 || localIdx === 13) {
          pitch = fifthNote;
          vel = 95;
        } else if (localIdx === 10 || localIdx === 14) {
          pitch = octaveNote;
          vel = 90;
        } else {
          pitch = thirdNote;
          vel = 85;
        }

        setStepNote(idx, getSafeNote(pitch), vel, 1, 0);
      }
    }
  } 
  else if (strategy === 'pop-bounce') {
    // Bouncy pop steps: 1, 5, 9, 11, 14 (indices 0, 4, 8, 10, 13)
    const localPopSteps = [0, 4, 8, 10, 13];
    for (let idx = 0; idx < patternLength; idx++) {
      const localIdx = idx % 16;
      if (localPopSteps.includes(localIdx)) {
        let pitch = rootNote;
        if (localIdx === 8 || localIdx === 13) {
          pitch = fifthNote;
        }
        setStepNote(idx, getSafeNote(pitch), 95, 1, 0);
      }
    }
  } 
  else if (strategy === 'edm-offbeat') {
    // Plays strictly on offbeats (3, 7, 11, 15 -> indices 2, 6, 10, 14)
    for (let idx = 0; idx < patternLength; idx++) {
      const localIdx = idx % 16;
      if (localIdx === 2 || localIdx === 6 || localIdx === 10 || localIdx === 14) {
        const pitch = (localIdx === 6 || localIdx === 14) ? octaveNote : rootNote;
        setStepNote(idx, getSafeNote(pitch), 100, 1, 0);
      }
    }
  } 
  else if (strategy === 'trap-sub') {
    // Long notes aligning with sparse kick triggers.
    // Kick trigger indices
    activeKickIndices.forEach((idx, listIdx) => {
      // Safe note length to prevent overlap with the next trigger
      const nextIdx = activeKickIndices[listIdx + 1] ?? patternLength;
      const maxAvailableLength = nextIdx - idx;
      const desiredLength = Math.min(4, maxAvailableLength); // Holds for 4 steps default

      setStepNote(idx, getSafeNote(rootNote), 105, desiredLength, 0);
    });
  }
  else if (strategy === 'ballad-root-hold') {
    // Sparse, sustained root notes for ballad-style basslines
    for (let idx = 0; idx < patternLength; idx += 16) {
      setStepNote(idx, getSafeNote(rootNote), 85, 6, 0);       // Step 1: Root, length 6
      setStepNote(idx + 8, getSafeNote(fifthNote), 75, 4, 0);   // Step 9: Fifth, length 4
      setStepNote(idx + 12, getSafeNote(octaveNote), 70, 2, 0); // Step 13: Soft octave, length 2
    }
  }
  else if (strategy === 'funk-pocket') {
    // Short syncopated notes for a funk pocket groove
    for (let idx = 0; idx < patternLength; idx += 16) {
      setStepNote(idx, getSafeNote(rootNote), 105, 1, 0);       // Step 1
      setStepNote(idx + 3, getSafeNote(octaveNote), 90, 1, 0);   // Step 4
      setStepNote(idx + 6, getSafeNote(thirdNote), 95, 1, 0);    // Step 7
      setStepNote(idx + 9, getSafeNote(rootNote), 85, 1, 0);     // Step 10
      setStepNote(idx + 11, getSafeNote(fifthNote), 100, 2, 0);  // Step 12
      setStepNote(idx + 14, getSafeNote(octaveNote), 80, 1, 0);  // Step 15
    }
  }
  else if (strategy === 'reggaeton-dembow') {
    // Bouncy bass movement aligned to a dembow groove
    for (let idx = 0; idx < patternLength; idx += 16) {
      setStepNote(idx, getSafeNote(rootNote), 100, 2, 0);       // Step 1: Root, length 2
      setStepNote(idx + 3, getSafeNote(fifthNote), 90, 1, 0);    // Step 4: Fifth, length 1
      setStepNote(idx + 6, getSafeNote(rootNote), 80, 1, 0);     // Step 7: Root, length 1 (soft)
      setStepNote(idx + 8, getSafeNote(rootNote), 95, 2, 0);     // Step 9: Root, length 2
      setStepNote(idx + 11, getSafeNote(octaveNote), 90, 1, 0);  // Step 12: Octave, length 1
      setStepNote(idx + 14, getSafeNote(rootNote), 80, 1, 0);    // Step 15: Root, length 1 (soft pickup)
    }
  }

  // 4. Overlap Guard (Post-processing)
  // Ensure that no active note's length extends past the start of the next active note
  let lastActiveIdx = -1;
  for (let i = 0; i < patternLength; i++) {
    if (steps[i].active) {
      if (lastActiveIdx !== -1) {
        const prevStep = steps[lastActiveIdx];
        const gapSteps = i - lastActiveIdx;
        if (prevStep.lengthSteps > gapSteps) {
          prevStep.lengthSteps = Math.max(1, gapSteps);
        }
      }
      lastActiveIdx = i;
    }
  }

  return steps;
}
