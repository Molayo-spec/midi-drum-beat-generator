import { InstrumentId } from '@/types';

export type DrumInstrumentId = InstrumentId;

export type DrumPreviewEngineOptions = {
  masterVolume?: number;
  kit?: 'clean' | 'punchy';
};

export class DrumPreviewEngine {
  private ctx: AudioContext;
  private masterGain: GainNode;
  private compressor: DynamicsCompressorNode;
  private clipper: WaveShaperNode | null = null;
  private kit: 'clean' | 'punchy' = 'punchy';
  private noiseBuffer: AudioBuffer | null = null;

  // Track the active open hat components to handle choking when closed hat plays
  private activeOpenHatGain: GainNode | null = null;
  private activeOpenHatSource: AudioBufferSourceNode | null = null;
  private activeOpenHatOscillators: OscillatorNode[] = [];

  constructor(ctx: AudioContext, options?: DrumPreviewEngineOptions) {
    this.ctx = ctx;
    this.kit = options?.kit || 'punchy';

    // Create main master bus nodes
    this.masterGain = ctx.createGain();
    const initialVol = options?.masterVolume !== undefined ? options.masterVolume / 100 : 0.85;
    this.masterGain.gain.setValueAtTime(initialVol, ctx.currentTime);

    this.compressor = ctx.createDynamicsCompressor();
    // Configure compressor for a solid, punchy blend
    this.compressor.threshold.setValueAtTime(-14, ctx.currentTime); // dB
    this.compressor.knee.setValueAtTime(18, ctx.currentTime);       // dB
    this.compressor.ratio.setValueAtTime(4.5, ctx.currentTime);     // Ratio
    this.compressor.attack.setValueAtTime(0.005, ctx.currentTime);  // 5ms attack to preserve transient peaks
    this.compressor.release.setValueAtTime(0.12, ctx.currentTime);  // 120ms release

    // Connect nodes based on chosen kit type
    this.setupSignalChain();
  }

  private setupSignalChain(): void {
    try {
      // Disconnect everything first
      this.compressor.disconnect();
      if (this.clipper) {
        this.clipper.disconnect();
        this.clipper = null;
      }

      if (this.kit === 'punchy') {
        this.clipper = this.ctx.createWaveShaper();
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        this.clipper.curve = this.makeSoftClipCurve() as any;
        this.clipper.oversample = '4x';

        this.compressor.connect(this.clipper);
        this.clipper.connect(this.masterGain);
      } else {
        this.compressor.connect(this.masterGain);
      }

      this.masterGain.connect(this.ctx.destination);
    } catch (e) {
      console.error('[DrumPreviewEngine] Error setting up audio signal chain:', e);
    }
  }

  private makeSoftClipCurve(): Float32Array {
    const n_samples = 44100;
    const curve = new Float32Array(n_samples);
    for (let i = 0; i < n_samples; ++i) {
      const x = (i * 2) / n_samples - 1;
      // Polynomial soft clipper approximation: x * (1.5 - 0.5 * x^2)
      // Clamps strictly between [-1.0, 1.0], saturates gently as x approaches boundaries
      if (x < -1) {
        curve[i] = -1;
      } else if (x > 1) {
        curve[i] = 1;
      } else {
        curve[i] = x * (1.5 - 0.5 * x * x);
      }
    }
    return curve;
  }

  private getNoiseBuffer(): AudioBuffer {
    if (this.noiseBuffer) return this.noiseBuffer;

    const bufferSize = this.ctx.sampleRate * 2; // 2 seconds
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buffer;
    return buffer;
  }

  setMasterVolume(value: number): void {
    const vol = Math.max(0, Math.min(100, value)) / 100;
    this.masterGain.gain.setValueAtTime(vol, this.ctx.currentTime);
  }

  setKit(kit: 'clean' | 'punchy'): void {
    if (this.kit === kit) return;
    this.kit = kit;
    this.setupSignalChain();
  }

  playInstrument(instrumentId: DrumInstrumentId, time: number, velocity: number): void {
    // Clamp velocity to 1~127 range
    const clampedVelocity = Math.max(1, Math.min(127, velocity));
    const volRatio = clampedVelocity / 127;

    switch (instrumentId) {
      case 'kick':
        this.playKick(time, volRatio);
        break;
      case 'snare':
        this.playSnare(time, volRatio);
        break;
      case 'closedHat':
        this.playClosedHat(time, volRatio);
        break;
      case 'openHat':
        this.playOpenHat(time, volRatio);
        break;
      case 'clap':
        this.playClap(time, volRatio);
        break;
    }
  }

  playKick(time: number, volRatio: number): void {
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();

    osc.connect(oscGain);
    oscGain.connect(this.compressor);

    // Punchy vs Clean kit tuning
    const clickGainVal = this.kit === 'punchy' ? 0.35 * volRatio : 0.20 * volRatio;
    const bodyGainVal = this.kit === 'punchy' ? 0.95 * volRatio : 0.75 * volRatio;

    // 1. Kick body (sine pitch sweep)
    osc.frequency.setValueAtTime(130, time);
    osc.frequency.exponentialRampToValueAtTime(48, time + 0.08);

    oscGain.gain.setValueAtTime(bodyGainVal, time);
    oscGain.gain.exponentialRampToValueAtTime(0.001, time + 0.16);

    osc.start(time);
    osc.stop(time + 0.2);

    // 2. Click transient (fast triangle wave sweep for beater hit)
    const clickOsc = this.ctx.createOscillator();
    const clickGain = this.ctx.createGain();

    clickOsc.type = 'triangle';
    clickOsc.connect(clickGain);
    clickGain.connect(this.compressor);

    clickOsc.frequency.setValueAtTime(1800, time);
    clickOsc.frequency.exponentialRampToValueAtTime(100, time + 0.01);

    clickGain.gain.setValueAtTime(clickGainVal, time);
    clickGain.gain.exponentialRampToValueAtTime(0.001, time + 0.012);

    clickOsc.start(time);
    clickOsc.stop(time + 0.015);
  }

  playSnare(time: number, volRatio: number): void {
    // Exponential curve for velocity feeling (ghost notes sound significantly quieter)
    const volScale = Math.pow(volRatio, 1.3);

    // Snare decay scales down with velocity to make ghost notes short and tight
    const toneDecay = 0.04 + 0.06 * volRatio;
    const noiseDecay = 0.08 + 0.14 * volRatio;

    const toneGainVal = (this.kit === 'punchy' ? 0.45 : 0.35) * volScale;
    const noiseGainVal = (this.kit === 'punchy' ? 0.65 : 0.45) * volScale;

    // 1. Tone Body (Drum head snap)
    const osc = this.ctx.createOscillator();
    const oscGain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.connect(oscGain);
    oscGain.connect(this.compressor);

    osc.frequency.setValueAtTime(210, time);
    osc.frequency.exponentialRampToValueAtTime(110, time + 0.07);

    oscGain.gain.setValueAtTime(toneGainVal, time);
    oscGain.gain.exponentialRampToValueAtTime(0.001, time + toneDecay);

    osc.start(time);
    osc.stop(time + toneDecay + 0.02);

    // 2. Rattle Body (White Noise)
    const noiseSource = this.ctx.createBufferSource();
    noiseSource.buffer = this.getNoiseBuffer();

    const bandpass = this.ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.setValueAtTime(1800, time);
    bandpass.Q.setValueAtTime(1.5, time);

    const highpass = this.ctx.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.setValueAtTime(800, time);

    const noiseGain = this.ctx.createGain();

    noiseSource.connect(bandpass);
    bandpass.connect(highpass);
    highpass.connect(noiseGain);
    noiseGain.connect(this.compressor);

    noiseGain.gain.setValueAtTime(noiseGainVal, time);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, time + noiseDecay);

    noiseSource.start(time);
    noiseSource.stop(time + noiseDecay + 0.02);
  }

  playClosedHat(time: number, volRatio: number): void {
    // Choke open hat if it's currently ringing
    this.chokeOpenHat(time);

    const volScale = Math.pow(volRatio, 1.4);
    const decay = 0.035 + 0.035 * volRatio; // 35ms to 70ms
    const cutoffFreq = 8500 + 3500 * volRatio; // cutoff changes based on velocity

    // Track Mixer Gain
    const closedHatTrackGain = this.ctx.createGain();
    closedHatTrackGain.connect(this.compressor);

    // 1. Noise Layer
    const noiseSource = this.ctx.createBufferSource();
    noiseSource.buffer = this.getNoiseBuffer();

    const noiseHighpass = this.ctx.createBiquadFilter();
    noiseHighpass.type = 'highpass';
    noiseHighpass.frequency.setValueAtTime(cutoffFreq, time);

    const noiseBandpass = this.ctx.createBiquadFilter();
    noiseBandpass.type = 'bandpass';
    noiseBandpass.frequency.setValueAtTime(11000, time);
    noiseBandpass.Q.setValueAtTime(2.0, time);

    const noiseGain = this.ctx.createGain();
    const noiseGainVal = (this.kit === 'punchy' ? 0.32 : 0.22) * volScale;
    noiseGain.gain.setValueAtTime(noiseGainVal, time);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, time + decay);

    noiseSource.connect(noiseHighpass);
    noiseHighpass.connect(noiseBandpass);
    noiseBandpass.connect(noiseGain);
    noiseGain.connect(closedHatTrackGain);

    noiseSource.start(time);
    noiseSource.stop(time + decay + 0.02);

    // 2. Subtle Metallic Layer
    const freqs = [421, 587, 743, 1129, 1693, 2143];
    const metalHighpass = this.ctx.createBiquadFilter();
    metalHighpass.type = 'highpass';
    metalHighpass.frequency.setValueAtTime(9000, time);

    const metalGain = this.ctx.createGain();
    const metalGainVal = (this.kit === 'punchy' ? 0.08 : 0.05) * volScale;
    metalGain.gain.setValueAtTime(metalGainVal, time);
    metalGain.gain.exponentialRampToValueAtTime(0.001, time + decay * 0.7);

    freqs.forEach(freq => {
      const osc = this.ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, time);
      osc.connect(metalHighpass);
      osc.start(time);
      osc.stop(time + decay + 0.02);
    });

    metalHighpass.connect(metalGain);
    metalGain.connect(closedHatTrackGain);
  }

  playOpenHat(time: number, volRatio: number): void {
    // Choke previous open hat if playing rapidly
    this.chokeOpenHat(time);

    const volScale = Math.pow(volRatio, 1.2);
    const decay = 0.22 + 0.18 * volRatio; // 220ms to 400ms

    // Open Hat Mix Gain
    const openHatTrackGain = this.ctx.createGain();
    openHatTrackGain.connect(this.compressor);

    // 1. Noise Layer
    const noiseSource = this.ctx.createBufferSource();
    noiseSource.buffer = this.getNoiseBuffer();

    const noiseFilter = this.ctx.createBiquadFilter();
    noiseFilter.type = 'highpass';
    noiseFilter.frequency.setValueAtTime(7000, time);

    const noiseGain = this.ctx.createGain();
    const noiseGainVal = (this.kit === 'punchy' ? 0.22 : 0.16) * volScale;
    noiseGain.gain.setValueAtTime(noiseGainVal, time);
    noiseGain.gain.exponentialRampToValueAtTime(0.001, time + decay);

    noiseSource.connect(noiseFilter);
    noiseFilter.connect(noiseGain);
    noiseGain.connect(openHatTrackGain);

    noiseSource.start(time);
    noiseSource.stop(time + decay + 0.05);

    // 2. Metallic Layer (TR-808 style: detuned square waves)
    const freqs = [421, 587, 743, 1129, 1693, 2143];
    const oscillators: OscillatorNode[] = [];

    const metalFilter = this.ctx.createBiquadFilter();
    metalFilter.type = 'highpass';
    metalFilter.frequency.setValueAtTime(8000, time);

    const metalGain = this.ctx.createGain();
    const metalGainVal = (this.kit === 'punchy' ? 0.12 : 0.08) * volScale * (0.5 + 0.5 * volRatio);
    metalGain.gain.setValueAtTime(metalGainVal, time);
    metalGain.gain.exponentialRampToValueAtTime(0.001, time + decay * 0.85);

    freqs.forEach(freq => {
      const osc = this.ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, time);
      osc.connect(metalFilter);
      osc.start(time);
      osc.stop(time + decay + 0.05);
      oscillators.push(osc);
    });

    metalFilter.connect(metalGain);
    metalGain.connect(openHatTrackGain);

    // Track for choking
    this.activeOpenHatGain = openHatTrackGain;
    this.activeOpenHatSource = noiseSource;
    this.activeOpenHatOscillators = oscillators;
  }

  private chokeOpenHat(time: number): void {
    if (this.activeOpenHatGain) {
      try {
        // Fast decay curve to choke the ringing open hat naturally in 15ms
        this.activeOpenHatGain.gain.cancelScheduledValues(time);
        this.activeOpenHatGain.gain.setValueAtTime(this.activeOpenHatGain.gain.value, time);
        this.activeOpenHatGain.gain.exponentialRampToValueAtTime(0.001, time + 0.015);

        if (this.activeOpenHatSource) {
          this.activeOpenHatSource.stop(time + 0.02);
        }
        this.activeOpenHatOscillators.forEach(osc => {
          try {
            osc.stop(time + 0.02);
          } catch {
            // Already stopped
          }
        });
      } catch {
        // ignore errors
      }
      this.activeOpenHatGain = null;
      this.activeOpenHatSource = null;
      this.activeOpenHatOscillators = [];
    }
  }

  playClap(time: number, volRatio: number): void {
    const volScale = Math.pow(volRatio, 1.1);
    const mainDecay = 0.07 + 0.07 * volRatio; // 70ms to 140ms

    // Common filter chain for all clap bursts
    const bandpass = this.ctx.createBiquadFilter();
    bandpass.type = 'bandpass';
    bandpass.frequency.setValueAtTime(1500, time);
    bandpass.Q.setValueAtTime(1.2, time);

    const highpass = this.ctx.createBiquadFilter();
    highpass.type = 'highpass';
    highpass.frequency.setValueAtTime(600, time);

    // Light stereo width for clap spatialization
    const panner = this.ctx.createStereoPanner();
    // Slightly randomize pan value between -0.15 and 0.15
    panner.pan.setValueAtTime(-0.15 + Math.random() * 0.3, time);

    bandpass.connect(highpass);
    highpass.connect(panner);
    panner.connect(this.compressor);

    const playBurst = (burstTime: number, duration: number, burstGainRatio: number) => {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.getNoiseBuffer();

      const gain = this.ctx.createGain();
      noise.connect(gain);
      gain.connect(bandpass);

      const gainVal = (this.kit === 'punchy' ? 0.42 : 0.32) * volScale * burstGainRatio;
      gain.gain.setValueAtTime(gainVal, burstTime);
      gain.gain.exponentialRampToValueAtTime(0.001, burstTime + duration);

      noise.start(burstTime);
      noise.stop(burstTime + duration + 0.02);
    };

    // Synthesize overlapping handclaps with multiple micro pre-bursts
    playBurst(time, 0.01, 1.0);
    playBurst(time + 0.010, 0.01, 0.75);
    playBurst(time + 0.020, 0.012, 0.55);
    // Main tail burst
    playBurst(time + 0.032, mainDecay, 0.65);
  }

  dispose(): void {
    try {
      this.masterGain.disconnect();
      this.compressor.disconnect();
      if (this.clipper) {
        this.clipper.disconnect();
      }
    } catch {
      // already disconnected or inactive
    }
  }
}
