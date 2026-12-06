// audio.js — Efek suara sintetis WebAudio (tanpa file): pickup, penemuan,
// tabrakan, misi selesai, dan dengung mesin mengikuti throttle.
export class AudioFX {
  constructor() {
    this.ctx = null;
    this.hum = null;
    this.humGain = null;
    this.muted = false;
  }

  ensure() {
    if (this.ctx) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      const osc = this.ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = 52;
      const gain = this.ctx.createGain();
      gain.gain.value = 0;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 220;
      osc.connect(filter); filter.connect(gain); gain.connect(this.ctx.destination);
      osc.start();
      this.hum = osc; this.humGain = gain;
    } catch { this.ctx = null; }
  }

  setThrottle(v) {
    if (!this.ctx || !this.humGain) return;
    this.humGain.gain.setTargetAtTime(this.muted ? 0 : v * 0.05, this.ctx.currentTime, 0.1);
    if (this.hum) this.hum.frequency.setTargetAtTime(46 + v * 34, this.ctx.currentTime, 0.1);
  }

  tone(freq, dur, type = 'sine', gain = 0.12, when = 0) {
    if (!this.ctx || this.muted) return;
    try {
      const t0 = this.ctx.currentTime + when;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = type; o.frequency.value = freq;
      g.gain.setValueAtTime(gain, t0);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      o.connect(g); g.connect(this.ctx.destination);
      o.start(t0); o.stop(t0 + dur + 0.02);
    } catch { /* suara opsional */ }
  }

  pickup() { this.tone(880, 0.12); this.tone(1318, 0.18, 'sine', 0.1, 0.07); }
  discover() { [523, 659, 784].forEach((f, i) => this.tone(f, 0.22, 'triangle', 0.11, i * 0.09)); }
  damage() { this.tone(110, 0.25, 'sawtooth', 0.16); this.tone(82, 0.3, 'square', 0.08, 0.02); }
  complete() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.3, 'triangle', 0.12, i * 0.12)); }
  click() { this.tone(660, 0.06, 'square', 0.05); }
}
