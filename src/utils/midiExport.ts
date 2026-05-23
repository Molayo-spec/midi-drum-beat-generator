import MidiWriter from 'midi-writer-js';
import { DrumGrid, INSTRUMENTS } from '@/types';
import { parseMidiBytes } from './midiParser';
import { clampVelocity } from './velocity';
import { clampOffset } from './groove';

/**
 * Converts a raw MIDI velocity (1~127) to midi-writer-js scale (1~100 percentage).
 */
export const toMidiWriterVelocity = (rawVelocity: number): number => {
  const clamped = clampVelocity(rawVelocity); // 1~127
  return Math.max(1, Math.min(100, Math.round((clamped / 127) * 100)));
};

/**
 * Calculates a safe MIDI tick for scheduling events, clamping both the offset
 * to a safe musical range (-12 to +12 ticks) and the absolute tick to boundaries [0, maxTick].
 */
export function getSafeMidiTick(stepIndex: number, offsetTicks: number, patternLength: number): { safeTick: number; isClamped: boolean } {
  const baseTick = stepIndex * 32;
  const clampedOffset = Math.max(-12, Math.min(12, Math.round(offsetTicks)));
  const isClamped = clampedOffset !== offsetTicks;

  const rawTick = baseTick + clampedOffset;
  const minTick = 0;
  const maxTick = patternLength * 32 - 1;
  const safeTick = Math.max(minTick, Math.min(maxTick, rawTick));

  return { safeTick, isClamped };
}

/**
 * Exports the current sequencer grid pattern as a standard General MIDI drum file (.mid)
 * and triggers a browser download.
 * Also runs validation in development environment to verify notes are correct.
 *
 * @param grid The current drum grid (16, 32, or 64 steps)
 * @param bpm Beats Per Minute (tempo)
 * @param selectedPresetId ID of the currently selected preset, or 'custom'
 */
export function exportToMidi(grid: DrumGrid, bpm: number, selectedPresetId: string): boolean {
  let validationPassed = true;
  let clampedOffsetCount = 0;
  try {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const tracks: any[] = [];
    const totalSteps = grid['kick']?.length || 16;

    // 1. Create Conductor track for global metadata (Tempo & Time Signature)
    const conductorTrack = new MidiWriter.Track();
    conductorTrack.addEvent(new MidiWriter.TrackNameEvent({ text: 'Conductor' }));
    conductorTrack.setTempo(bpm);
    conductorTrack.addEvent(new MidiWriter.TimeSignatureEvent({ numerator: 4, denominator: 4 }));
    tracks.push(conductorTrack);

    // 2. Create single MIDI Track for drum instruments to avoid negative/unordered delta time issues
    const drumTrack = new MidiWriter.Track();
    drumTrack.addEvent(new MidiWriter.TrackNameEvent({ text: 'Drums' }));
    tracks.push(drumTrack);

    // Collect all active steps
    interface ActiveNoteEvent {
      instrument: string;
      noteNumber: number;
      stepIndex: number;
      velocity: number;
      offset: number;
      baseTick: number;
      scheduledTick: number;
      originalInstrumentOrder: number;
    }

    const activeNotes: ActiveNoteEvent[] = [];

    INSTRUMENTS.forEach((inst, instIdx) => {
      const steps = grid[inst.id];
      if (!steps) return;
      steps.forEach((step, stepIndex) => {
        if (step.active) {
          const { safeTick: scheduledTick, isClamped } = getSafeMidiTick(stepIndex, step.offset, totalSteps);
          if (isClamped) {
            clampedOffsetCount++;
          }
          const baseTick = stepIndex * 32;

          activeNotes.push({
            instrument: inst.name,
            noteNumber: inst.note,
            stepIndex,
            velocity: step.velocity,
            offset: clampOffset(step.offset),
            baseTick,
            scheduledTick,
            originalInstrumentOrder: instIdx
          });
        }
      });
    });

    // Sort: scheduledTick asc, noteNumber asc (naturally Kick 36, Snare 38, Clap 39, Closed Hat 42, Open Hat 46)
    activeNotes.sort((a, b) => {
      if (a.scheduledTick !== b.scheduledTick) {
        return a.scheduledTick - b.scheduledTick;
      }
      return a.noteNumber - b.noteNumber;
    });

    // Write events to drumTrack using waitTicks
    let lastTick = 0;
    activeNotes.forEach(event => {
      let waitTicks = event.scheduledTick - lastTick;
      if (waitTicks < 0) {
        console.warn(`Warning: Negative wait ticks detected (${waitTicks}) at step ${event.stepIndex}. Clamping to 0.`);
        waitTicks = 0;
      }
      drumTrack.addEvent(
        new MidiWriter.NoteEvent({
          pitch: [event.noteNumber],
          duration: 'T0', // 0-ticks duration to prevent overlapping note pointer drift
          channel: 10,
          velocity: toMidiWriterVelocity(event.velocity),
          wait: 'T' + waitTicks
        })
      );
      lastTick = event.scheduledTick;
    });

    // 3. Build MIDI binary data
    const writer = new MidiWriter.Writer(tracks);
    const midiBytes = writer.buildFile(); // Returns Uint8Array

    // 4. Parse back exported MIDI and compare with expected events (Dev-only validation)
    if (process.env.NODE_ENV === 'development') {
      interface ExpectedEvent {
        instrument: string;
        midiNote: number;
        globalStep: number;
        userStep: number;
        bar: number;
        localStep: number;
        offset: number;
        expectedTickBefore: number;
        expectedTick: number;
        velocity: number;
      }
      const expectedEvents: ExpectedEvent[] = [];

      INSTRUMENTS.forEach((inst) => {
        const steps = grid[inst.id];
        if (!steps) return;
        steps.forEach((step, globalIdx) => {
          if (step.active) {
            const bar = Math.floor(globalIdx / 16) + 1;
            const localStep = (globalIdx % 16) + 1;
            const { safeTick: expectedTickWith } = getSafeMidiTick(globalIdx, step.offset, totalSteps);
            const expectedTickBefore = globalIdx * 32;
            expectedEvents.push({
              instrument: inst.name,
              midiNote: inst.note,
              globalStep: globalIdx,
              userStep: globalIdx + 1,
              bar,
              localStep,
              offset: clampOffset(step.offset),
              expectedTickBefore,
              expectedTick: expectedTickWith,
              velocity: clampVelocity(step.velocity),
            });
          }
        });
      });

      // Sort expected events by expectedTick, then note number for easier comparison
      expectedEvents.sort((a, b) => a.expectedTick - b.expectedTick || a.midiNote - b.midiNote);

      validationPassed = true;
      let actualEventCount = 0;

      interface MismatchItem {
        type: 'MISSING_EVENT' | 'TICK_MISMATCH' | 'VELOCITY_MISMATCH' | 'NOTE_MISMATCH' | 'EXTRA_EVENT';
        instrument: string;
        midiNote: number;
        globalStep: number | string;
        expectedTick: number | string;
        actualTick: number | string;
        detail?: string;
      }
      const mismatches: MismatchItem[] = [];

      interface DebugInfoRow {
        Instrument: string;
        NoteNum: number;
        'Global Step (0-based)': number;
        'User Step (1-based)': number;
        Bar: number;
        'Local Step': number;
        Offset: number;
        'Expected Tick Before Offset': number;
        'Expected Tick With Offset': number;
        'Actual Tick (Parsed)': number | string;
        'Intended Velocity (1-127)': number;
        'Writer Velocity (1-100)': number;
        'Actual Parsed Velocity (1-127)': number | string;
        Status: 'MATCH' | 'FAIL';
      }
      const debugInfoRows: DebugInfoRow[] = [];

      try {
        const parsed = parseMidiBytes(midiBytes);
        actualEventCount = parsed.events.length;

        const remainingActualEvents = [...parsed.events];

        expectedEvents.forEach((exp) => {
          let matchIdx = remainingActualEvents.findIndex(
            (act) => act.noteNumber === exp.midiNote && act.absoluteTick === exp.expectedTick
          );

          let matchedEvent = null;
          let status: 'MATCH' | 'FAIL' = 'FAIL';
          let isVelMatched = false;

          if (matchIdx !== -1) {
            matchedEvent = remainingActualEvents.splice(matchIdx, 1)[0];
            isVelMatched = Math.abs(matchedEvent.velocity - exp.velocity) <= 1;

            if (isVelMatched) {
              status = 'MATCH';
            } else {
              validationPassed = false;
              mismatches.push({
                type: 'VELOCITY_MISMATCH',
                instrument: exp.instrument,
                midiNote: exp.midiNote,
                globalStep: exp.globalStep,
                expectedTick: exp.expectedTick,
                actualTick: matchedEvent.absoluteTick,
                detail: `Intended: ${exp.velocity}, Writer: ${toMidiWriterVelocity(exp.velocity)}, Actual Parsed: ${matchedEvent.velocity}`,
              });
            }
          } else {
            // Heuristic match for TICK_MISMATCH: same pitch and closest step index
            matchIdx = remainingActualEvents.findIndex(
              (act) => act.noteNumber === exp.midiNote && act.globalStep === exp.globalStep
            );

            if (matchIdx !== -1) {
              matchedEvent = remainingActualEvents.splice(matchIdx, 1)[0];
              validationPassed = false;
              isVelMatched = Math.abs(matchedEvent.velocity - exp.velocity) <= 1;
              mismatches.push({
                type: 'TICK_MISMATCH',
                instrument: exp.instrument,
                midiNote: exp.midiNote,
                globalStep: exp.globalStep,
                expectedTick: exp.expectedTick,
                actualTick: matchedEvent.absoluteTick,
                detail: `Expected: ${exp.expectedTick}, Got: ${matchedEvent.absoluteTick}`,
              });

              if (!isVelMatched) {
                mismatches.push({
                  type: 'VELOCITY_MISMATCH',
                  instrument: exp.instrument,
                  midiNote: exp.midiNote,
                  globalStep: exp.globalStep,
                  expectedTick: exp.expectedTick,
                  actualTick: matchedEvent.absoluteTick,
                  detail: `Intended: ${exp.velocity}, Writer: ${toMidiWriterVelocity(exp.velocity)}, Actual Parsed: ${matchedEvent.velocity}`,
                });
              }
            } else {
              // Missing Event
              validationPassed = false;
              mismatches.push({
                type: 'MISSING_EVENT',
                instrument: exp.instrument,
                midiNote: exp.midiNote,
                globalStep: exp.globalStep,
                expectedTick: exp.expectedTick,
                actualTick: 'MISSING',
              });
            }
          }

          // Build log table row
          debugInfoRows.push({
            Instrument: exp.instrument,
            NoteNum: exp.midiNote,
            'Global Step (0-based)': exp.globalStep,
            'User Step (1-based)': exp.userStep,
            Bar: exp.bar,
            'Local Step': exp.localStep,
            Offset: exp.offset,
            'Expected Tick Before Offset': exp.expectedTickBefore,
            'Expected Tick With Offset': exp.expectedTick,
            'Actual Tick (Parsed)': matchedEvent ? matchedEvent.absoluteTick : 'MISSING',
            'Intended Velocity (1-127)': exp.velocity,
            'Writer Velocity (1-100)': toMidiWriterVelocity(exp.velocity),
            'Actual Parsed Velocity (1-127)': matchedEvent ? matchedEvent.velocity : 'N/A',
            Status: status,
          });
        });

        // Check if there are any extra actual events that weren't expected
        remainingActualEvents.forEach((act) => {
          validationPassed = false;
          const instInfo = INSTRUMENTS.find((i) => i.note === act.noteNumber);
          mismatches.push({
            type: 'EXTRA_EVENT',
            instrument: instInfo ? instInfo.name : 'Unknown',
            midiNote: act.noteNumber,
            globalStep: act.globalStep,
            expectedTick: 'N/A',
            actualTick: act.absoluteTick,
          });
        });

      } catch (parseError: unknown) {
        console.error('Failed to parse exported MIDI for validation:', parseError);
        validationPassed = false;
      }

      // 1. Gather DAW Usability Stats
      const ghostNoteCount = activeNotes.filter(n => n.velocity <= 50).length;
      const offsetNoteCount = activeNotes.filter(n => n.offset !== 0).length;
      const activeOffsets = activeNotes.map(n => n.offset);
      const minOffsetTicks = activeOffsets.length > 0 ? Math.min(...activeOffsets) : 0;
      const maxOffsetTicks = activeOffsets.length > 0 ? Math.max(...activeOffsets) : 0;

      const tickCounts = new Map<number, number>();
      activeNotes.forEach(n => {
        tickCounts.set(n.scheduledTick, (tickCounts.get(n.scheduledTick) || 0) + 1);
      });
      let sameTickStackCount = 0;
      tickCounts.forEach(cnt => {
        if (cnt > 1) sameTickStackCount++;
      });

      const fillRegionEventCount = activeNotes.filter(n => n.stepIndex >= totalSteps - 4).length;

      const instrumentStats = INSTRUMENTS.map(inst => {
        const instEvents = activeNotes.filter(n => n.noteNumber === inst.note);
        const count = instEvents.length;
        const velocities = instEvents.map(e => e.velocity);
        const avgVelocity = count > 0 ? Math.round(velocities.reduce((a, b) => a + b, 0) / count) : 0;
        const minVelocity = count > 0 ? Math.min(...velocities) : 0;
        const maxVelocity = count > 0 ? Math.max(...velocities) : 0;
        const offsetCount = instEvents.filter(e => e.offset !== 0).length;
        const ghostCount = instEvents.filter(e => e.velocity <= 50).length;

        return {
          Instrument: inst.name,
          Count: count,
          'Avg Velocity': avgVelocity,
          'Min Velocity': minVelocity,
          'Max Velocity': maxVelocity,
          'Offset Count': offsetCount,
          'Ghost Count': ghostCount
        };
      });

      // 2. Output DAW Usability Summary
      console.log('=== MIDI DAW USABILITY SUMMARY ===');
      console.log(`Pattern Length: ${totalSteps} steps`);
      console.log(`Bars: ${totalSteps / 16}`);
      console.log(`Total Events: ${activeNotes.length}`);
      console.log(`Events Per Bar: ${(activeNotes.length / (totalSteps / 16)).toFixed(1)}`);
      console.log(`Ghost Note Count: ${ghostNoteCount}`);
      console.log(`Offset Note Count: ${offsetNoteCount}`);
      console.log(`Min Offset Ticks: ${minOffsetTicks}`);
      console.log(`Max Offset Ticks: ${maxOffsetTicks}`);
      console.log(`Clamped Offset Count: ${clampedOffsetCount}`);
      console.log(`Same Tick Stack Count: ${sameTickStackCount}`);
      console.log(`Fill Region Event Count: ${fillRegionEventCount}`);
      console.log(`Validation Passed: ${validationPassed ? 'YES' : 'NO'}`);
      console.table(instrumentStats);

      // 3. DAW Usability Warnings
      const eventsPerBar = activeNotes.length / (totalSteps / 16);
      if (eventsPerBar > 24) {
        console.warn(`[WARNING] High density of events detected (${eventsPerBar.toFixed(1)} events per bar). DAW editor may look overcrowded.`);
      }

      const hasOverOffset = activeNotes.some(n => n.offset > 10 || n.offset < -10);
      if (hasOverOffset) {
        console.warn(`[WARNING] Micro-timing offsets exceed ±10 ticks on some notes. Rhythm might feel too loose or unstable in DAW.`);
      }

      const highGhostNotes = activeNotes.filter(e =>
        e.instrument === 'Snare' &&
        [6, 11, 13, 14].includes(e.stepIndex % 16) &&
        e.stepIndex < totalSteps - 4 &&
        e.velocity >= 60
      );
      if (highGhostNotes.length > 0) {
        console.warn(`[WARNING] Snare ghost notes at step indices ${highGhostNotes.map(e => e.stepIndex + 1).join(', ')} have high velocities (>= 60). They will sound like main hits instead of soft syncopations.`);
      }

      if (totalSteps === 64 && fillRegionEventCount > 12) {
        console.warn(`[WARNING] The fill region at the end of Bar 4 is very dense (${fillRegionEventCount} events). Consider simplifying for better DAW editing readability.`);
      }

      if (expectedEvents.length !== actualEventCount) {
        console.error(`[ERROR] MIDI export discrepancy: Expected ${expectedEvents.length} events, but parsed ${actualEventCount} events in the generated binary!`);
      }

      // Output detailed validation log reports in Developer Console
      console.log('=== MIDI EXPORT DEBUG & VALIDATION REPORT ===');
      console.log(`Pattern Length: ${totalSteps} steps (${totalSteps / 16} bars)`);
      console.log(`Tempo (BPM): ${bpm}`);
      console.log(`Expected Events: ${expectedEvents.length}`);
      console.log(`Actual Parsed Events: ${actualEventCount}`);
      console.log(`Validation Status: ${validationPassed ? '✅ PASS' : '❌ FAIL'}`);

      if (debugInfoRows.length > 0) {
        console.table(debugInfoRows);
      } else {
        console.log('No active steps found to export.');
      }

      if (!validationPassed && mismatches.length > 0) {
        console.warn('!!! MIDI VALIDATION MISMATCH DETAILS !!!');
        console.table(mismatches);
      }
    }

    // 5. Create Blob and trigger browser download
    const blob = new Blob([midiBytes], { type: 'audio/midi' });
    const url = URL.createObjectURL(blob);

    // Preset identifier fallback
    const presetName = selectedPresetId ? selectedPresetId.toLowerCase().replace(/\s+/g, '-') : 'custom';
    const bars = totalSteps / 16;
    const barText = bars === 1 ? '1bar' : `${bars}bars`;
    const fileName = `midi-drum-pattern-${presetName}-${bpm}bpm-${barText}.mid`;

    const a = document.createElement('a');
    a.href = url;
    a.download = fileName;
    document.body.appendChild(a);
    a.click();

    // Cleanup
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    return validationPassed;
  } catch (error) {
    console.error('MIDI export failed:', error);
    throw error; // Re-throw to show error toast in UI
  }
}
