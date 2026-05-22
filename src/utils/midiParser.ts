export interface MidiEventInfo {
  trackName: string;
  channel: number;
  noteNumber: number;
  absoluteTick: number;
  globalStep: number;
  bar: number;
  localStep: number;
  velocity: number;
}

/**
 * Parses raw MIDI binary bytes (Standard MIDI File format) to extract absolute ticks and note on events.
 * Specifically handles MThd and MTrk chunks, delta-time parsing (VLQ), track names, and Note On events.
 */
export function parseMidiBytes(bytes: Uint8Array): { division: number; events: MidiEventInfo[] } {
  const events: MidiEventInfo[] = [];
  let offset = 0;

  // 1. Parse Header Chunk 'MThd'
  if (offset + 14 > bytes.length) throw new Error('Invalid MIDI: header too short');
  const mthd = String.fromCharCode(bytes[offset], bytes[offset + 1], bytes[offset + 2], bytes[offset + 3]);
  if (mthd !== 'MThd') throw new Error('Invalid MIDI: missing MThd header');
  
  const headerLength = (bytes[offset + 4] << 24) | (bytes[offset + 5] << 16) | (bytes[offset + 6] << 8) | bytes[offset + 7];
  const format = (bytes[offset + 8] << 8) | bytes[offset + 9];
  const trackCount = (bytes[offset + 10] << 8) | bytes[offset + 11];
  const division = (bytes[offset + 12] << 8) | bytes[offset + 13];
  
  offset += 8 + headerLength;

  const ticksPerStep = division / 4; // 16th note step = division / 4

  // 2. Parse Track Chunks 'MTrk'
  for (let t = 0; t < trackCount; t++) {
    if (offset + 8 > bytes.length) break;
    const mtrk = String.fromCharCode(bytes[offset], bytes[offset + 1], bytes[offset + 2], bytes[offset + 3]);
    if (mtrk !== 'MTrk') {
      // Skip non-track chunks if any
      const chunkLength = (bytes[offset + 4] << 24) | (bytes[offset + 5] << 16) | (bytes[offset + 6] << 8) | bytes[offset + 7];
      offset += 8 + chunkLength;
      t--; // Adjust loop counter since this wasn't a track chunk
      continue;
    }
    const trackLength = (bytes[offset + 4] << 24) | (bytes[offset + 5] << 16) | (bytes[offset + 6] << 8) | bytes[offset + 7];
    offset += 8;
    const trackEnd = offset + trackLength;

    let absoluteTick = 0;
    let runningStatus = 0;
    let trackName = `Track ${t}`;

    while (offset < trackEnd && offset < bytes.length) {
      // Parse delta-time (VLQ)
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
      const channel = (status & 0x0F) + 1; // 1-based channel

      if (status === 0xFF) {
        // Meta Event
        const metaType = bytes[offset++];
        // parse length (VLQ)
        let metaLen = 0;
        while (offset < bytes.length) {
          const b = bytes[offset++];
          metaLen = (metaLen << 7) | (b & 0x7F);
          if ((b & 0x80) === 0) break;
        }
        
        if (metaType === 0x03) {
          // Track Name
          let nameChars = '';
          for (let i = 0; i < metaLen; i++) {
            nameChars += String.fromCharCode(bytes[offset + i]);
          }
          trackName = nameChars;
        }
        offset += metaLen;
      } else if (status === 0xF0 || status === 0xF7) {
        // Sysex Event
        let sysLen = 0;
        while (offset < bytes.length) {
          const b = bytes[offset++];
          sysLen = (sysLen << 7) | (b & 0x7F);
          if ((b & 0x80) === 0) break;
        }
        offset += sysLen;
      } else {
        // Channel Event
        if (eventType === 0x90) {
          // Note On
          const noteNumber = bytes[offset++];
          const velocity = bytes[offset++];
          if (velocity > 0) {
            const globalStep = Math.round(absoluteTick / ticksPerStep);
            const bar = Math.floor(globalStep / 16) + 1;
            const localStep = (globalStep % 16) + 1;
            events.push({
              trackName,
              channel,
              noteNumber,
              absoluteTick,
              globalStep,
              bar,
              localStep,
              velocity
            });
          }
        } else if (eventType === 0x80) {
          // Note Off
          offset += 2; // skip note number and velocity
        } else if (eventType === 0xA0 || eventType === 0xB0 || eventType === 0xE0) {
          // Polyphonic key pressure, Control change, Pitch bend
          offset += 2;
        } else if (eventType === 0xC0 || eventType === 0xD0) {
          // Program change, Channel pressure
          offset += 1;
        }
      }
    }
    offset = trackEnd; // Ensure alignment
  }

  return { division, events };
}
