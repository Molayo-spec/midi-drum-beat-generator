import { BassSoundPreset } from './bassTypes';
import { midiToNoteName } from './bassTheory';

class BassSynthEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private currentOscs: OscillatorNode[] = [];
  private currentGain: GainNode | null = null;
  private currentFilter: BiquadFilterNode | null = null;
  private currentNoteName: string = '';
  private bpm: number = 120;
  private volume: number = 0.7; // 0 to 1
  private soundPreset: BassSoundPreset = 'sub';
  private lastTriggerTime: number = 0;
  private lastTriggerStep: number = -1;
  private lastTriggerMidiNote: number = -1;

  constructor() {}

  private initCtx() {
    if (this.ctx) return;
    // @ts-expect-error - standard browser AudioContext fallback
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) {
      console.warn('Web Audio API is not supported in this browser.');
      return;
    }
    this.ctx = new AudioContextClass();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.setValueAtTime(this.volume, this.ctx.currentTime);
    this.masterGain.connect(this.ctx.destination);
  }

  getAudioContext(): AudioContext | null {
    this.initCtx();
    return this.ctx;
  }

  setBpm(bpm: number) {
    this.bpm = bpm;
  }

  setVolume(vol: number) {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setValueAtTime(this.volume, this.ctx.currentTime);
    }
  }

  setSoundPreset(preset: BassSoundPreset) {
    this.soundPreset = preset;
  }

  getActiveVoicesCount(): number {
    return this.currentOscs.length;
  }

  async playBassNote(midiNote: number, velocity: number, lengthSteps: number, offsetTicks: number, stepIdx: number = 0) {
    this.initCtx();
    if (!this.ctx || !this.masterGain) return;

    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }

    const now = this.ctx.currentTime;
    const stepDuration = 60 / this.bpm / 4; // duration of 1 step (16th note)
    const offsetSec = (offsetTicks / 32) * stepDuration;

    // Safety clamp target time to prevent triggering events in the past
    let startTime = now + offsetSec;
    if (startTime < now + 0.01) {
      startTime = now + 0.01;
    }

    // Duplicate trigger guard
    const noteNameWithOctave = midiToNoteName(midiNote);
    const timeDelta = Math.abs(startTime - this.lastTriggerTime);
    if (stepIdx === this.lastTriggerStep && midiNote === this.lastTriggerMidiNote && timeDelta < 0.08) {
      if (process.env.NODE_ENV === 'development') {
        console.log(`[BassEngine Trigger Skipped] duplicate step=${stepIdx} note=${noteNameWithOctave} delta=${timeDelta.toFixed(3)}`);
      }
      return;
    }

    this.lastTriggerTime = startTime;
    this.lastTriggerStep = stepIdx;
    this.lastTriggerMidiNote = midiNote;

    const duration = lengthSteps * stepDuration;
    const endTime = startTime + duration;

    // Stop current playing note immediately (with short fade-out to prevent clicks)
    this.stopCurrentNote(now, 'note-trigger');

    this.currentNoteName = midiToNoteName(midiNote);
    const freq = this.midiNoteToFrequency(midiNote);

    if (process.env.NODE_ENV === 'development') {
      console.log(`[BassEngine Trigger] step=${stepIdx} note=${this.currentNoteName} time=${startTime.toFixed(3)} duration=${duration.toFixed(3)}`);
    }

    // Create Audio Nodes
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const noteGain = this.ctx.createGain();

    const noteDuration = endTime - startTime;

    if (this.soundPreset === 'sub') {
      // Sub Bass: Warm triangle wave + deep sine layer
      osc1.type = 'triangle';
      osc2.type = 'sine';

      osc1.frequency.setValueAtTime(freq, startTime);
      osc2.frequency.setValueAtTime(freq, startTime);

      osc1.connect(filter);
      osc2.connect(filter);

      filter.type = 'lowpass';
      // Lowpass cutoff depends on velocity (slightly opens up on accents)
      const baseCutoff = 110;
      const velocityCutoffOffset = (velocity / 127) * 120; // 0 to 120Hz range
      filter.frequency.setValueAtTime(baseCutoff + velocityCutoffOffset, startTime);

      // Volume envelope parameters
      const maxGain = (velocity / 127) * 0.75;
      const attackTime = Math.min(0.012, noteDuration * 0.15); // soft attack
      const decayTime = Math.min(0.15, noteDuration * 0.5);
      const sustainGain = maxGain * 0.85;
      const releaseTime = Math.min(0.08, noteDuration * 0.2); // 0.08s release to avoid click

      noteGain.gain.setValueAtTime(0, startTime);
      noteGain.gain.linearRampToValueAtTime(maxGain, startTime + attackTime);
      if (startTime + attackTime + decayTime < endTime - releaseTime) {
        noteGain.gain.linearRampToValueAtTime(sustainGain, startTime + attackTime + decayTime);
        noteGain.gain.setValueAtTime(sustainGain, endTime - releaseTime);
      }
      noteGain.gain.linearRampToValueAtTime(0.0001, endTime);
    } else {
      // Pluck Bass: Bright sawtooth + square wave with detune and snappy filter envelope
      osc1.type = 'sawtooth';
      osc2.type = 'square';

      // Detune slightly for chorused/premium analog emulation
      osc1.frequency.setValueAtTime(freq - 0.6, startTime);
      osc2.frequency.setValueAtTime(freq + 0.6, startTime);

      osc1.connect(filter);
      osc2.connect(filter);

      filter.type = 'lowpass';

      // Snappy filter envelope
      const filterAttack = Math.min(0.006, noteDuration * 0.08);
      const filterDecay = Math.min(0.12, noteDuration * 0.5);
      const minCutoff = 130 + (velocity / 127) * 120;
      const peakCutoff = 800 + (velocity / 127) * 1600;

      filter.frequency.setValueAtTime(minCutoff, startTime);
      filter.frequency.exponentialRampToValueAtTime(peakCutoff, startTime + filterAttack);
      filter.frequency.exponentialRampToValueAtTime(minCutoff, startTime + filterAttack + filterDecay);
      filter.frequency.setValueAtTime(minCutoff, endTime);

      // Volume envelope parameters (plucky staccato envelope)
      const maxGain = (velocity / 127) * 0.65;
      const attackTime = Math.min(0.005, noteDuration * 0.08); // sharp attack
      const decayTime = Math.min(0.12, noteDuration * 0.55);
      const sustainGain = maxGain * 0.3; // decays low for punchy pluck style
      const releaseTime = Math.min(0.08, noteDuration * 0.2); // 0.08s release to avoid click

      noteGain.gain.setValueAtTime(0, startTime);
      noteGain.gain.linearRampToValueAtTime(maxGain, startTime + attackTime);
      if (startTime + attackTime + decayTime < endTime - releaseTime) {
        noteGain.gain.linearRampToValueAtTime(sustainGain, startTime + attackTime + decayTime);
        noteGain.gain.setValueAtTime(sustainGain, endTime - releaseTime);
      }
      noteGain.gain.linearRampToValueAtTime(0.0001, endTime);
    }

    // Connect node routing graph
    filter.connect(noteGain);
    noteGain.connect(this.masterGain);

    // Playback timeline scheduling
    osc1.start(startTime);
    osc2.start(startTime);
    osc1.stop(endTime);
    osc2.stop(endTime);

    this.currentOscs = [osc1, osc2];
    this.currentFilter = filter;
    this.currentGain = noteGain;
  }

  private stopCurrentNote(time: number, reason: string = 'pattern-change') {
    if (this.currentGain) {
      const fadeTime = 0.08; // smooth 0.08s release curve to prevent clicks
      const stopTime = time + fadeTime;
      const disconnectTime = stopTime + 0.07;

      if (process.env.NODE_ENV === 'development') {
        const activeVoices = this.currentOscs.length;
        console.log(`[Bass Voice Cleanup] reason=${reason} voices=${activeVoices} fade=${fadeTime}s`);
        if (this.currentNoteName) {
          console.log(`[Bass Voice Stop] note=${this.currentNoteName} stopAt=${stopTime.toFixed(3)} disconnectAt=${disconnectTime.toFixed(3)}`);
        }
      }

      try {
        this.currentGain.gain.cancelScheduledValues(time);
        this.currentGain.gain.setValueAtTime(this.currentGain.gain.value || 0.6, time);
        this.currentGain.gain.linearRampToValueAtTime(0.0001, stopTime);
      } catch {
        // Safe catch
      }
    }

    if (this.currentOscs.length > 0) {
      const oscsToStop = [...this.currentOscs];
      const gainToDisconnect = this.currentGain;
      const filterToDisconnect = this.currentFilter;

      this.currentOscs = [];
      this.currentGain = null;
      this.currentFilter = null;

      oscsToStop.forEach(osc => {
        try {
          osc.stop(time + 0.08); // match fadeTime
        } catch {
          // Safe catch for already ended oscillators
        }
      });

      // Defer node disconnections slightly past stop time to prevent clicks and free memory cleanly
      setTimeout(() => {
        try {
          oscsToStop.forEach(osc => osc.disconnect());
          if (gainToDisconnect) gainToDisconnect.disconnect();
          if (filterToDisconnect) filterToDisconnect.disconnect();
        } catch {
          // Safe catch
        }
      }, 150);
    }
  }

  stopAll(reason: string = 'pattern-change') {
    if (this.ctx) {
      this.stopCurrentNote(this.ctx.currentTime, reason);
    }
  }

  private midiNoteToFrequency(note: number): number {
    return 440 * Math.pow(2, (note - 69) / 12);
  }

  dispose() {
    this.stopAll('dispose');
    if (this.ctx) {
      this.ctx.close();
      this.ctx = null;
      this.masterGain = null;
    }
  }
}

export const bassSynthEngine = new BassSynthEngine();
