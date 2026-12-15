// Multi-track 16-bit Anime RPG Synthesizer with Master Compressor, Stereo Echo Bus & Drum Kit
class PixelSoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: AudioNode | null = null;
  private echoInput: AudioNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  public sfxEnabled = true;
  public bgmEnabled = true;
  public bgmAutoStartAllowed = false;
  public isBossMode = false;

  private bgmTimer: number | null = null;
  private stepIndex = 0;
  private unlockBound = false;
  private lastSfxAt: Record<string, number> = {};

  private canPlayThrottled(key: string, minGapMs: number): boolean {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const prev = this.lastSfxAt[key] || 0;
    if (now - prev < minGapMs) return false;
    this.lastSfxAt[key] = now;
    return true;
  }

  constructor() {
    if (typeof window !== 'undefined' && !this.unlockBound) {
      this.unlockBound = true;
      const unlock = () => {
        const ctx = this.getContext();
        if (ctx && ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }
        if (this.bgmAutoStartAllowed && this.bgmEnabled && this.bgmTimer === null) {
          this.startMusic();
        }
      };
      window.addEventListener('pointerdown', unlock, { passive: true });
      window.addEventListener('keydown', unlock, { passive: true });
    }
  }

  private getContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;

      const ctx = new AudioCtx();
      this.ctx = ctx;

      // Master mastering bus: Warm lowpass -> DynamicsCompressor -> Master Gain -> Destination
      const compressor = ctx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-16, ctx.currentTime);
      compressor.knee.setValueAtTime(18, ctx.currentTime);
      compressor.ratio.setValueAtTime(4, ctx.currentTime);
      compressor.attack.setValueAtTime(0.005, ctx.currentTime);
      compressor.release.setValueAtTime(0.14, ctx.currentTime);

      const warmFilter = ctx.createBiquadFilter();
      warmFilter.type = 'lowpass';
      warmFilter.frequency.setValueAtTime(5200, ctx.currentTime);

      const master = ctx.createGain();
      master.gain.setValueAtTime(0.88, ctx.currentTime);

      warmFilter.connect(compressor);
      compressor.connect(master);
      master.connect(ctx.destination);
      this.masterGain = warmFilter;

      // Stereo-feel Echo Delay Bus for Lead & Arpeggios
      const delayNode = ctx.createDelay(0.5);
      delayNode.delayTime.setValueAtTime(0.21, ctx.currentTime);
      const feedback = ctx.createGain();
      feedback.gain.setValueAtTime(0.24, ctx.currentTime);
      const wetFilter = ctx.createBiquadFilter();
      wetFilter.type = 'lowpass';
      wetFilter.frequency.setValueAtTime(2600, ctx.currentTime);
      const wetGain = ctx.createGain();
      wetGain.gain.setValueAtTime(0.22, ctx.currentTime);

      delayNode.connect(wetFilter);
      wetFilter.connect(feedback);
      feedback.connect(delayNode);
      wetFilter.connect(wetGain);
      wetGain.connect(warmFilter);
      this.echoInput = delayNode;

      // Pre-generate crisp white noise buffer for drums
      const bufferSize = ctx.sampleRate * 0.25;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }

    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'square',
    gainVal = 0.04,
    delay = 0,
    ignoreSfxGate = false,
    useEcho = false,
    vibratoDepth = 0
  ) {
    if (!ignoreSfxGate && !this.sfxEnabled) return;
    const ctx = this.getContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);

    if (vibratoDepth > 0) {
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      lfo.frequency.setValueAtTime(5.6, now);
      lfoGain.gain.setValueAtTime(vibratoDepth, now);
      lfo.connect(lfoGain);
      lfoGain.connect(osc.frequency);
      lfo.start(now);
      lfo.stop(now + duration);
    }

    gain.gain.setValueAtTime(0.0005, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0006, now + duration);

    osc.connect(gain);
    gain.connect(this.masterGain);
    if (useEcho && this.echoInput) {
      gain.connect(this.echoInput);
    }

    osc.start(now);
    osc.stop(now + duration);
  }

  private playKick() {
    const ctx = this.getContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, now);
    osc.frequency.exponentialRampToValueAtTime(44, now + 0.11);
    gain.gain.setValueAtTime(0.072, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.12);
  }

  private playSnare() {
    const ctx = this.getContext();
    if (!ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1950, now);
    filter.Q.setValueAtTime(1.1, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.026, now);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.085);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.09);
  }

  private playHiHat(accent = false) {
    const ctx = this.getContext();
    if (!ctx || !this.masterGain || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(7000, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(accent ? 0.015 : 0.009, now);
    gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.036);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.04);
  }

  setBossMode(isBoss: boolean) {
    if (this.isBossMode === isBoss) return;
    this.isBossMode = isBoss;
    if (this.bgmTimer !== null) {
      this.stopMusic();
      this.startMusic();
    }
  }

  // Updated Multi-Section 128-Step Anime Pixel Ultimate Soundtrack (Warm Lead + Fifth Harmony + Arp + Bass + Drums)
  startMusic() {
    if (!this.bgmEnabled || this.bgmTimer !== null || typeof window === 'undefined') return;

    // Fresh uplifting Anime Opening motif (Section A: Heroic Adventure, Section B: Soaring Ultimate Climax)
    const melody = [
      // Bar 1-2 (F#m -> D)
      739.99, 0, 880.0, 987.77, 1108.73, 0, 987.77, 880.0,
      739.99, 880.0, 987.77, 0, 1174.66, 1108.73, 987.77, 0,
      // Bar 3-4 (A -> E)
      880.0, 0, 987.77, 1108.73, 1318.51, 0, 1174.66, 1108.73,
      987.77, 880.0, 739.99, 0, 880.0, 0, 659.25, 0,
      // Bar 5-6 (Bm -> F#m)
      587.33, 659.25, 739.99, 0, 880.0, 739.99, 659.25, 587.33,
      554.37, 659.25, 880.0, 0, 987.77, 880.0, 739.99, 0,
      // Bar 7-8 (D -> C#7 turnaround)
      739.99, 880.0, 987.77, 0, 1174.66, 1108.73, 987.77, 880.0,
      830.61, 739.99, 659.25, 739.99, 830.61, 987.77, 830.61, 0,

      // Section B: Soaring Ultimate Chorus!
      1108.73, 0, 1318.51, 1479.98, 1661.22, 0, 1479.98, 1318.51,
      1174.66, 1318.51, 1479.98, 0, 1661.22, 0, 1479.98, 1318.51,
      1108.73, 0, 987.77, 880.0, 830.61, 880.0, 1108.73, 0,
      987.77, 880.0, 830.61, 739.99, 830.61, 880.0, 987.77, 0,

      // Bridge & Resolve
      1108.73, 1174.66, 1318.51, 1479.98, 1318.51, 1174.66, 1108.73, 987.77,
      880.0, 987.77, 1108.73, 0, 1174.66, 1108.73, 987.77, 880.0,
      739.99, 0, 880.0, 987.77, 1108.73, 0, 1318.51, 1479.98,
      1318.51, 1174.66, 1108.73, 987.77, 880.0, 0, 739.99, 0,
    ];

    const arpChords = [
      // F#m - D - A - E - Bm - F#m - D - C#7
      [185.0, 220.0, 277.18, 369.99],
      [146.83, 185.0, 220.0, 293.66],
      [220.0, 277.18, 329.63, 440.0],
      [164.81, 207.65, 246.94, 329.63],
      [123.47, 146.83, 185.0, 246.94],
      [185.0, 220.0, 277.18, 369.99],
      [146.83, 185.0, 220.0, 293.66],
      [138.59, 174.61, 207.65, 277.18],
    ];

    const bassRoots = [92.5, 73.42, 110.0, 82.41, 123.47, 92.5, 73.42, 69.3];

    const stepMs = this.isBossMode ? 136 : 154;

    this.bgmTimer = window.setInterval(() => {
      if (!this.bgmEnabled) return;
      const ctx = this.getContext();
      if (!ctx || ctx.state !== 'running') return;

      const idx = this.stepIndex % melody.length;
      const barIdx = Math.floor(idx / 8) % arpChords.length;
      const stepInBar = idx % 8;

      const mNote = melody[idx];
      const chord = arpChords[barIdx];
      const arpNote = chord[idx % chord.length];
      const rootBass = bassRoots[barIdx];

      // 1. Warm Dual-Layer Lead Synth + Chorus Harmony
      if (mNote > 0) {
        this.playTone(mNote, 0.17, 'triangle', 0.025, 0, true, true, 3.2);
        this.playTone(mNote, 0.14, 'square', 0.011, 0, true, false, 0);
        if (idx >= 64 || this.isBossMode) {
          this.playTone(mNote * 0.749, 0.15, 'sine', 0.011, 0, true, true, 0);
        }
      }

      // 2. Smooth Stereo Echo Arpeggio
      this.playTone(arpNote, 0.12, 'triangle', 0.015, 0, true, true, 0);

      // 3. Driving Octave Bass
      const bassFreq = stepInBar % 2 === 0 ? rootBass : rootBass * 2;
      this.playTone(bassFreq, 0.14, 'triangle', this.isBossMode ? 0.036 : 0.031, 0, true, false, 0);

      // 4. Balanced 16-bit Drum Kit
      if (stepInBar === 0 || stepInBar === 4 || (this.isBossMode && stepInBar === 6)) {
        this.playKick();
      }
      if (stepInBar === 2 || stepInBar === 6) {
        this.playSnare();
      }
      if (stepInBar % 2 === 1 || this.isBossMode) {
        this.playHiHat(stepInBar === 7);
      }

      this.stepIndex = (this.stepIndex + 1) % melody.length;
    }, stepMs);
  }

  stopMusic() {
    if (this.bgmTimer !== null) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  setBgmEnabled(val: boolean) {
    this.bgmEnabled = val;
    if (val) this.startMusic();
    else this.stopMusic();
  }

  click() {
    this.playTone(640, 0.036, 'triangle', 0.022);
  }

  // Pleasant crystal chime played when opening any menu or switching menu tabs
  menuOpen() {
    if (!this.canPlayThrottled('menuOpen', 45)) return;
    this.playTone(587.33, 0.075, 'triangle', 0.026, 0, false, true);
    this.playTone(880.0, 0.11, 'sine', 0.024, 0.038, false, true);
    this.playTone(1174.66, 0.12, 'triangle', 0.012, 0.068, false, true);
  }

  hit() {
    if (!this.canPlayThrottled('hit', 55)) return;
    this.playTone(195, 0.05, 'triangle', 0.013);
    this.playTone(130, 0.055, 'sine', 0.011, 0.016);
  }

  blaster() {
    if (!this.canPlayThrottled('blaster', 65)) return;
    this.playTone(720, 0.045, 'triangle', 0.013, 0, false, true);
    this.playTone(430, 0.065, 'sine', 0.011, 0.025);
  }

  crit() {
    if (!this.canPlayThrottled('crit', 75)) return;
    this.playTone(350, 0.055, 'triangle', 0.018);
    this.playTone(590, 0.08, 'triangle', 0.018, 0.025, false, true);
    this.playTone(880, 0.09, 'sine', 0.014, 0.05, false, true);
  }

  skill() {
    if (!this.canPlayThrottled('skill', 95)) return;
    this.playTone(392, 0.06, 'triangle', 0.018, 0, false, true);
    this.playTone(523.25, 0.07, 'triangle', 0.018, 0.045, false, true);
    this.playTone(783.99, 0.095, 'sine', 0.02, 0.09, false, true);
    this.playTone(1046.5, 0.12, 'triangle', 0.016, 0.13, false, true);
  }

  rouletteTick() {
    this.playTone(920, 0.024, 'triangle', 0.016);
  }

  purchase() {
    this.playTone(659.25, 0.06, 'triangle', 0.028, 0, false, true);
    this.playTone(987.77, 0.11, 'sine', 0.028, 0.055, false, true);
  }

  summon(highTier: boolean) {
    if (highTier) {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => {
        this.playTone(f, 0.13, 'triangle', 0.03, i * 0.07, false, true);
      });
    } else {
      [440, 554.37, 659.25].forEach((f, i) => {
        this.playTone(f, 0.1, 'triangle', 0.026, i * 0.06, false, true);
      });
    }
  }

  victory() {
    [523.25, 659.25, 783.99, 1046.5].forEach((n, idx) => {
      this.playTone(n, 0.11, 'triangle', 0.026, idx * 0.075, false, true);
    });
  }

  upgrade() {
    this.playTone(440, 0.065, 'triangle', 0.028, 0);
    this.playTone(659.25, 0.1, 'sine', 0.026, 0.055, false, true);
  }

  // Crisp, nostalgic 16-bit crystal studio chime for "Studio Pixel" black intro screen
  async studioChime(): Promise<boolean> {
    const ctx = this.getContext();
    if (!ctx) return false;
    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        return false;
      }
    }
    if (ctx.state !== 'running') return false;

    // Warm sub-bass studio foundation
    this.playTone(130.81, 1.05, 'triangle', 0.048, 0, true, false, 0);
    this.playTone(261.63, 0.85, 'sine', 0.032, 0.02, true, true, 0);

    // Crystal ascending arcade sparkle arpeggio (C5 -> E5 -> G5 -> B5 -> D6 -> G6)
    const notes = [523.25, 659.25, 783.99, 987.77, 1174.66, 1567.98];
    notes.forEach((freq, idx) => {
      const t = 0.04 + idx * 0.062;
      this.playTone(freq, 0.34, 'triangle', 0.04, t, true, true, 2.4);
      this.playTone(freq * 2, 0.22, 'sine', 0.016, t + 0.01, true, true, 0);
    });

    // Golden resolving shimmer tail
    this.playTone(1046.5, 0.72, 'triangle', 0.034, 0.44, true, true, 3.0);
    this.playTone(1318.51, 0.76, 'sine', 0.028, 0.46, true, true, 2.0);
    return true;
  }

  // Tight, balanced Serious Punch impact FX for enraged Saitama (softened so it doesn't overpower music)
  seriousPunch() {
    if (!this.sfxEnabled) return;
    if (!this.canPlayThrottled('seriousPunch', 120)) return;
    const ctx = this.getContext();
    if (!ctx || !this.masterGain) return;
    const now = ctx.currentTime;

    // Controlled deep sub-bass punch thump
    const subOsc = ctx.createOscillator();
    const subGain = ctx.createGain();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(125, now);
    subOsc.frequency.exponentialRampToValueAtTime(34, now + 0.24);
    subGain.gain.setValueAtTime(0.036, now);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
    subOsc.connect(subGain);
    subGain.connect(this.masterGain);
    subOsc.start(now);
    subOsc.stop(now + 0.27);

    // Subtle wind-pressure whoosh
    if (this.noiseBuffer) {
      const noise = ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(850, now);
      bp.Q.setValueAtTime(0.8, now);
      const nGain = ctx.createGain();
      nGain.gain.setValueAtTime(0.022, now);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
      noise.connect(bp);
      bp.connect(nGain);
      nGain.connect(this.masterGain);
      noise.start(now);
      noise.stop(now + 0.16);
    }

    // Crisp hero impact chime
    this.playTone(392, 0.075, 'triangle', 0.02, 0, false, true);
    this.playTone(783.99, 0.11, 'sine', 0.018, 0.025, false, true);
    this.playTone(1174.66, 0.18, 'triangle', 0.015, 0.055, false, true);
  }
}

export const sfx = new PixelSoundEngine();
