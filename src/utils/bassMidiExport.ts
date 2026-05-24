import MidiWriter from 'midi-writer-js';
import { BassPattern } from './bassTypes';
import { parseMidiBytes } from './midiParser';

/**
 * Calculates a safe MIDI tick for scheduling bass events, clamping both the offset
 * to a safe musical range (-12 to +12 ticks) and the absolute tick to boundaries [0, maxTick].
 */
export function getSafeBassMidiTick(stepIndex: number, offsetTicks: number, patternLength: number): { safeTick: number; isClamped: boolean } {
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
 * Converts a raw MIDI velocity (1~127) to midi-writer-js scale (1~100 percentage).
 */
export const toMidiWriterVelocity = (rawVelocity: number): number => {
  const clamped = Math.max(1, Math.min(127, rawVelocity));
  return Math.max(1, Math.min(100, Math.round((clamped / 127) * 100)));
};

export function exportBassToMidi(pattern: BassPattern): boolean {
  let validationPassed = true;
  try {
    const totalSteps = pattern.patternLength;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const tracks: any[] = [];

    // 1. Create Conductor track for tempo and signature metadata
    const conductorTrack = new MidiWriter.Track();
    conductorTrack.addEvent(new MidiWriter.TrackNameEvent({ text: 'Conductor' }));
    conductorTrack.setTempo(pattern.bpm);
    conductorTrack.addEvent(new MidiWriter.TimeSignatureEvent({ numerator: 4, denominator: 4 }));
    tracks.push(conductorTrack);

    // 2. Create Bass track on MIDI Channel 1
    const bassTrack = new MidiWriter.Track();
    bassTrack.addEvent(new MidiWriter.TrackNameEvent({ text: 'Bassline' }));
    tracks.push(bassTrack);

    // Collect and schedule note events
    interface ActiveBassNote {
      stepIndex: number;
      midiNote: number;
      velocity: number;
      lengthSteps: number;
      offset: number;
      scheduledTick: number;
      durationTicks: number;
    }

    const activeNotes: ActiveBassNote[] = [];

    pattern.steps.forEach((step, index) => {
      if (step.active) {
        const { safeTick: scheduledTick } = getSafeBassMidiTick(index, step.offset, totalSteps);
        activeNotes.push({
          stepIndex: index,
          midiNote: step.midiNote,
          velocity: step.velocity,
          lengthSteps: step.lengthSteps,
          offset: step.offset,
          scheduledTick,
          durationTicks: step.lengthSteps * 32
        });
      }
    });

    // Sort active notes chronologically
    activeNotes.sort((a, b) => a.scheduledTick - b.scheduledTick);

    // Note Overlap Guard: Ensure note A ends before note B starts
    for (let i = 0; i < activeNotes.length - 1; i++) {
      const current = activeNotes[i];
      const next = activeNotes[i + 1];
      const maxAvailableTicks = next.scheduledTick - current.scheduledTick;
      if (current.durationTicks > maxAvailableTicks) {
        current.durationTicks = Math.max(1, maxAvailableTicks);
      }
    }

    // Write events to bassTrack using sequential wait-pointers
    let lastTick = 0;
    activeNotes.forEach(event => {
      let waitTicks = event.scheduledTick - lastTick;
      if (waitTicks < 0) {
        console.warn(`[MIDI Export WARNING] Overlapping notes detected at tick ${event.scheduledTick}. Clamping wait ticks to 0.`);
        waitTicks = 0;
      }
      bassTrack.addEvent(
        new MidiWriter.NoteEvent({
          pitch: [event.midiNote],
          duration: 'T' + event.durationTicks,
          channel: 1, // Bass is on MIDI Channel 1
          velocity: toMidiWriterVelocity(event.velocity),
          wait: 'T' + waitTicks
        })
      );
      // Move track pointer to the end of the written note
      lastTick = event.scheduledTick + event.durationTicks;
    });

    // 3. Build MIDI binary data
    const writer = new MidiWriter.Writer(tracks);
    const midiBytes = writer.buildFile();

    // 4. Verification Check (Development environment only)
    if (process.env.NODE_ENV === 'development') {
      const { events: parsedEvents } = parseMidiBytes(midiBytes);
      const filteredEvents = parsedEvents
        .filter(e => e.channel === 1)
        .sort((a, b) => a.absoluteTick - b.absoluteTick || a.noteNumber - b.noteNumber);

      const expectedEvents = activeNotes
        .map(e => ({ midiNote: e.midiNote, tick: e.scheduledTick }))
        .sort((a, b) => a.tick - b.tick || a.midiNote - b.midiNote);

      if (filteredEvents.length !== expectedEvents.length) {
        console.error(`[MIDI Export Error] Event count mismatch. Expected: ${expectedEvents.length}, Parsed: ${filteredEvents.length}`);
        validationPassed = false;
      } else {
        for (let i = 0; i < expectedEvents.length; i++) {
          const exp = expectedEvents[i];
          const act = filteredEvents[i];
          if (exp.midiNote !== act.noteNumber || exp.tick !== act.absoluteTick) {
            console.error(`[MIDI Export Error] Note event mismatch at index ${i}. Expected: Note ${exp.midiNote} at Tick ${exp.tick}, Parsed: Note ${act.noteNumber} at Tick ${act.absoluteTick}`);
            validationPassed = false;
          }
        }
      }
      if (validationPassed) {
        console.log(`[MIDI Export Success] Dev validation check passed successfully for ${expectedEvents.length} notes.`);
      }
    }

    // 5. Trigger browser download
    const blob = new Blob([midiBytes], { type: 'audio/midi' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bassline-${pattern.patternLength}steps.mid`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    return validationPassed;
  } catch (error) {
    console.error('Failed to export Bass MIDI:', error);
    return false;
  }
}
