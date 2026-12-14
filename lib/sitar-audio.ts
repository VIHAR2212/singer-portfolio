"use client";

import type { RagaNote } from "./stage-choreography";

export type SitarAudioStatus = "locked" | "active" | "muted";

/**
 * Realistic Indian Sitar synthesis engine built on Tone.js.
 * - Karplus-Strong plucked string modeling (round-robin pool of 4 Tone.PluckSynth voices)
 * - Subtle Jawari bridge harmonic warmth via gentle asymmetric waveshaping + warm resonant Tumba body filter
 * - Sympathetic Tarab octave shimmer (soft delayed octave resonance)
 * - Warm concert hall reverb
 * NEVER plays continuous looping music — strictly discrete plucks on scroll & hover.
 */
class SitarAudioEngine {
  private tone: typeof import("tone") | null = null;
  private mainVoices: any[] = [];
  private tarabVoices: any[] = [];
  private masterGain: any = null;
  private reverb: any = null;
  private jawariShaper: any = null;
  private jawariFilter: any = null;
  private jawariGain: any = null;
  private bodyFilter: any = null;
  private tarabGain: any = null;

  private mainVoiceCursor = 0;
  private tarabVoiceCursor = 0;
  private isInitialized = false;
  private isInitializing = false;
  private status: SitarAudioStatus = "locked";
  private lastPluckMs = 0;
  private pendingTarabTimers: number[] = [];

  getStatus(): SitarAudioStatus {
    return this.status;
  }

  private async initNodes() {
    if (this.isInitialized || this.isInitializing || typeof window === "undefined") {
      return;
    }
    this.isInitializing = true;

    try {
      const Tone = await import("tone");
      this.tone = Tone;

      // Master output gain (smooth ramp on mute/unmute)
      this.masterGain = new Tone.Gain(0.62).toDestination();

      // Warm Concert Hall Reverb (generates impulse in background without blocking first-click unlock)
      this.reverb = new Tone.Reverb({
        decay: 2.6,
        preDelay: 0.025,
        wet: 0.34,
      }).connect(this.masterGain);
      void this.reverb.generate().catch(() => {});

      // Warm wooden Tumba resonator EQ/Filter
      this.bodyFilter = new Tone.Filter({
        type: "peaking",
        frequency: 1150,
        Q: 1.4,
        gain: 3.5,
      }).connect(this.reverb);

      // Subtle Jawari curved bridge harmonic shimmer branch (parallel warm bloom)
      this.jawariGain = new Tone.Gain(0.18).connect(this.reverb);
      this.jawariFilter = new Tone.Filter({
        type: "bandpass",
        frequency: 1850,
        Q: 1.2,
      }).connect(this.jawariGain);

      // Gentle asymmetric soft-clipping curve emulating the curved bone Jawari bridge buzz
      this.jawariShaper = new Tone.WaveShaper((x: number) => {
        const k = 2.6;
        return Math.tanh(x * k + 0.16 * x * x) * 0.72;
      }, 512).connect(this.jawariFilter);

      // Pool of 4 Karplus-Strong PluckSynth voices for overlapping melodic ring
      this.mainVoices = Array.from({ length: 4 }, () => {
        const synth = new Tone.PluckSynth({
          attackNoise: 1.35,
          dampening: 3600,
          resonance: 0.968,
          release: 1.6,
        });
        synth.volume.value = -4;
        synth.connect(this.bodyFilter);
        synth.connect(this.jawariShaper);
        return synth;
      });

      // Sympathetic Tarab octave shimmer voices (delicate high shimmer ringing softly after pluck)
      this.tarabGain = new Tone.Gain(0.24).connect(this.reverb);
      this.tarabVoices = Array.from({ length: 2 }, () => {
        const synth = new Tone.PluckSynth({
          attackNoise: 0.75,
          dampening: 4800,
          resonance: 0.975,
          release: 1.9,
        });
        synth.volume.value = -11;
        synth.connect(this.tarabGain);
        return synth;
      });

      this.isInitialized = true;
    } catch {
      // Fail silently if browser blocks Web Audio in restricted environments
    } finally {
      this.isInitializing = false;
    }
  }

  async enable(): Promise<SitarAudioStatus> {
    if (typeof window === "undefined") return this.status;

    try {
      if (!this.tone) {
        this.tone = await import("tone");
      }
      await this.tone.start();
      if (!this.isInitialized) {
        await this.initNodes();
      }
      if (this.masterGain) {
        this.masterGain.gain.rampTo(0.62, 0.08);
      }
      this.status = "active";
    } catch {
      // Remain locked if AudioContext could not unlock
    }
    return this.status;
  }

  mute(): SitarAudioStatus {
    this.status = "muted";
    if (this.masterGain) {
      try {
        this.masterGain.gain.rampTo(0, 0.12);
      } catch {
        // ignore
      }
    }
    this.clearPendingTimers();
    return this.status;
  }

  async toggle(): Promise<SitarAudioStatus> {
    if (this.status === "active") {
      return this.mute();
    }
    return this.enable();
  }

  pluck(ragaNote: RagaNote, intensity = 1): boolean {
    if (this.status !== "active" || !this.isInitialized || !this.tone) {
      return false;
    }

    const nowMs = performance.now();
    // Gentle minimum spacing so chords stay musical and never clip
    if (nowMs - this.lastPluckMs < 55) {
      return false;
    }
    this.lastPluckMs = nowMs;

    try {
      const Tone = this.tone;
      const now = Tone.now() + 0.005;

      const voice = this.mainVoices[this.mainVoiceCursor];
      this.mainVoiceCursor = (this.mainVoiceCursor + 1) % this.mainVoices.length;

      if (voice) {
        const volOffset = Math.max(-8, Math.min(2, (intensity - 1) * 6));
        voice.volume.value = -4 + volOffset;
        voice.triggerAttack(ragaNote.note, now);
      }

      // Soft sympathetic Tarab octave resonance ~32ms later
      const timerId = window.setTimeout(() => {
        if (this.status !== "active" || !this.tone) return;
        const tarab = this.tarabVoices[this.tarabVoiceCursor];
        this.tarabVoiceCursor = (this.tarabVoiceCursor + 1) % this.tarabVoices.length;
        if (tarab) {
          try {
            tarab.triggerAttack(ragaNote.octaveNote, this.tone.now() + 0.005);
          } catch {
            // ignore scheduling overlaps
          }
        }
      }, 32);
      this.pendingTarabTimers.push(timerId);
      if (this.pendingTarabTimers.length > 12) {
        this.pendingTarabTimers.shift();
      }
      return true;
    } catch {
      return false;
    }
  }

  private clearPendingTimers() {
    for (const id of this.pendingTarabTimers) {
      window.clearTimeout(id);
    }
    this.pendingTarabTimers = [];
  }

  dispose() {
    this.clearPendingTimers();
    try {
      this.mainVoices.forEach((v) => v.dispose());
      this.tarabVoices.forEach((v) => v.dispose());
      this.jawariShaper?.dispose();
      this.jawariFilter?.dispose();
      this.jawariGain?.dispose();
      this.bodyFilter?.dispose();
      this.tarabGain?.dispose();
      this.reverb?.dispose();
      this.masterGain?.dispose();
    } catch {
      // ignore cleanup errors
    }
    this.mainVoices = [];
    this.tarabVoices = [];
    this.isInitialized = false;
  }
}

export const sitarAudio = new SitarAudioEngine();
