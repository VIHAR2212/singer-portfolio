"use client";

import type { RagaNote } from "./stage-choreography";

export type SitarAudioStatus = "locked" | "active" | "muted";

/**
 * Rich, clearly audible Indian Sitar synthesis engine combining:
 * 1. Synchronous native Web Audio API harmonic sitar voice (unlocked immediately inside
 *    the user's first click/pointerdown/touchstart/keydown callstack, never blocked by async imports):
 *    - Sawtooth/triangle harmonic-rich string core + Jawari bridge overtone buzz + warm Tumba body resonance
 *    - Sympathetic Tarab octave shimmer + stereo concert-hall echo/tail + master limiter
 * 2. Tone.js PluckSynth (Karplus-Strong plucked string layer) boosted to rich audible gain
 *    and unlocked via `Tone.start()` + `Tone.getContext().rawContext.resume()`.
 *
 * NEVER plays continuous looping music — strictly discrete melodic Raga Yaman plucks
 * on scroll through Section [01]+ and cursor glide across the 7 sitar strings.
 */
class SitarAudioEngine {
  // Native Web Audio API engine (synchronously unlockable on first trusted gesture)
  private nativeCtx: AudioContext | null = null;
  private nativeMasterGain: GainNode | null = null;
  private nativeCompressor: DynamicsCompressorNode | null = null;
  private nativeDelayL: DelayNode | null = null;
  private nativeDelayR: DelayNode | null = null;
  private nativeDelayFeedback: GainNode | null = null;
  private nativeWetGain: GainNode | null = null;
  private jawariCurve: Float32Array<ArrayBuffer> | null = null;

  // Tone.js Karplus-Strong layer
  private tone: typeof import("tone") | null = null;
  private toneVoices: any[] = [];
  private toneTarabVoices: any[] = [];
  private toneMasterGain: any = null;
  private toneBodyShelf: any = null;
  private toneJawariShaper: any = null;
  private toneJawariGain: any = null;
  private toneReverb: any = null;
  private toneTarabGain: any = null;

  private toneVoiceCursor = 0;
  private toneTarabCursor = 0;
  private toneInitialized = false;
  private toneInitializing = false;

  private status: SitarAudioStatus = "locked";
  private lastPluckMs = 0;
  private lastEngineUsed: "none" | "native" | "tone+native" = "none";
  private pendingTimers: number[] = [];

  getStatus(): SitarAudioStatus {
    return this.status;
  }

  getLastEngineUsed(): "none" | "native" | "tone+native" {
    return this.lastEngineUsed;
  }

  isRunning(): boolean {
    const nativeRunning = this.nativeCtx?.state === "running";
    const toneRawState = this.getToneRawContext()?.state;
    return Boolean(nativeRunning || toneRawState === "running");
  }

  private getToneRawContext(): AudioContext | null {
    if (!this.tone) return null;
    try {
      const ctx = this.tone.getContext();
      return (ctx?.rawContext as AudioContext) ?? null;
    } catch {
      return null;
    }
  }

  private buildJawariCurve(): Float32Array<ArrayBuffer> {
    if (this.jawariCurve) return this.jawariCurve;
    const samples = 512;
    const buffer = new ArrayBuffer(samples * Float32Array.BYTES_PER_ELEMENT);
    const curve = new Float32Array(buffer);
    for (let i = 0; i < samples; i++) {
      const x = (i * 2) / samples - 1;
      // Gentle asymmetric Jawari curved-bridge harmonic enrichment without harsh clipping
      curve[i] = Math.tanh(x * 2.35 + 0.24 * x * x) * 0.92;
    }
    this.jawariCurve = curve;
    return curve;
  }

  /**
   * Synchronously initializes the native Web Audio API graph inside a trusted gesture handler
   * so Chrome/Safari immediately transitions `AudioContext.state` to `"running"`.
   */
  private ensureNativeContext(): AudioContext | null {
    if (typeof window === "undefined") return null;

    if (!this.nativeCtx) {
      const AudioCtxCtor =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtxCtor) return null;

      try {
        const ctx = new AudioCtxCtor();
        this.nativeCtx = ctx;

        // Soft mastering limiter so overlapping melodic plucks stay rich & clear without distortion
        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -10;
        comp.knee.value = 14;
        comp.ratio.value = 3.5;
        comp.attack.value = 0.004;
        comp.release.value = 0.14;
        comp.connect(ctx.destination);
        this.nativeCompressor = comp;

        // Strong, comfortable concert-hall output level
        const master = ctx.createGain();
        master.gain.value = 0.88;
        master.connect(comp);
        this.nativeMasterGain = master;

        // Warm acoustic room ambience (subtle stereo echo tail)
        const wet = ctx.createGain();
        wet.gain.value = 0.28;
        wet.connect(master);
        this.nativeWetGain = wet;

        const delayL = ctx.createDelay(0.5);
        delayL.delayTime.value = 0.068;
        const delayR = ctx.createDelay(0.5);
        delayR.delayTime.value = 0.112;
        const fb = ctx.createGain();
        fb.gain.value = 0.34;

        const wetTone = ctx.createBiquadFilter();
        wetTone.type = "lowpass";
        wetTone.frequency.value = 3800;

        delayL.connect(delayR);
        delayR.connect(wetTone);
        wetTone.connect(fb);
        fb.connect(delayL);
        wetTone.connect(wet);
        delayL.connect(wet);

        this.nativeDelayL = delayL;
        this.nativeDelayR = delayR;
        this.nativeDelayFeedback = fb;
      } catch {
        return null;
      }
    }

    if (this.nativeCtx && this.nativeCtx.state === "suspended") {
      void this.nativeCtx.resume().catch(() => {});
    }

    return this.nativeCtx;
  }

  /**
   * Synchronously resumes both native AudioContext and Tone.js rawContext whenever
   * a user gesture, scroll pluck, or string hover occurs.
   */
  resumeContextsSync(): void {
    const native = this.ensureNativeContext();
    if (native && native.state === "suspended") {
      void native.resume().catch(() => {});
    }

    const toneRaw = this.getToneRawContext();
    if (toneRaw && toneRaw.state === "suspended") {
      void toneRaw.resume().catch(() => {});
    }
    if (this.tone) {
      void this.tone.start().catch(() => {});
    }
  }

  private async initToneNodes() {
    if (this.toneInitialized || this.toneInitializing || typeof window === "undefined") {
      return;
    }
    this.toneInitializing = true;

    try {
      const Tone = await import("tone");
      this.tone = Tone;

      // Boosted master gain so Tone.PluckSynth sings clearly at comfortable volume
      this.toneMasterGain = new Tone.Gain(1.35).toDestination();

      // Gentle concert hall reverb (mostly dry so plucks stay crisp, loud, and present)
      this.toneReverb = new Tone.Reverb({
        decay: 2.2,
        preDelay: 0.018,
        wet: 0.24,
      }).connect(this.toneMasterGain);
      void this.toneReverb.generate().catch(() => {});

      // Broad warm acoustic Tumba wooden resonator shelf (no narrow muffling bandpass!)
      this.toneBodyShelf = new Tone.Filter({
        type: "peaking",
        frequency: 980,
        Q: 0.85,
        gain: 5.5,
      }).connect(this.toneReverb);

      // Parallel Jawari harmonic warmth branch (wide open warm tone)
      this.toneJawariGain = new Tone.Gain(0.45).connect(this.toneReverb);
      this.toneJawariShaper = new Tone.WaveShaper((x: number) => {
        return Math.tanh(x * 2.8 + 0.22 * x * x) * 0.9;
      }, 512).connect(this.toneJawariGain);

      // Pool of 4 Karplus-Strong PluckSynth voices boosted for clear presence
      this.toneVoices = Array.from({ length: 4 }, () => {
        const synth = new Tone.PluckSynth({
          attackNoise: 1.8,
          dampening: 4600,
          resonance: 0.974,
          release: 1.8,
        });
        synth.volume.value = 4;
        synth.connect(this.toneBodyShelf);
        synth.connect(this.toneJawariShaper);
        return synth;
      });

      // Sympathetic Tarab octave shimmer voices
      this.toneTarabGain = new Tone.Gain(0.42).connect(this.toneReverb);
      this.toneTarabVoices = Array.from({ length: 2 }, () => {
        const synth = new Tone.PluckSynth({
          attackNoise: 1.0,
          dampening: 5400,
          resonance: 0.978,
          release: 2.0,
        });
        synth.volume.value = -3;
        synth.connect(this.toneTarabGain);
        return synth;
      });

      this.toneInitialized = true;
    } catch {
      // Native Web Audio fallback remains fully active
    } finally {
      this.toneInitializing = false;
    }
  }

  /**
   * Unlocks & resumes both native Web Audio API (synchronously inside user gesture!)
   * and Tone.js (`Tone.start()` + `Tone.getContext().rawContext.resume()`).
   */
  async enable(): Promise<SitarAudioStatus> {
    if (typeof window === "undefined") return this.status;

    // Step 1: Synchronously create & resume native AudioContext inside the trusted gesture turn
    const native = this.ensureNativeContext();
    if (native && this.nativeMasterGain) {
      try {
        this.nativeMasterGain.gain.setTargetAtTime(0.88, native.currentTime, 0.02);
      } catch {
        // ignore
      }
      if (native.state === "suspended") {
        try {
          await native.resume();
        } catch {
          // ignore if gesture expired
        }
      }
    }

    // Step 2: Initialize & resume Tone.js + its raw AudioContext
    try {
      if (!this.tone) {
        this.tone = await import("tone");
      }
      await this.tone.start();
      const rawCtx = this.getToneRawContext();
      if (rawCtx && rawCtx.state === "suspended") {
        await rawCtx.resume();
      }
      if (!this.toneInitialized) {
        await this.initToneNodes();
      }
      if (this.toneMasterGain) {
        this.toneMasterGain.gain.rampTo(1.35, 0.05);
      }
    } catch {
      // Native Web Audio engine still handles audible playback cleanly
    }

    if (this.isRunning() || this.nativeCtx || this.toneInitialized) {
      this.status = "active";
    }
    return this.status;
  }

  /**
   * Lightweight, lush, clearly audible native Web Audio API sitar pluck synthesizer.
   * Models a plucked metallic string with Jawari curved-bridge buzz, resonant Tumba wooden body,
   * pitch-envelope string micro-bend (meend onset), and sympathetic Tarab octave shimmer.
   */
  private playNativeSitarPluck(ragaNote: RagaNote, intensity: number): boolean {
    const ctx = this.ensureNativeContext();
    if (!ctx || !this.nativeMasterGain) return false;

    if (ctx.state === "suspended") {
      void ctx.resume().catch(() => {});
    }
    if (ctx.state !== "running") {
      return false;
    }

    try {
      const now = ctx.currentTime + 0.004;
      const freq = ragaNote.freqHz;
      const gainLevel = Math.max(0.22, Math.min(0.52, 0.36 * intensity));

      // Main voice envelope
      const voiceGain = ctx.createGain();
      voiceGain.gain.setValueAtTime(0.0001, now);
      voiceGain.gain.linearRampToValueAtTime(gainLevel, now + 0.008);
      voiceGain.gain.exponentialRampToValueAtTime(gainLevel * 0.42, now + 0.18);
      voiceGain.gain.exponentialRampToValueAtTime(0.0008, now + 2.15);

      // Dynamic lowpass sweep simulating bright metallic mezrab pluck settling into warm resonance
      const pluckFilter = ctx.createBiquadFilter();
      pluckFilter.type = "lowpass";
      pluckFilter.Q.value = 2.4;
      pluckFilter.frequency.setValueAtTime(Math.min(6800, freq * 18), now);
      pluckFilter.frequency.exponentialRampToValueAtTime(Math.max(900, freq * 5.2), now + 0.45);
      pluckFilter.frequency.exponentialRampToValueAtTime(Math.max(480, freq * 2.6), now + 2.0);

      // Broad warm Tumba body resonance peak
      const bodyEq = ctx.createBiquadFilter();
      bodyEq.type = "peaking";
      bodyEq.frequency.value = 960;
      bodyEq.Q.value = 0.9;
      bodyEq.gain.value = 5.0;

      // Subtle Jawari bridge harmonic richness
      const shaper = ctx.createWaveShaper();
      shaper.curve = this.buildJawariCurve();
      shaper.oversample = "2x";

      // Primary string oscillator (sawtooth for rich sitar odd+even harmonics) with gentle pitch attack
      const oscMain = ctx.createOscillator();
      oscMain.type = "sawtooth";
      oscMain.frequency.setValueAtTime(freq * 1.012, now);
      oscMain.frequency.exponentialRampToValueAtTime(freq, now + 0.045);

      // Slightly detuned sympathetic Joda unison/fifth overtone string
      const oscJoda = ctx.createOscillator();
      oscJoda.type = "triangle";
      oscJoda.frequency.setValueAtTime(freq * 2.0, now);
      oscJoda.detune.value = 4.5;

      const jodaGain = ctx.createGain();
      jodaGain.gain.setValueAtTime(0.42, now);
      jodaGain.gain.exponentialRampToValueAtTime(0.08, now + 1.2);

      // Crisp metallic mezrab plectrum transient (short bright harmonic click)
      const oscPick = ctx.createOscillator();
      oscPick.type = "triangle";
      oscPick.frequency.setValueAtTime(freq * 3.01, now);
      const pickGain = ctx.createGain();
      pickGain.gain.setValueAtTime(0.28 * intensity, now);
      pickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);

      oscMain.connect(shaper);
      oscJoda.connect(jodaGain);
      jodaGain.connect(shaper);
      oscPick.connect(pickGain);
      pickGain.connect(pluckFilter);

      shaper.connect(pluckFilter);
      pluckFilter.connect(bodyEq);
      bodyEq.connect(voiceGain);

      voiceGain.connect(this.nativeMasterGain);
      if (this.nativeDelayL) {
        voiceGain.connect(this.nativeDelayL);
      }

      oscMain.start(now);
      oscJoda.start(now);
      oscPick.start(now);
      oscMain.stop(now + 2.25);
      oscJoda.stop(now + 2.25);
      oscPick.stop(now + 0.08);

      // Sympathetic Tarab upper-octave shimmer (~34ms later)
      const tarabStart = now + 0.034;
      const oscTarab = ctx.createOscillator();
      oscTarab.type = "sine";
      oscTarab.frequency.setValueAtTime(freq * 2.0, tarabStart);
      oscTarab.detune.value = -3.0;

      const tarabGain = ctx.createGain();
      tarabGain.gain.setValueAtTime(0.0001, tarabStart);
      tarabGain.gain.linearRampToValueAtTime(gainLevel * 0.24, tarabStart + 0.03);
      tarabGain.gain.exponentialRampToValueAtTime(0.0005, tarabStart + 1.75);

      oscTarab.connect(tarabGain);
      tarabGain.connect(this.nativeMasterGain);
      if (this.nativeDelayR) {
        tarabGain.connect(this.nativeDelayR);
      }

      oscTarab.start(tarabStart);
      oscTarab.stop(tarabStart + 1.8);

      return true;
    } catch {
      return false;
    }
  }

  /**
   * Plucks the given Raga Yaman note with rich, clearly audible sitar resonance.
   * Always checks & resumes AudioContexts on the fly so audio never stays silently stuck.
   */
  pluck(ragaNote: RagaNote, intensity = 1): boolean {
    if (this.status === "muted" || typeof window === "undefined") {
      return false;
    }

    const nowMs = performance.now();
    if (nowMs - this.lastPluckMs < 55) {
      return false;
    }
    this.lastPluckMs = nowMs;

    // Proactively resume both AudioContexts inside scroll / string-hover pluck handlers
    this.resumeContextsSync();

    let tonePlayed = false;
    const toneRaw = this.getToneRawContext();
    if (this.tone && this.toneInitialized && toneRaw?.state === "running") {
      try {
        const Tone = this.tone;
        const now = Tone.now() + 0.004;
        const voice = this.toneVoices[this.toneVoiceCursor];
        this.toneVoiceCursor = (this.toneVoiceCursor + 1) % this.toneVoices.length;

        if (voice) {
          const volOffset = Math.max(-4, Math.min(4, (intensity - 1) * 6));
          voice.volume.value = 4 + volOffset;
          voice.triggerAttack(ragaNote.note, now);
          tonePlayed = true;
        }

        const timerId = window.setTimeout(() => {
          if (this.status === "muted" || !this.tone) return;
          const tarab = this.toneTarabVoices[this.toneTarabCursor];
          this.toneTarabCursor = (this.toneTarabCursor + 1) % this.toneTarabVoices.length;
          if (tarab) {
            try {
              tarab.triggerAttack(ragaNote.octaveNote, this.tone.now() + 0.005);
            } catch {
              // ignore scheduling overlaps
            }
          }
        }, 32);
        this.pendingTimers.push(timerId);
        if (this.pendingTimers.length > 12) {
          this.pendingTimers.shift();
        }
      } catch {
        tonePlayed = false;
      }
    } else if (!this.toneInitialized && !this.toneInitializing) {
      void this.initToneNodes();
    }

    // Layer rich native Web Audio sitar resonator (full level if standalone, warm body layer with Tone.js)
    const nativePlayed = this.playNativeSitarPluck(
      ragaNote,
      tonePlayed ? intensity * 0.72 : intensity * 1.05
    );

    if (tonePlayed || nativePlayed) {
      this.status = "active";
      this.lastEngineUsed = tonePlayed ? "tone+native" : "native";
      return true;
    }

    return false;
  }

  private clearPendingTimers() {
    for (const id of this.pendingTimers) {
      window.clearTimeout(id);
    }
    this.pendingTimers = [];
  }

  dispose() {
    this.clearPendingTimers();
    try {
      this.toneVoices.forEach((v) => v.dispose());
      this.toneTarabVoices.forEach((v) => v.dispose());
      this.toneJawariShaper?.dispose();
      this.toneJawariGain?.dispose();
      this.toneBodyShelf?.dispose();
      this.toneTarabGain?.dispose();
      this.toneReverb?.dispose();
      this.toneMasterGain?.dispose();
    } catch {
      // ignore
    }
    if (this.nativeCtx) {
      try {
        void this.nativeCtx.close();
      } catch {
        // ignore
      }
      this.nativeCtx = null;
    }
    this.nativeMasterGain = null;
    this.nativeCompressor = null;
    this.nativeDelayL = null;
    this.nativeDelayR = null;
    this.nativeDelayFeedback = null;
    this.nativeWetGain = null;
    this.toneVoices = [];
    this.toneTarabVoices = [];
    this.toneInitialized = false;
  }
}

export const sitarAudio = new SitarAudioEngine();
