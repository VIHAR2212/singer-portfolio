"use client";

import { KOTO_MANDOLIN_SCALE, type RagaNote } from "./stage-choreography";

export type SitarAudioStatus = "locked" | "active" | "muted";

/**
 * Ultra-lightweight native Web Audio API Japanese Koto / Mandolin acoustic synthesizer
 * (zero Tone.js / zero heavy convolution buffers) engineered for 4GB RAM smartphones & desktop:
 *
 * 1. Scroll & Hover Crystalline Koto / Mandolin Plucks (D4, E4, F4, A4, Bb4, D5, E5, F5, A5):
 *    - Pure `sine` fundamental with subtle Japanese Koto bridge pitch bloom (1.006x -> 1.0x over 0.09s)
 *    - Gentle octave `triangle` harmonic sparkle (2x frequency) for bright mandolin shimmer
 *    - Warm wooden paulownia soundboard lowpass `BiquadFilter`
 *    - Zero harsh sawtooth waves, zero distortion shapers, zero dark bass drone.
 *
 * 2. Gentle Koto / Mandolin Harmonic Accompaniment (toggled by the center One UI equalizer pill):
 *    - Soft, serene higher-octave Hirajoshi arpeggio plucks cycling gently in the background.
 */
class SitarAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;

  // Gentle Koto / Mandolin accompaniment scheduler state
  private accompanimentTimer: number | null = null;
  private accompanimentStep = 0;
  private accompanimentActive = false;

  private status: SitarAudioStatus = "locked";
  private lastPluckMs = 0;
  private lastEngineUsed: "none" | "native" = "none";

  getStatus(): SitarAudioStatus {
    return this.status;
  }

  getLastEngineUsed(): "none" | "native" {
    return this.lastEngineUsed;
  }

  isTanpuraPlaying(): boolean {
    return this.accompanimentActive;
  }

  isKotoAccompanimentPlaying(): boolean {
    return this.accompanimentActive;
  }

  isRunning(): boolean {
    return this.ctx?.state === "running";
  }

  /**
   * Synchronously creates & resumes a single shared native AudioContext.
   */
  private ensureContext(): AudioContext | null {
    if (typeof window === "undefined") return null;

    if (!this.ctx) {
      const AudioCtxCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtxCtor) return null;

      try {
        const ctx = new AudioCtxCtor();
        this.ctx = ctx;

        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -12;
        comp.knee.value = 16;
        comp.ratio.value = 2.6;
        comp.attack.value = 0.005;
        comp.release.value = 0.16;
        comp.connect(ctx.destination);
        this.compressor = comp;

        const master = ctx.createGain();
        master.gain.value = 0.88;
        master.connect(comp);
        this.masterGain = master;
      } catch {
        return null;
      }
    }

    if (this.ctx.state === "suspended") {
      void this.ctx.resume().catch(() => {});
    }

    return this.ctx;
  }

  /**
   * Synchronously resumes the native AudioContext inside user gestures, scroll, or hover handlers.
   */
  resumeContextsSync(): void {
    const ctx = this.ensureContext();
    if (ctx && ctx.state === "suspended") {
      void ctx.resume().catch(() => {});
    }
  }

  async enable(): Promise<SitarAudioStatus> {
    if (typeof window === "undefined") return this.status;

    const ctx = this.ensureContext();
    if (ctx && this.masterGain) {
      try {
        this.masterGain.gain.setTargetAtTime(0.88, ctx.currentTime, 0.02);
      } catch {
        // ignore
      }
      if (ctx.state === "suspended") {
        try {
          await ctx.resume();
        } catch {
          // ignore if gesture expired
        }
      }
    }

    if (this.isRunning() || this.ctx) {
      this.status = "active";
    }
    return this.status;
  }

  /**
   * Synthesizes a single bright, sweet Japanese Koto / Mandolin note at `freqHz`:
   * - Pure `sine` fundamental with 1.006x -> 1.0x bridge pitch bloom over 0.09s
   * - Gentle `2x` octave `triangle` harmonic sparkle
   * - Warm wooden soundboard lowpass `BiquadFilter` (zero sawtooth waves)
   */
  private triggerKotoVoice(freqHz: number, gainLevel: number, decaySec = 1.65): boolean {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return false;
    if (ctx.state === "suspended") {
      void ctx.resume().catch(() => {});
    }
    if (ctx.state !== "running") {
      return false;
    }

    try {
      const now = ctx.currentTime + 0.004;
      const safeFreq = Math.max(260, Math.min(1800, freqHz));

      // Warm paulownia wooden soundboard lowpass BiquadFilter
      const soundboardFilter = ctx.createBiquadFilter();
      soundboardFilter.type = "lowpass";
      soundboardFilter.Q.value = 0.85;
      soundboardFilter.frequency.setValueAtTime(Math.min(7200, safeFreq * 11), now);
      soundboardFilter.frequency.exponentialRampToValueAtTime(
        Math.max(1500, safeFreq * 3.6),
        now + 0.55
      );

      // Voice master acoustic envelope (crisp ivory-plectrum attack -> sweet singing decay)
      const voiceGain = ctx.createGain();
      voiceGain.gain.setValueAtTime(0.0001, now);
      voiceGain.gain.linearRampToValueAtTime(gainLevel, now + 0.006);
      voiceGain.gain.exponentialRampToValueAtTime(gainLevel * 0.42, now + 0.22);
      voiceGain.gain.exponentialRampToValueAtTime(0.0006, now + decaySec);

      // 1. Pure `sine` fundamental with subtle Japanese Koto bridge pitch bloom (1.006x -> 1.0x over 0.09s)
      const oscFundamental = ctx.createOscillator();
      oscFundamental.type = "sine";
      oscFundamental.frequency.setValueAtTime(safeFreq * 1.006, now);
      oscFundamental.frequency.exponentialRampToValueAtTime(safeFreq, now + 0.09);

      const fundamentalGain = ctx.createGain();
      fundamentalGain.gain.setValueAtTime(0.84, now);

      // 2. Gentle octave `triangle` harmonic sparkle (2x frequency, subtle mandolin double-course warmth)
      const oscSparkle = ctx.createOscillator();
      oscSparkle.type = "triangle";
      oscSparkle.frequency.setValueAtTime(safeFreq * 2.0 * 1.006, now);
      oscSparkle.frequency.exponentialRampToValueAtTime(safeFreq * 2.0, now + 0.09);
      oscSparkle.detune.setValueAtTime(1.8, now);

      const sparkleGain = ctx.createGain();
      sparkleGain.gain.setValueAtTime(0.24, now);
      sparkleGain.gain.exponentialRampToValueAtTime(0.025, now + Math.min(0.75, decaySec * 0.5));

      // 3. Delicate crystalline chime tail (3x sine, whisper-soft)
      const oscChime = ctx.createOscillator();
      oscChime.type = "sine";
      oscChime.frequency.setValueAtTime(safeFreq * 3.0, now);

      const chimeGain = ctx.createGain();
      chimeGain.gain.setValueAtTime(0.05, now);
      chimeGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.22);

      oscFundamental.connect(fundamentalGain);
      oscSparkle.connect(sparkleGain);
      oscChime.connect(chimeGain);

      fundamentalGain.connect(soundboardFilter);
      sparkleGain.connect(soundboardFilter);
      chimeGain.connect(soundboardFilter);

      soundboardFilter.connect(voiceGain);
      voiceGain.connect(this.masterGain);

      const stopTime = now + decaySec + 0.06;
      oscFundamental.start(now);
      oscSparkle.start(now);
      oscChime.start(now);

      oscFundamental.stop(stopTime);
      oscSparkle.stop(stopTime);
      oscChime.stop(now + 0.28);

      this.status = "active";
      this.lastEngineUsed = "native";
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Plucks a bright, sweet Japanese Koto / Mandolin note on scroll or string hover.
   */
  pluck(note: RagaNote, intensity = 1): boolean {
    if (this.status === "muted" || typeof window === "undefined") {
      return false;
    }

    const nowMs = performance.now();
    if (nowMs - this.lastPluckMs < 55) {
      return false;
    }
    this.lastPluckMs = nowMs;

    const gainLevel = Math.max(0.18, Math.min(0.42, 0.3 * intensity));
    return this.triggerKotoVoice(note.freqHz, gainLevel, 1.65);
  }

  /**
   * Starts a serene, crystalline Japanese Koto / Mandolin harmonic accompaniment motif
   * (D4, A4, D5, E5, F5, A5, E5, A4) with zero dark bass drone or sawtooth oscillators.
   */
  startKotoAccompaniment(): boolean {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return false;
    if (ctx.state === "suspended") {
      void ctx.resume().catch(() => {});
    }

    this.stopKotoAccompaniment();
    this.accompanimentActive = true;
    this.accompanimentStep = 0;
    this.status = "active";

    // Serene higher-octave Hirajoshi Koto / Mandolin arpeggio sequence
    const motifIndices = [0, 3, 5, 6, 7, 8, 6, 3] as const;

    const playNextNote = () => {
      if (!this.accompanimentActive) return;
      if (typeof document !== "undefined" && document.hidden) {
        this.accompanimentTimer = window.setTimeout(playNextNote, 1200);
        return;
      }

      const scaleIdx = motifIndices[this.accompanimentStep % motifIndices.length];
      const note = KOTO_MANDOLIN_SCALE[scaleIdx] || KOTO_MANDOLIN_SCALE[0];
      this.accompanimentStep += 1;

      // Gentle crystalline voice with airy 2.1s sustain
      this.triggerKotoVoice(note.freqHz, 0.14, 2.1);

      const nextDelayMs = this.accompanimentStep % 4 === 0 ? 1550 : 1080;
      this.accompanimentTimer = window.setTimeout(playNextNote, nextDelayMs);
    };

    // Play the opening crystalline chord (D4 + A4) gently right away
    this.triggerKotoVoice(KOTO_MANDOLIN_SCALE[0].freqHz, 0.14, 2.1);
    window.setTimeout(() => {
      if (this.accompanimentActive) {
        this.triggerKotoVoice(KOTO_MANDOLIN_SCALE[3].freqHz, 0.11, 2.0);
      }
    }, 180);

    this.accompanimentStep = 2;
    this.accompanimentTimer = window.setTimeout(playNextNote, 1150);
    return true;
  }

  stopKotoAccompaniment(): void {
    this.accompanimentActive = false;
    if (this.accompanimentTimer !== null) {
      window.clearTimeout(this.accompanimentTimer);
      this.accompanimentTimer = null;
    }
  }

  /** Alias kept for compatibility with existing callers */
  startTanpura(_baseFreqHz?: number): boolean {
    return this.startKotoAccompaniment();
  }

  /** Alias kept for compatibility with existing callers */
  stopTanpura(): void {
    this.stopKotoAccompaniment();
  }

  dispose() {
    this.stopKotoAccompaniment();
    if (this.ctx) {
      try {
        void this.ctx.close();
      } catch {
        // ignore
      }
      this.ctx = null;
    }
    this.masterGain = null;
    this.compressor = null;
  }
}

export const sitarAudio = new SitarAudioEngine();
