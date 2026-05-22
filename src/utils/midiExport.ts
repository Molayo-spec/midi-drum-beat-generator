import MidiWriter from 'midi-writer-js';
import { DrumGrid, INSTRUMENTS } from '@/types';
import { parseMidiBytes } from './midiParser';
import { clampVelocity } from './velocity';

/**
 * Converts a raw MIDI velocity (1~127) to midi-writer-js scale (1~100 percentage).
 */
export const toMidiWriterVelocity = (rawVelocity: number): number => {
  const clamped = clampVelocity(rawVelocity); // 1~127
  return Math.max(1, Math.min(100, Math.round((clamped / 127) * 100)));
};

/**
 * Exports the current sequencer grid pattern as a standard General MIDI drum file (.mid)
 * and triggers a browser download.
 * Also runs validation in development environment to verify notes are correct.
 * 
 * @param grid The current drum grid (16, 32, or 64 steps)
 * @param bpm Beats Per Minute (tempo)
 * @param selectedPresetId ID of the currently selected preset, or 'custom'
 */
export function exportToMidi(grid: DrumGrid, bpm: number, selectedPresetId: string): void {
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

    // 2. Create individual MIDI Tracks for each drum instrument
    INSTRUMENTS.forEach((inst) => {
      const track = new MidiWriter.Track();
      track.addEvent(new MidiWriter.TrackNameEvent({ text: inst.name }));

      const steps = grid[inst.id];
      if (!steps) return;

      const accumulatedWait: string[] = [];

      steps.forEach((step) => {
        if (step.active) {
          // Add note event with target GM drum pitch, fixed channel 10, and accumulated wait duration
          track.addEvent(
            new MidiWriter.NoteEvent({
              pitch: [inst.note], // GM drum note (e.g. Kick = 36)
              duration: '16',      // 16th note step duration
              channel: 10,         // General MIDI Percussion channel
              velocity: toMidiWriterVelocity(step.velocity), // Use scaled velocity for midi-writer-js
              wait: [...accumulatedWait], // Apply accumulated rests
            })
          );
          // Reset the accumulated rests after writing a note
          accumulatedWait.length = 0;
        } else {
          // Accumulate 16th note silence for inactive steps
          accumulatedWait.push('16');
        }
      });

      // According to user requirements, we DO NOT fill final rests with pitch:[]
      tracks.push(track);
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
            // midi-writer-js default ticksPerBeat (PPQ) is 128
            // One 16th note step = 128 / 4 = 32 ticks
            const expectedTick = globalIdx * 32;
            expectedEvents.push({
              instrument: inst.name,
              midiNote: inst.note,
              globalStep: globalIdx,
              userStep: globalIdx + 1,
              bar,
              localStep,
              expectedTick,
              velocity: clampVelocity(step.velocity),
            });
          }
        });
      });

      // Sort expected events by expectedTick, then note number for easier comparison
      expectedEvents.sort((a, b) => a.expectedTick - b.expectedTick || a.midiNote - b.midiNote);

      let validationPassed = true;
      let actualEventCount = 0;

      interface MismatchItem {
        type: 'MISSING_EVENT' | 'STEP_MISMATCH' | 'VELOCITY_MISMATCH' | 'EXTRA_EVENT';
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
        'Expected Tick (PPQ=128)': number;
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

        // Group parsed actual events by instrument/note and globalStep for match lookup
        const findActualEvent = (note: number, expectedTick: number) => {
          return parsed.events.find(
            (e) => e.noteNumber === note && Math.abs(e.absoluteTick - expectedTick) < 2
          );
        };

        expectedEvents.forEach((exp) => {
          const act = findActualEvent(exp.midiNote, exp.expectedTick);
          const matched = !!act;
          let isVelMatched = false;
          let isStepMatched = false;

          if (!matched) {
            validationPassed = false;
            mismatches.push({
              type: 'MISSING_EVENT',
              instrument: exp.instrument,
              midiNote: exp.midiNote,
              globalStep: exp.globalStep,
              expectedTick: exp.expectedTick,
              actualTick: 'N/A',
            });
          } else {
            // Double check step calculation
            isStepMatched = act.globalStep === exp.globalStep;
            if (!isStepMatched) {
              validationPassed = false;
              mismatches.push({
                type: 'STEP_MISMATCH',
                instrument: exp.instrument,
                midiNote: exp.midiNote,
                globalStep: `Expected ${exp.globalStep}, Got ${act.globalStep}`,
                expectedTick: exp.expectedTick,
                actualTick: act.absoluteTick,
              });
            }

            // Verify velocity matches (with +/-1 tolerance)
            isVelMatched = Math.abs(act.velocity - exp.velocity) <= 1;
            if (!isVelMatched) {
              validationPassed = false;
              mismatches.push({
                type: 'VELOCITY_MISMATCH',
                instrument: exp.instrument,
                midiNote: exp.midiNote,
                globalStep: exp.globalStep,
                expectedTick: exp.expectedTick,
                actualTick: act.absoluteTick,
                detail: `Intended: ${exp.velocity}, Writer: ${toMidiWriterVelocity(exp.velocity)}, Actual Parsed: ${act.velocity}`,
              });
            }
          }

          const isMatch = matched && isStepMatched && isVelMatched;

          // Build log table row
          debugInfoRows.push({
            Instrument: exp.instrument,
            NoteNum: exp.midiNote,
            'Global Step (0-based)': exp.globalStep,
            'User Step (1-based)': exp.userStep,
            Bar: exp.bar,
            'Local Step': exp.localStep,
            'Expected Tick (PPQ=128)': exp.expectedTick,
            'Actual Tick (Parsed)': matched ? act!.absoluteTick : 'MISSING',
            'Intended Velocity (1-127)': exp.velocity,
            'Writer Velocity (1-100)': toMidiWriterVelocity(exp.velocity),
            'Actual Parsed Velocity (1-127)': matched ? act!.velocity : 'N/A',
            Status: isMatch ? 'MATCH' : 'FAIL',
          });
        });

        // Check if there are any extra actual events that weren't expected
        parsed.events.forEach((act) => {
          const expMatch = expectedEvents.find(
            (e) => e.midiNote === act.noteNumber && Math.abs(e.expectedTick - act.absoluteTick) < 2
          );
          if (!expMatch) {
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
          }
        });

      } catch (parseError: unknown) {
        console.error('Failed to parse exported MIDI for validation:', parseError);
        validationPassed = false;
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
  } catch (error) {
    console.error('MIDI export failed:', error);
    throw error; // Re-throw to handle and show error toast in UI
  }
}
