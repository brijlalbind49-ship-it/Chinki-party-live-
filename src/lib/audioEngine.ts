import type { DjTrackId } from '../types';

class PartyAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private step = 0;
  private isPlaying = false;
  private trackId: DjTrackId = 'dholak';
  private bpm = 112;
  private volume = 0.65;
  private speakerEnabled = true;

  public setSpeakerEnabled(enabled: boolean): void {
    this.speakerEnabled = enabled;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.speakerEnabled ? this.volume * 0.45 : 0,
        this.ctx.currentTime,
        0.03
      );
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume * 0.45;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public sync(options: { isPlaying: boolean; trackId: DjTrackId; bpm: number; volume: number }): void {
    this.trackId = options.trackId;
    this.bpm = Math.max(68, Math.min(140, options.bpm));
    this.volume = Math.max(0, Math.min(1, options.volume));

    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.speakerEnabled ? this.volume * 0.45 : 0,
        this.ctx.currentTime,
        0.04
      );
    }

    if (options.isPlaying && !this.isPlaying) {
      this.isPlaying = true;
      this.ensureContext();
      this.scheduleNext();
    } else if (!options.isPlaying && this.isPlaying) {
      this.stop();
    }
  }

  public stop(): void {
    this.isPlaying = false;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }

  private scheduleNext(): void {
    if (!this.isPlaying) return;
    const stepMs = (60 / this.bpm / 4) * 1000;
    this.playStep(this.step % 16);
    this.step += 1;
    this.timer = setTimeout(() => this.scheduleNext(), stepMs);
  }

  private playStep(step: number): void {
    const ctx = this.ctx;
    const out = this.masterGain;
    if (!ctx || !out || ctx.state !== 'running') return;
    const now = ctx.currentTime;

    if (this.trackId === 'dholak') {
      // Warm festive dholak-inspired bass & slap rhythm
      if (step === 0 || step === 6 || step === 8 || step === 14) {
        this.kick(ctx, out, now, step === 0 ? 115 : 96, 0.22, 0.75);
      }
      if (step === 3 || step === 4 || step === 11 || step === 12) {
        this.tom(ctx, out, now, step % 2 === 0 ? 290 : 350, 0.12, 0.38);
      }
      if (step % 2 === 0) {
        this.shaker(ctx, out, now, step % 4 === 0 ? 0.1 : 0.06);
      }
      if (step === 0) this.chord(ctx, out, now, [220, 277.18, 329.63], 0.9, 0.08);
      if (step === 8) this.chord(ctx, out, now, [196, 246.94, 293.66], 0.9, 0.08);
      return;
    }

    if (this.trackId === 'lofi') {
      if (step === 0 || step === 10) this.kick(ctx, out, now, 78, 0.24, 0.55);
      if (step === 4 || step === 12) this.snare(ctx, out, now, 0.16);
      if (step % 2 === 0) this.shaker(ctx, out, now, 0.045);
      if (step === 0) this.chord(ctx, out, now, [261.63, 329.63, 392, 493.88], 1.8, 0.09);
      if (step === 8) this.chord(ctx, out, now, [220, 261.63, 329.63, 392], 1.8, 0.09);
      return;
    }

    if (this.trackId === 'house') {
      if (step % 4 === 0) this.kick(ctx, out, now, 118, 0.2, 0.8);
      if (step === 4 || step === 12) this.snare(ctx, out, now, 0.22);
      if (step % 4 === 2) this.shaker(ctx, out, now, 0.14);
      const bassNotes = [110, 0, 110, 130.81, 0, 110, 146.83, 0, 98, 0, 98, 123.47, 0, 98, 130.81, 0];
      const note = bassNotes[step];
      if (note > 0) this.bass(ctx, out, now, note, 0.18, 0.25);
      return;
    }

    // Acoustic pluck arpeggio
    const pattern = [196, 246.94, 293.66, 392, 329.63, 293.66, 246.94, 293.66, 220, 261.63, 329.63, 392, 329.63, 261.63, 220, 261.63];
    this.pluck(ctx, out, now, pattern[step], 0.42, step % 4 === 0 ? 0.22 : 0.14);
    if (step === 0 || step === 8) this.kick(ctx, out, now, 88, 0.16, 0.28);
  }

  public playSfx(sfxId: 'applause' | 'airhorn' | 'chime' | 'sparkle'): void {
    if (!this.speakerEnabled) return;
    const ctx = this.ensureContext();
    const out = this.masterGain;
    if (!ctx || !out) return;
    const now = ctx.currentTime;

    if (sfxId === 'chime') {
      [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
        this.pluck(ctx, out, now + idx * 0.08, freq, 0.55, 0.25);
      });
      return;
    }

    if (sfxId === 'sparkle') {
      [880, 1174.66, 1318.5, 1760].forEach((freq, idx) => {
        this.pluck(ctx, out, now + idx * 0.055, freq, 0.35, 0.18);
      });
      return;
    }

    if (sfxId === 'airhorn') {
      [415, 523.25, 622.25].forEach((freq) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.97, now + 0.42);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.14, now + 0.03);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 1800;
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(out);
        osc.start(now);
        osc.stop(now + 0.46);
      });
      return;
    }

    // Applause burst
    for (let i = 0; i < 8; i++) {
      this.shaker(ctx, out, now + i * 0.075, 0.16);
    }
  }

  private kick(ctx: AudioContext, out: AudioNode, t: number, freq: number, dur: number, amp: number): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(36, t + dur);
    gain.gain.setValueAtTime(amp, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(out);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private tom(ctx: AudioContext, out: AudioNode, t: number, freq: number, dur: number, amp: number): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.58, t + dur);
    gain.gain.setValueAtTime(amp, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(out);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private bass(ctx: AudioContext, out: AudioNode, t: number, freq: number, dur: number, amp: number): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(freq, t);
    filter.type = 'lowpass';
    filter.frequency.value = 340;
    gain.gain.setValueAtTime(amp, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private pluck(ctx: AudioContext, out: AudioNode, t: number, freq: number, dur: number, amp: number): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(amp, t + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(out);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private chord(ctx: AudioContext, out: AudioNode, t: number, freqs: number[], dur: number, amp: number): void {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    filter.connect(out);
    freqs.forEach((f) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(amp, t + 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain);
      gain.connect(filter);
      osc.start(t);
      osc.stop(t + dur + 0.05);
    });
  }

  private snare(ctx: AudioContext, out: AudioNode, t: number, amp: number): void {
    const bufferSize = Math.floor(ctx.sampleRate * 0.12);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 900;
    const gain = ctx.createGain();
    gain.gain.value = amp;
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    noise.start(t);
  }

  private shaker(ctx: AudioContext, out: AudioNode, t: number, amp: number): void {
    const bufferSize = Math.floor(ctx.sampleRate * 0.045);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 5200;
    const gain = ctx.createGain();
    gain.gain.value = amp;
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    noise.start(t);
  }
}

export const partyAudio = new PartyAudioEngine();
