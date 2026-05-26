/* eslint-disable @typescript-eslint/no-explicit-any */
import MidiWriter from 'midi-writer-js';
import { DrumGrid, INSTRUMENTS } from '../types';
import { BassPattern } from './bassTypes';
import { buildSessionMetadata, SessionMetadata } from './sessionMetadata';

export interface SessionMidiExportInput {
  drumGrid: DrumGrid;
  bassPattern: BassPattern;
  selectedBassStrategy: string;
  genrePresetId?: string;
  appliedTimingLabel?: string;
  previewKit?: 'clean' | 'punchy';
}

function getSafeTick(stepIndex: number, offsetTicks: number, patternLength: number): number {
  const baseTick = stepIndex * 32;
  const clampedOffset = Math.max(-12, Math.min(12, Math.round(offsetTicks)));
  const rawTick = baseTick + clampedOffset;
  const minTick = 0;
  const maxTick = patternLength * 32 - 1;
  return Math.max(minTick, Math.min(maxTick, rawTick));
}

function toMidiWriterVelocity(rawVelocity: number): number {
  const clamped = Math.max(1, Math.min(127, rawVelocity));
  return Math.max(1, Math.min(100, Math.round((clamped / 127) * 100)));
}

/**
 * Maps a key and scale to a string signature representation recognized by MidiWriter.KeySignatureEvent.
 */
export function getKeySignatureParam(key: string, scale: string): string {
  const isMinor = scale.toLowerCase().includes('minor');
  const k = key.trim();
  
  if (isMinor) {
    // minor: ab, eb, bb, f, c, g, d, a, e, b, f#, c#, g#, d#, a#
    const map: Record<string, string> = {
      'C': 'c', 'C#': 'c#', 'Db': 'c#', 'D': 'd', 'D#': 'd#', 'Eb': 'eb',
      'E': 'e', 'F': 'f', 'F#': 'f#', 'Gb': 'f#', 'G': 'g', 'G#': 'g#',
      'Ab': 'ab', 'A': 'a', 'A#': 'a#', 'Bb': 'bb', 'B': 'b'
    };
    return map[k] || 'a';
  } else {
    // major: Cb, Gb, Db, Ab, Eb, Bb, F, C, G, D, A, E, B, F#, C#
    const map: Record<string, string> = {
      'C': 'C', 'C#': 'C#', 'Db': 'Db', 'D': 'D', 'D#': 'Eb', 'Eb': 'Eb',
      'E': 'E', 'F': 'F', 'F#': 'F#', 'Gb': 'Gb', 'G': 'G', 'G#': 'Ab',
      'Ab': 'Ab', 'A': 'A', 'A#': 'Bb', 'Bb': 'Bb', 'B': 'B'
    };
    return map[k] || 'C';
  }
}

// -------------------------------------------------------------
// Custom MIDI Parser for Verification
// -------------------------------------------------------------

interface ParsedNoteEvent {
  trackIndex: number;
  trackName: string;
  channel: number;
  noteNumber: number;
  absoluteTick: number;
  velocity: number;
}

interface ParsedTextEvent {
  trackIndex: number;
  trackName: string;
  absoluteTick: number;
  text: string;
}

interface ParsedMidi {
  format: number;
  trackCount: number;
  division: number;
  notes: ParsedNoteEvent[];
  texts: ParsedTextEvent[];
}

function parseSessionMidiBytes(bytes: Uint8Array): ParsedMidi {
  const notes: ParsedNoteEvent[] = [];
  const texts: ParsedTextEvent[] = [];
  let offset = 0;

  if (offset + 14 > bytes.length) throw new Error('Invalid MIDI: header too short');
  const mthd = String.fromCharCode(bytes[offset], bytes[offset + 1], bytes[offset + 2], bytes[offset + 3]);
  if (mthd !== 'MThd') throw new Error('Invalid MIDI: missing MThd header');
  
  const headerLength = (bytes[offset + 4] << 24) | (bytes[offset + 5] << 16) | (bytes[offset + 6] << 8) | bytes[offset + 7];
  const format = (bytes[offset + 8] << 8) | bytes[offset + 9];
  const trackCount = (bytes[offset + 10] << 8) | bytes[offset + 11];
  const division = (bytes[offset + 12] << 8) | bytes[offset + 13];
  
  offset += 8 + headerLength;

  for (let t = 0; t < trackCount; t++) {
    if (offset + 8 > bytes.length) break;
    const mtrk = String.fromCharCode(bytes[offset], bytes[offset + 1], bytes[offset + 2], bytes[offset + 3]);
    if (mtrk !== 'MTrk') {
      const chunkLength = (bytes[offset + 4] << 24) | (bytes[offset + 5] << 16) | (bytes[offset + 6] << 8) | bytes[offset + 7];
      offset += 8 + chunkLength;
      t--;
      continue;
    }
    const trackLength = (bytes[offset + 4] << 24) | (bytes[offset + 5] << 16) | (bytes[offset + 6] << 8) | bytes[offset + 7];
    offset += 8;
    const trackEnd = offset + trackLength;

    let absoluteTick = 0;
    let runningStatus = 0;
    let trackName = `Track ${t}`;

    while (offset < trackEnd && offset < bytes.length) {
      let deltaTime = 0;
      while (offset < bytes.length) {
        const b = bytes[offset++];
        deltaTime = (deltaTime << 7) | (b & 0x7F);
        if ((b & 0x80) === 0) break;
      }
      absoluteTick += deltaTime;

      if (offset >= bytes.length) break;

      let status = bytes[offset];
      if (status >= 0x80) {
        runningStatus = status;
        offset++;
      } else {
        status = runningStatus;
      }

      const eventType = status & 0xF0;
      const channel = (status & 0x0F) + 1;

      if (status === 0xFF) {
        const metaType = bytes[offset++];
        let metaLen = 0;
        while (offset < bytes.length) {
          const b = bytes[offset++];
          metaLen = (metaLen << 7) | (b & 0x7F);
          if ((b & 0x80) === 0) break;
        }
        
        if (metaType === 0x03) {
          let nameChars = '';
          for (let i = 0; i < metaLen; i++) {
            nameChars += String.fromCharCode(bytes[offset + i]);
          }
          trackName = nameChars;
        } else if (metaType === 0x01) {
          let textChars = '';
          for (let i = 0; i < metaLen; i++) {
            textChars += String.fromCharCode(bytes[offset + i]);
          }
          texts.push({
            trackIndex: t,
            trackName,
            absoluteTick,
            text: textChars
          });
        }
        offset += metaLen;
      } else if (status === 0xF0 || status === 0xF7) {
        let sysLen = 0;
        while (offset < bytes.length) {
          const b = bytes[offset++];
          sysLen = (sysLen << 7) | (b & 0x7F);
          if ((b & 0x80) === 0) break;
        }
        offset += sysLen;
      } else {
        if (eventType === 0x90) {
          const noteNumber = bytes[offset++];
          const velocity = bytes[offset++];
          if (velocity > 0) {
            notes.push({
              trackIndex: t,
              trackName,
              channel,
              noteNumber,
              absoluteTick,
              velocity
            });
          }
        } else if (eventType === 0x80) {
          offset += 2;
        } else if (eventType === 0xA0 || eventType === 0xB0 || eventType === 0xE0) {
          offset += 2;
        } else if (eventType === 0xC0 || eventType === 0xD0) {
          offset += 1;
        }
      }
    }
    offset = trackEnd;
  }

  return { format, trackCount, division, notes, texts };
}

// -------------------------------------------------------------
// Exporter Implementation
// -------------------------------------------------------------

export function exportSessionMidi(input: SessionMidiExportInput): boolean {
  let validationPassed = true;
  try {
    const { drumGrid, bassPattern, selectedBassStrategy, genrePresetId, appliedTimingLabel, previewKit } = input;
    const bpm = bassPattern.bpm;
    const patternLength = bassPattern.patternLength;

    const tracks: any[] = [];

    // Build the JSON metadata payload
    const metadata = buildSessionMetadata({
      bpm,
      patternLength,
      key: bassPattern.key,
      scale: bassPattern.scale,
      selectedBassStrategy,
      genrePresetId,
      appliedTimingLabel,
      previewKit,
      soundPreset: bassPattern.soundPreset,
      drumGrid,
      bassSteps: bassPattern.steps
    });

    // 1. Create Conductor track (Track 0)
    const conductorTrack = new MidiWriter.Track();
    conductorTrack.addEvent(new MidiWriter.TrackNameEvent({ text: 'MDBG Session Metadata' }));
    conductorTrack.setTempo(bpm);
    conductorTrack.addEvent(new (MidiWriter.TimeSignatureEvent as any)(4, 4));
    
    // Add Key signature
    try {
      const keySigStr = getKeySignatureParam(bassPattern.key, bassPattern.scale);
      conductorTrack.addEvent(new (MidiWriter.KeySignatureEvent as any)(keySigStr));
    } catch (ksErr) {
      console.warn('Failed to write KeySignatureEvent to Track 0, falling back:', ksErr);
    }
    
    // Add App JSON text event with prefix
    conductorTrack.addEvent(
      new MidiWriter.TextEvent({ text: `MDBG_META_JSON:v1:${JSON.stringify(metadata)}` })
    );
    tracks.push(conductorTrack);

    // 2. Create Drum track (Track 1)
    const drumTrack = new MidiWriter.Track();
    drumTrack.addEvent(new MidiWriter.TrackNameEvent({ text: 'Drums' }));

    interface DrumEventNode {
      noteNumber: number;
      scheduledTick: number;
      velocity: number;
    }
    const drumEvents: DrumEventNode[] = [];

    INSTRUMENTS.forEach((inst) => {
      const steps = drumGrid[inst.id];
      if (!steps) return;
      steps.forEach((step, idx) => {
        if (step.active) {
          const scheduledTick = getSafeTick(idx, step.offset, patternLength);
          drumEvents.push({
            noteNumber: inst.note,
            scheduledTick,
            velocity: step.velocity
          });
        }
      });
    });

    drumEvents.sort((a, b) => a.scheduledTick - b.scheduledTick || a.noteNumber - b.noteNumber);

    let lastDrumTick = 0;
    drumEvents.forEach((ev) => {
      let waitTicks = ev.scheduledTick - lastDrumTick;
      if (waitTicks < 0) waitTicks = 0;
      drumTrack.addEvent(
        new MidiWriter.NoteEvent({
          pitch: [ev.noteNumber],
          duration: 'T0',
          channel: 10,
          velocity: toMidiWriterVelocity(ev.velocity),
          wait: 'T' + waitTicks
        })
      );
      lastDrumTick = ev.scheduledTick;
    });
    tracks.push(drumTrack);

    // 3. Create Bass track (Track 2)
    const bassTrack = new MidiWriter.Track();
    bassTrack.addEvent(new MidiWriter.TrackNameEvent({ text: 'Bass' }));

    interface BassEventNode {
      midiNote: number;
      scheduledTick: number;
      velocity: number;
      durationTicks: number;
    }
    const bassEvents: BassEventNode[] = [];

    bassPattern.steps.forEach((step, idx) => {
      if (step.active) {
        const scheduledTick = getSafeTick(idx, step.offset, patternLength);
        bassEvents.push({
          midiNote: step.midiNote,
          scheduledTick,
          velocity: step.velocity,
          durationTicks: step.lengthSteps * 32
        });
      }
    });

    bassEvents.sort((a, b) => a.scheduledTick - b.scheduledTick);

    // Overlap guard
    for (let i = 0; i < bassEvents.length - 1; i++) {
      const current = bassEvents[i];
      const next = bassEvents[i + 1];
      const maxAvailableTicks = next.scheduledTick - current.scheduledTick;
      if (current.durationTicks > maxAvailableTicks) {
        current.durationTicks = Math.max(1, maxAvailableTicks);
      }
    }

    let lastBassTick = 0;
    bassEvents.forEach((ev) => {
      let waitTicks = ev.scheduledTick - lastBassTick;
      if (waitTicks < 0) waitTicks = 0;
      bassTrack.addEvent(
        new MidiWriter.NoteEvent({
          pitch: [ev.midiNote],
          duration: 'T' + ev.durationTicks,
          channel: 1,
          velocity: toMidiWriterVelocity(ev.velocity),
          wait: 'T' + waitTicks
        })
      );
      lastBassTick = ev.scheduledTick + ev.durationTicks;
    });
    tracks.push(bassTrack);

    // Build binary
    const writer = new MidiWriter.Writer(tracks);
    const midiBytes = writer.buildFile();

    // 4. Reverse Validation Parser (Dev & Logs)
    try {
      const parsed = parseSessionMidiBytes(midiBytes);

      // Conditions checklist
      const isFormat1 = parsed.format === 1;
      const isTrackCount3 = parsed.trackCount === 3;
      
      const metaJsonEvents = parsed.texts.filter(t => t.text.startsWith('MDBG_META_JSON:v1:'));
      const hasExactlyOneMetadata = metaJsonEvents.length === 1;
      
      let parsedJsonMetadata: SessionMetadata | null = null;
      let isJsonValid = false;
      let isBpmMatched = false;
      let isKeyMatched = false;
      let isScaleMatched = false;
      let isLenMatched = false;
      let isBarsMatched = false;

      if (hasExactlyOneMetadata) {
        try {
          const rawJson = metaJsonEvents[0].text.replace('MDBG_META_JSON:v1:', '');
          parsedJsonMetadata = JSON.parse(rawJson);
          if (parsedJsonMetadata) {
            isJsonValid = true;
            isBpmMatched = parsedJsonMetadata.bpm === bpm;
            isKeyMatched = parsedJsonMetadata.key === bassPattern.key;
            isScaleMatched = parsedJsonMetadata.scale === bassPattern.scale;
            isLenMatched = parsedJsonMetadata.patternLength === patternLength;
            isBarsMatched = parsedJsonMetadata.bars === (patternLength / 16);
          }
        } catch (e) {
          console.error('[Validation Error] JSON parse failed on metadata event:', e);
        }
      }

      // Check track 0 note event count = 0
      const track0Notes = parsed.notes.filter(n => n.trackIndex === 0);
      const isTrack0Clean = track0Notes.length === 0;

      // Track 1 note channels (should all be channel 10)
      const track1Notes = parsed.notes.filter(n => n.trackIndex === 1);
      const isTrack1DrumChannel10 = track1Notes.every(n => n.channel === 10);

      // Track 2 note channels (should all be channel 1)
      const track2Notes = parsed.notes.filter(n => n.trackIndex === 2);
      const isTrack2BassChannel1 = track2Notes.every(n => n.channel === 1);

      // Expected event count matching
      const isDrumCountMatched = track1Notes.length === drumEvents.length;
      const isBassCountMatched = track2Notes.length === bassEvents.length;

      // Tick length validation (16 steps = 1 bar = 512 ticks, 32 steps = 2 bars = 1024 ticks, etc.)
      const expectedTotalTicks = patternLength * 32;
      const areNotesWithinTicks = parsed.notes.every(n => n.absoluteTick < expectedTotalTicks);

      validationPassed = 
        isFormat1 && 
        isTrackCount3 && 
        hasExactlyOneMetadata && 
        isJsonValid && 
        isBpmMatched && 
        isKeyMatched && 
        isScaleMatched && 
        isLenMatched && 
        isBarsMatched &&
        isTrack0Clean && 
        isTrack1DrumChannel10 && 
        isTrack2BassChannel1 && 
        isDrumCountMatched && 
        isBassCountMatched &&
        areNotesWithinTicks;

      console.log('=== SESSION MIDI VALIDATION ===');
      console.log(`Format 1: ${isFormat1 ? 'PASS (1)' : 'FAIL (' + parsed.format + ')'}`);
      console.log(`Track Count 3: ${isTrackCount3 ? 'PASS (3)' : 'FAIL (' + parsed.trackCount + ')'}`);
      console.log(`Metadata Found: ${hasExactlyOneMetadata ? 'PASS (1 event)' : 'FAIL (' + metaJsonEvents.length + ' events)'}`);
      console.log(`Metadata JSON Parse: ${isJsonValid ? 'PASS' : 'FAIL'}`);
      console.log(`BPM Match (${bpm}): ${isBpmMatched ? 'PASS' : 'FAIL'}`);
      console.log(`Key Match (${bassPattern.key}): ${isKeyMatched ? 'PASS' : 'FAIL'}`);
      console.log(`Scale Match (${bassPattern.scale}): ${isScaleMatched ? 'PASS' : 'FAIL'}`);
      console.log(`Length Match (${patternLength} steps): ${isLenMatched ? 'PASS' : 'FAIL'}`);
      console.log(`Bars Match (${patternLength / 16} bars): ${isBarsMatched ? 'PASS' : 'FAIL'}`);
      console.log(`Track 0 Notes (0): ${isTrack0Clean ? 'PASS' : 'FAIL (' + track0Notes.length + ')'}`);
      console.log(`Track 1 Drums Ch10: ${isTrack1DrumChannel10 ? 'PASS' : 'FAIL'}`);
      console.log(`Track 2 Bass Ch1: ${isTrack2BassChannel1 ? 'PASS' : 'FAIL'}`);
      console.log(`Drum Note Count Match (${drumEvents.length}): ${isDrumCountMatched ? 'PASS' : 'FAIL (' + track1Notes.length + ')'}`);
      console.log(`Bass Note Count Match (${bassEvents.length}): ${isBassCountMatched ? 'PASS' : 'FAIL (' + track2Notes.length + ')'}`);
      console.log(`Timings range check (< ${expectedTotalTicks} ticks): ${areNotesWithinTicks ? 'PASS' : 'FAIL'}`);
      console.log(`Validation Status: ${validationPassed ? '✅ PASS' : '❌ FAIL'}`);
      
      if (parsedJsonMetadata) {
        console.log('Parsed Metadata Payload:', parsedJsonMetadata);
      }
    } catch (vErr) {
      console.error('[Validation Error] Verification parser crash:', vErr);
      validationPassed = false;
    }

    // 5. Trigger browser download
    if (typeof window !== 'undefined' && typeof document !== 'undefined') {
      const blob = new Blob([midiBytes as any], { type: 'audio/midi' });
      const url = URL.createObjectURL(blob);
      
      const stepsText = `${patternLength}steps`;
      const fileName = `mdbg-session-${stepsText}.mid`;

      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }

    return validationPassed;
  } catch (err) {
    console.error('Session MIDI export failed:', err);
    return false;
  }
}
