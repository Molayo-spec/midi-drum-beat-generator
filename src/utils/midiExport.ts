import MidiWriter from 'midi-writer-js';
import { DrumGrid, INSTRUMENTS } from '@/types';

/**
 * Exports the current sequencer grid pattern as a standard General MIDI drum file (.mid)
 * and triggers a browser download.
 * 
 * @param grid The current drum grid (16, 32, or 64 steps)
 * @param bpm Beats Per Minute (tempo)
 * @param selectedPresetId ID of the currently selected preset, or 'custom'
 */
export function exportToMidi(grid: DrumGrid, bpm: number, selectedPresetId: string): void {
  try {
    const tracks: any[] = [];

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
              velocity: step.velocity ?? 100, // Use velocity from step, fallback to 100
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

    // 4. Create Blob and trigger browser download
    const blob = new Blob([midiBytes], { type: 'audio/midi' });
    const url = URL.createObjectURL(blob);
    
    // Preset identifier fallback
    const presetName = selectedPresetId ? selectedPresetId.toLowerCase().replace(/\s+/g, '-') : 'custom';
    const totalSteps = grid['kick']?.length || 16;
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
