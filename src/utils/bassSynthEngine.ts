import { BassSoundPreset } from './bassTypes';

class BassSynthEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private currentOsc: OscillatorNode | null = null;
  private currentFilter: BiquadFilterNode | null = null;
  private bpm: number = 120;
  private volume: number = 0.7; // 0 to 1
  private soundPreset: BassSoundPreset = 'sub';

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

  async playBassNote(midiNote: number, velocity: number, lengthSteps: number, offsetTicks: number) {
    this.initCtx();
    if (!this.ctx || !this.masterGain) return;

    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }

    const now = this.ctx.currentTime;
    const stepDuration = 60 / this.bpm / 4; // duration of 1 step (16th note)
    const offsetSec = (offsetTicks / 32) * stepDuration;
    const startTime = now + Math.max(0, offsetSec);
    const duration = lengthSteps * stepDuration;
    const endTime = startTime + duration;

    // Stop current playing note immediately (with short fade-out to prevent clicks)
    this.stopCurrentNote(now);

    const freq = this.midiNoteToFrequency(midiNote);

    // Create Audio Nodes
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const noteGain = this.ctx.createGain();

    osc.frequency.setValueAtTime(freq, startTime);

    if (this.soundPreset === 'sub') {
      // Sub Bass configuration (warm triangle wave with lowpass filter)
      osc.type = 'triangle';
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(150, startTime);
    } else {
      // Pluck Bass configuration (sharp sawtooth wave with filter envelope)
      osc.type = 'sawtooth';
      filter.type = 'lowpass';

      // Envelope sweep on filter cutoff
      filter.frequency.setValueAtTime(1200, startTime);
      filter.frequency.exponentialRampToValueAtTime(150, startTime + 0.15);
    }

    // Velocity scale & note volume
    const maxGain = (velocity / 127) * 0.8;
    noteGain.gain.setValueAtTime(0, startTime);
    noteGain.gain.linearRampToValueAtTime(maxGain, startTime + 0.005); // fast attack
    noteGain.gain.setValueAtTime(maxGain, endTime - 0.01);
    noteGain.gain.exponentialRampToValueAtTime(0.0001, endTime); // release fade

    // Connect node routing graph
    osc.connect(filter);
    filter.connect(noteGain);
    noteGain.connect(this.masterGain);

    // Playback timeline scheduling
    osc.start(startTime);
    osc.stop(endTime);

    this.currentOsc = osc;
    this.currentFilter = filter;
  }

  private stopCurrentNote(time: number) {
    if (this.currentOsc) {
      try {
        this.currentOsc.stop(time + 0.02);
      } catch {
        // Safe catch for already ended oscillators
      }
      this.currentOsc = null;
    }
  }

  stopAll() {
    if (this.ctx) {
      this.stopCurrentNote(this.ctx.currentTime);
    }
  }

  private midiNoteToFrequency(note: number): number {
    return 440 * Math.pow(2, (note - 69) / 12);
  }

  dispose() {
    this.stopAll();
    if (this.ctx) {
      this.ctx.close();
      this.ctx = null;
      this.masterGain = null;
    }
  }
}

export const bassSynthEngine = new BassSynthEngine();
