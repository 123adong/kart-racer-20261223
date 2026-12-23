// Synthesized WebAudio for Turbo Tides Kart Club — no audio files.
// Engine hum tracks speed; everything else is short oscillator/noise blips.
export class Sound {
  constructor() {
    this.ctx = null; this.muted = false; this.engine = null; this.engineGain = null;
  }
  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain(); this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
    } catch { this.ctx = null; }
  }
  tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.master); o.start(t); o.stop(t + dur + 0.05);
  }
  noise(dur, vol = 0.15, freq = 900, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay;
    const len = Math.max(1, (dur * this.ctx.sampleRate) | 0);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource(); src.buffer = buf;
    const f = this.ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 0.8;
    const g = this.ctx.createGain(); g.gain.value = vol;
    src.connect(f).connect(g).connect(this.master); src.start(t);
  }
  click() { this.tone(660, 0.07, 'triangle', 0.12, 880); }
  count(final) { this.tone(final ? 880 : 440, final ? 0.5 : 0.22, 'square', 0.14); if (final) this.tone(1320, 0.5, 'triangle', 0.12, null, 0.02); }
  pickup() { [880, 1174, 1568].forEach((f, i) => this.tone(f, 0.14, 'triangle', 0.16, null, i * 0.06)); }
  coin() { this.tone(1568, 0.09, 'sine', 0.14); this.tone(2093, 0.18, 'sine', 0.14, null, 0.07); }
  boost() { this.noise(0.55, 0.22, 1400); this.tone(220, 0.5, 'sawtooth', 0.08, 880); }
  shield() { this.tone(523, 0.35, 'sine', 0.16, 1046); }
  drop() { this.tone(500, 0.18, 'triangle', 0.14, 240); }
  spin() { this.tone(900, 0.55, 'triangle', 0.18, 180); this.noise(0.4, 0.12, 700); }
  bump() { this.noise(0.12, 0.2, 300); this.tone(120, 0.12, 'sine', 0.2, 70); }
  lap() { [659, 880, 1046].forEach((f, i) => this.tone(f, 0.2, 'triangle', 0.16, null, i * 0.09)); }
  fanfare() {
    [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) =>
      this.tone(f, i === 6 ? 0.8 : 0.22, 'triangle', 0.2, null, i * 0.16));
    this.noise(0.8, 0.06, 3000, 0.3);
  }
  setEngine(on, speedRatio, boosting) {
    if (!this.ctx) return;
    if (on && !this.engine) {
      this.engine = this.ctx.createOscillator(); this.engine.type = 'sawtooth';
      const f = this.ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 700;
      this.engineGain = this.ctx.createGain(); this.engineGain.gain.value = 0;
      this.engine.connect(f).connect(this.engineGain).connect(this.master);
      this.engine.start();
    }
    if (this.engine) {
      const t = this.ctx.currentTime;
      const target = (on && !this.muted) ? 0.028 + speedRatio * 0.03 : 0;
      this.engineGain.gain.setTargetAtTime(target, t, 0.08);
      this.engine.frequency.setTargetAtTime(55 + speedRatio * 165 + (boosting ? 45 : 0), t, 0.06);
    }
  }
  toggleMute() { this.muted = !this.muted; if (this.muted) this.setEngine(false, 0, false); return this.muted; }
}
