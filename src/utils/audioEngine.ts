import { InstrumentId, DrumGrid, INSTRUMENTS } from '@/types';
import { DrumPreviewEngine } from './drumPreviewEngine';

// Interface for instrument sound generator, allowing extension to sample-based playback later
export interface ISynthesizer {
  trigger(instrument: InstrumentId, ctx: AudioContext, time: number, velocity: number): void;
}

// Synthesized drum sounds using oscillators and noise
export class SynthSynthesizer implements ISynthesizer {
  private noiseBuffer: AudioBuffer | null = null;

  // Lazily create a reusable noise buffer for snare, hats, and clap
  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (this.noiseBuffer) return this.noiseBuffer;
    
    const bufferSize = ctx.sampleRate * 2; // 2 seconds of noise
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  trigger(instrument: InstrumentId, ctx: AudioContext, time: number, velocity: number): void {
    const volRatio = velocity / 127;

    switch (instrument) {
      case 'kick':
        this.triggerKick(ctx, time, volRatio);
        break;
      case 'snare':
        this.triggerSnare(ctx, time, volRatio);
        break;
      case 'closedHat':
        this.triggerClosedHat(ctx, time, volRatio);
        break;
      case 'openHat':
        this.triggerOpenHat(ctx, time, volRatio);
        break;
      case 'clap':
        this.triggerClap(ctx, time, volRatio);
        break;
    }
  }

  private triggerKick(ctx: AudioContext, time: number, volRatio: number): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.connect(gain);
    gain.connect(ctx.destination);

    // Sine frequency sweep: starting high (150Hz) and sweeping quickly down to 40Hz
    osc.frequency.setValueAtTime(150, time);
    osc.frequency.exponentialRampToValueAtTime(40, time + 0.12);

    // Fast volume envelope decay
    gain.gain.setValueAtTime(volRatio * 0.8, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.22);

    osc.start(time);
    osc.stop(time + 0.25);
  }

  private triggerSnare(ctx: AudioContext, time: number, volRatio: number): void {
    // 1. Drum head snap (triangle wave oscillator)
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(180, time);
    osc.frequency.exponentialRampToValueAtTime(90, time + 0.08);

    oscGain.gain.setValueAtTime(volRatio * 0.35, time);
    oscGain.gain.exponentialRampToValueAtTime(0.001, time + 0.08);

    osc.connect(oscGain);
    oscGain.connect(ctx.destination);

    // 2. Snare rattle (filtered white noise)
    const noise = ctx.createBufferSource();
    noise.buffer = this.getNoiseBuffer(ctx);

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1200;
    filter.Q.value = 2;

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(volRatio * 0.55, time);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, time + 0.18);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(ctx.destination);

    // Start playback
    osc.start(time);
    osc.stop(time + 0.1);
    
    noise.start(time);
    noise.stop(time + 0.2);
  }

  private triggerClosedHat(ctx: AudioContext, time: number, volRatio: number): void {
    const noise = ctx.createBufferSource();
    noise.buffer = this.getNoiseBuffer(ctx);

    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 8500;

    const gain = ctx.createGain();
    // Accentuate high-hat velocity, sound is short (50ms)
    gain.gain.setValueAtTime(volRatio * 0.3, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.04);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    noise.start(time);
    noise.stop(time + 0.05);
  }

  private triggerOpenHat(ctx: AudioContext, time: number, volRatio: number): void {
    const noise = ctx.createBufferSource();
    noise.buffer = this.getNoiseBuffer(ctx);

    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 8500;

    const gain = ctx.createGain();
    // Longer decay (250ms)
    gain.gain.setValueAtTime(volRatio * 0.25, time);
    gain.gain.exponentialRampToValueAtTime(0.001, time + 0.25);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);

    noise.start(time);
    noise.stop(time + 0.3);
  }

  private triggerClap(ctx: AudioContext, time: number, volRatio: number): void {
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1000;
    filter.Q.value = 1.5;
    filter.connect(ctx.destination);

    const playBurst = (burstTime: number, duration: number, startVol: number) => {
      const noise = ctx.createBufferSource();
      noise.buffer = this.getNoiseBuffer(ctx);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(startVol * volRatio * 0.4, burstTime);
      gain.gain.exponentialRampToValueAtTime(0.001, burstTime + duration);

      noise.connect(gain);
      gain.connect(filter);

      noise.start(burstTime);
      noise.stop(burstTime + duration + 0.01);
    };

    // Synthesize hand-clap via multiple quick pre-bursts (simulating overlapping hand claps)
    playBurst(time, 0.01, 1.0);
    playBurst(time + 0.012, 0.01, 0.8);
    playBurst(time + 0.024, 0.01, 0.6);
    // Main tail burst
    playBurst(time + 0.036, 0.08, 0.7);
  }
}

// Global Audio Engine that schedules notes using Web Audio API clock
export class AudioEngine {
  static activeAudioEngines = new Set<AudioEngine>();

  private ctx: AudioContext | null = null;
  private synthesizer: ISynthesizer;
  private drumEngine: DrumPreviewEngine | null = null;
  private isPlaying = false;
  private bpm = 120;
  private grid: DrumGrid | null = null;
  private masterVolume = 85;
  private kit: 'clean' | 'punchy' = 'punchy';
  
  // Scheduler variables
  private nextNoteTime = 0.0;
  private currentStep = 0;
  private lookahead = 0.1; // seconds
  private scheduleInterval = 25; // milliseconds
  private timerId: NodeJS.Timeout | null = null;
  
  private onStepPlayCallback?: (step: number) => void;

  private disposed = false;
  private playbackToken = 0;

  static disposeAll(): void {
    AudioEngine.activeAudioEngines.forEach(engine => {
      try {
        engine.dispose();
      } catch (e) {
        console.error('Error disposing AudioEngine in disposeAll:', e);
      }
    });
    AudioEngine.activeAudioEngines.clear();
  }

  constructor(synthesizer: ISynthesizer = new SynthSynthesizer()) {
    this.synthesizer = synthesizer;
    this.disposed = false;
    this.playbackToken = 0;
    AudioEngine.activeAudioEngines.add(this);
  }

  private initAudioContext(): void {
    if (this.disposed) return;
    if (!this.ctx) {
      // @ts-expect-error - standard AudioContext fallback
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
    if (!this.drumEngine && this.ctx) {
      this.drumEngine = new DrumPreviewEngine(this.ctx, {
        masterVolume: this.masterVolume,
        kit: this.kit
      });
    }
  }

  getAudioContext(): AudioContext | null {
    return this.ctx;
  }

  setVolume(value: number): void {
    this.masterVolume = value;
    if (this.drumEngine) {
      this.drumEngine.setMasterVolume(value);
    }
  }

  setKit(kit: 'clean' | 'punchy'): void {
    this.kit = kit;
    if (this.drumEngine) {
      this.drumEngine.setKit(kit);
    }
  }

  start(
    grid: DrumGrid, 
    bpm: number, 
    onStepPlay: (step: number) => void
  ): void {
    if (this.disposed) {
      if (process.env.NODE_ENV === 'development') {
        console.log('[DrumEngine Lifecycle] start skipped: disposed');
      }
      return;
    }
    if (this.isPlaying) return;
    
    this.initAudioContext();
    if (!this.ctx) return;

    this.playbackToken++;
    if (process.env.NODE_ENV === 'development') {
      console.log(`[DrumEngine Lifecycle] start token=${this.playbackToken}`);
    }

    this.isPlaying = true;
    this.grid = grid;
    this.bpm = bpm;
    this.onStepPlayCallback = onStepPlay;
    
    this.currentStep = 0;
    this.nextNoteTime = this.ctx.currentTime + 0.05; // Short delay to start smoothly

    const localToken = this.playbackToken;
    // Start scheduling loop
    this.timerId = setInterval(() => {
      if (this.disposed || !this.isPlaying || localToken !== this.playbackToken) {
        if (process.env.NODE_ENV === 'development') {
          console.log(`[DrumEngine Lifecycle] scheduler skipped: disposed/token mismatch`);
        }
        if (this.timerId) {
          clearInterval(this.timerId);
          this.timerId = null;
        }
        return;
      }
      this.scheduler();
    }, this.scheduleInterval);
  }

  stop(): void {
    this.playbackToken++;
    if (process.env.NODE_ENV === 'development') {
      console.log(`[DrumEngine Lifecycle] stop token=${this.playbackToken}`);
    }
    this.isPlaying = false;
    if (this.timerId) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
  }

  dispose(): void {
    if (process.env.NODE_ENV === 'development') {
      console.log(`[DrumEngine Lifecycle] dispose token=${this.playbackToken}`);
    }
    this.disposed = true;
    this.stop();
    AudioEngine.activeAudioEngines.delete(this);

    if (this.drumEngine) {
      this.drumEngine.dispose();
      this.drumEngine = null;
    }
    if (this.ctx) {
      try {
        if (this.ctx.state !== 'closed') {
          this.ctx.close();
        }
      } catch (e) {
        console.warn('Failed to close AudioContext in AudioEngine:', e);
      }
      this.ctx = null;
    }
  }

  updateParams(grid: DrumGrid, bpm: number): void {
    if (this.disposed) return;
    this.grid = grid;
    this.bpm = bpm;
  }

  audition(instrument: InstrumentId): void {
    if (this.disposed) return;
    this.initAudioContext();
    if (!this.ctx || !this.drumEngine) return;
    
    // Play sound immediately at current time
    this.drumEngine.playInstrument(instrument, this.ctx.currentTime, 100);
  }

  private scheduler(): void {
    if (this.disposed || !this.isPlaying) return;
    if (!this.ctx || !this.grid) return;

    // While there are notes to play before the next interval
    while (this.nextNoteTime < this.ctx.currentTime + this.lookahead) {
      this.schedulePlay(this.currentStep, this.nextNoteTime);
      
      // Advance to the next 16th note step
      const stepDuration = 60.0 / this.bpm / 4.0; // 16th note length in seconds
      
      // Schedule visual callback slightly early, synchronized with current time
      const visualStep = this.currentStep;
      const callbackTimeMs = (this.nextNoteTime - this.ctx.currentTime) * 1000;
      const localToken = this.playbackToken;

      setTimeout(() => {
        if (!this.disposed && this.isPlaying && localToken === this.playbackToken && this.onStepPlayCallback) {
          this.onStepPlayCallback(visualStep);
        }
      }, Math.max(0, callbackTimeMs));

      this.nextNoteTime += stepDuration;
      const patternLength = this.grid['kick']?.length || 16;
      this.currentStep = (this.currentStep + 1) % patternLength;
    }
  }

  private schedulePlay(stepIndex: number, time: number): void {
    if (this.disposed || !this.isPlaying) return;
    if (!this.ctx || !this.grid || !this.drumEngine) return;

    // Loop through each instrument track
    INSTRUMENTS.forEach(inst => {
      const step = this.grid![inst.id][stepIndex];
      if (step && step.active) {
        // Calculate offset in seconds (1 step = 32 ticks)
        const stepDuration = 60.0 / this.bpm / 4.0;
        const offsetSeconds = (step.offset / 32.0) * stepDuration;

        // Clamp scheduled time to prevent triggering events in the past relative to current audio clock
        const targetTime = time + offsetSeconds;
        const clampedTime = Math.max(targetTime, this.ctx!.currentTime + 0.005);

        if (step.offset !== 0 && process.env.NODE_ENV === 'development') {
          console.log(`[Preview Timing Log] Inst: ${inst.id} | Step: ${stepIndex} | Offset Ticks: ${step.offset} | Offset Secs: ${offsetSeconds.toFixed(4)}s | Target Time: ${targetTime.toFixed(3)}s | Clamped: ${clampedTime.toFixed(3)}s`);
        }

        this.drumEngine!.playInstrument(inst.id, clampedTime, step.velocity);
      }
    });
  }

  getPlayingStatus(): boolean {
    return this.isPlaying && !this.disposed;
  }
}
