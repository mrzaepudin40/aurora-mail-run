// Synthesised sound: engine hum, wind rush, gate chimes, splash and a soft
// harbour-bell arpeggio. No audio files — everything is WebAudio oscillators
// and filtered noise, started only after the pilot's first interaction.

export class SoundDeck {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engine = null;
    this.wind = null;
  }

  ensure() {
    if (this.ctx || typeof window === 'undefined') return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.startEngine();
    this.startWind();
  }

  startEngine() {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.value = 72;
    const sub = ctx.createOscillator();
    sub.type = 'triangle';
    sub.frequency.value = 36;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    const gain = ctx.createGain();
    gain.gain.value = 0.0;
    osc.connect(filter); sub.connect(filter); filter.connect(gain); gain.connect(this.master);
    osc.start(); sub.start();
    this.engine = { osc, sub, filter, gain };
  }

  startWind() {
    const ctx = this.ctx;
    const length = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let last = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      last = (last + 0.03 * white) / 1.03;
      data[i] = last * 3.2;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer; source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass'; filter.frequency.value = 620; filter.Q.value = 0.6;
    const gain = ctx.createGain(); gain.gain.value = 0;
    source.connect(filter); filter.connect(gain); gain.connect(this.master);
    source.start();
    this.wind = { filter, gain };
  }

  update(throttle, speed, flying) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const rpm = 58 + throttle * 96;
    this.engine.osc.frequency.setTargetAtTime(rpm, t, 0.08);
    this.engine.sub.frequency.setTargetAtTime(rpm / 2, t, 0.08);
    this.engine.filter.frequency.setTargetAtTime(320 + throttle * 760, t, 0.1);
    this.engine.gain.gain.setTargetAtTime(flying ? 0.045 + throttle * 0.05 : 0, t, 0.12);
    this.wind.gain.gain.setTargetAtTime(flying ? Math.min(0.16, speed * 0.0016) : 0, t, 0.2);
    this.wind.filter.frequency.setTargetAtTime(420 + speed * 9, t, 0.2);
  }

  tone(freq, when, duration, type = 'sine', volume = 0.16) {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type; osc.frequency.value = freq;
    const start = ctx.currentTime + when;
    gain.gain.setValueAtTime(0, start);
    gain.gain.linearRampToValueAtTime(volume, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(gain); gain.connect(this.master);
    osc.start(start); osc.stop(start + duration + 0.05);
  }

  gateChime(centre) {
    this.tone(centre ? 1318 : 1046, 0, 0.5, 'sine', 0.18);
    this.tone(centre ? 1975 : 1568, 0.07, 0.55, 'sine', 0.12);
    if (centre) this.tone(2637, 0.14, 0.6, 'sine', 0.09);
  }

  dropWhistle() {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1500, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(420, ctx.currentTime + 0.9);
    gain.gain.setValueAtTime(0.07, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.95);
    osc.connect(gain); gain.connect(this.master);
    osc.start(); osc.stop(ctx.currentTime + 1);
  }

  splash() {
    this.tone(180, 0, 0.35, 'triangle', 0.14);
    this.tone(120, 0.05, 0.45, 'triangle', 0.11);
  }

  warning() { this.tone(880, 0, 0.16, 'square', 0.05); this.tone(880, 0.22, 0.16, 'square', 0.05); }

  fanfare() {
    [523, 659, 784, 1046, 784, 1046].forEach((f, i) => this.tone(f, i * 0.13, 0.7, 'triangle', 0.16));
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }
}
