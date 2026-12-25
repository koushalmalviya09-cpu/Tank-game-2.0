export class IronjawAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private unlocked = false;

  constructor() {
    try {
      this.muted = localStorage.getItem('ironjaw_muted') === '1';
    } catch {
      this.muted = false;
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    try {
      localStorage.setItem('ironjaw_muted', this.muted ? '1' : '0');
    } catch {
      // ignore storage errors
    }
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.78, this.ctx.currentTime, 0.05);
    }
    return this.muted;
  }

  unlock(): void {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    this.ctx = ctx;
    this.unlocked = true;

    const master = ctx.createGain();
    master.gain.value = this.muted ? 0 : 0.78;
    master.connect(ctx.destination);
    this.masterGain = master;

    // Shared white noise buffer for cannon blasts, ricochets, explosions
    const len = Math.floor(ctx.sampleRate * 1.6);
    const nb = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = nb.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = nb;

    // Heavy diesel tank engine rumble pitched by throttle
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 38;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 115;
    const g = ctx.createGain();
    g.gain.value = 0;
    osc.connect(filter);
    filter.connect(g);
    g.connect(master);
    osc.start();
    this.engineOsc = osc;
    this.engineGain = g;
  }

  updateEngine(speedNorm: number, active: boolean): void {
    if (!this.ctx || !this.engineOsc || !this.engineGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    this.engineOsc.frequency.setTargetAtTime(36 + speedNorm * 44, now, 0.09);
    this.engineGain.gain.setTargetAtTime(active ? 0.055 + speedNorm * 0.055 : 0, now, 0.14);
  }

  playCannon(overcharge = false): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    // Sub-bass thump
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(overcharge ? 155 : 135, now);
    osc.frequency.exponentialRampToValueAtTime(32, now + 0.32);
    const og = this.ctx.createGain();
    og.gain.setValueAtTime(overcharge ? 0.48 : 0.38, now);
    og.gain.exponentialRampToValueAtTime(0.0001, now + 0.38);
    osc.connect(og);
    og.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.4);

    // Filtered blast crackle
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(overcharge ? 2600 : 1900, now);
    filter.frequency.exponentialRampToValueAtTime(220, now + 0.42);
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.42, now);
    ng.gain.exponentialRampToValueAtTime(0.0001, now + 0.46);
    src.connect(filter);
    filter.connect(ng);
    ng.connect(this.masterGain);
    src.start(now);
    src.stop(now + 0.5);
  }

  playImpact(isArmor: boolean): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    if (isArmor) {
      // Crisp metallic ping + hit-marker click
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(980, now);
      osc.frequency.exponentialRampToValueAtTime(360, now + 0.12);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.15);
    } else {
      // Concrete dust thud
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 620;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.14, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
      src.connect(filter);
      filter.connect(g);
      g.connect(this.masterGain);
      src.start(now);
      src.stop(now + 0.2);
    }
  }

  playExplosion(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1400, now);
    filter.frequency.exponentialRampToValueAtTime(120, now + 0.9);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.48, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.95);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    src.stop(now + 1.0);
  }

  playRepair(): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 880].forEach((f, i) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = f;
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.001, now + i * 0.06);
      g.gain.exponentialRampToValueAtTime(0.14, now + i * 0.06 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.06 + 0.28);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now + i * 0.06);
      osc.stop(now + i * 0.06 + 0.3);
    });
  }

  playKillConfirm(): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    [659.25, 987.77].forEach((f, i) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = f;
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.18, now + i * 0.07);
      g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.07 + 0.26);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.28);
    });
  }

  playStreakChime(streak: number): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const notes = streak >= 4 ? [587.33, 783.99, 1046.5, 1318.5] : streak === 3 ? [587.33, 783.99, 1174.66] : [587.33, 880];
    notes.forEach((f, i) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = f;
      const g = this.ctx!.createGain();
      g.gain.setValueAtTime(0.16, now + i * 0.065);
      g.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.065 + 0.3);
      osc.connect(g);
      g.connect(this.masterGain!);
      osc.start(now + i * 0.065);
      osc.stop(now + i * 0.065 + 0.32);
    });
  }

  playTick(isGo: boolean): void {
    if (!this.ctx || !this.masterGain || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = isGo ? 880 : 440;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(isGo ? 0.2 : 0.12, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + (isGo ? 0.36 : 0.16));
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.4);
  }

  dispose(): void {
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
      this.unlocked = false;
    }
  }
}
