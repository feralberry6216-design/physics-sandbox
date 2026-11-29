// audio.js — WebAudio synth sounds for Tumble Yard. No audio files, no network:
// every sound is an oscillator/noise burst built at run time.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.motorNodes = null;
  }

  ensure() {
    if (!this.ctx) {
      try {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch { this.ctx = null; }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  setMuted(m) { this.muted = m; if (m) this.stopMotor(); }

  tone(freq, dur, type = 'sine', vol = 0.15, slideTo = null) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    g.gain.setValueAtTime(vol, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + dur);
  }

  noise(dur, vol = 0.2, low = 400) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const f = ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = low;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    src.connect(f).connect(g).connect(ctx.destination);
    src.start();
  }

  click() { this.tone(660, 0.06, 'triangle', 0.12); }
  place() { this.tone(320, 0.09, 'triangle', 0.16, 520); }
  snap() { this.noise(0.12, 0.3, 900); this.tone(180, 0.1, 'square', 0.1, 90); }
  thud(mag = 0.5) { this.noise(0.1, 0.12 + mag * 0.2, 300); this.tone(90, 0.12, 'sine', 0.1 + mag * 0.15, 50); }
  boom() {
    this.noise(0.6, 0.5, 500);
    this.tone(70, 0.5, 'sine', 0.4, 30);
  }
  win() {
    [523, 659, 784, 1047].forEach((f, i) => {
      setTimeout(() => this.tone(f, 0.22, 'triangle', 0.18), i * 110);
    });
  }
  lose() { this.tone(330, 0.3, 'sawtooth', 0.1, 160); }

  startMotor() {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx || this.motorNodes) return;
    const o = ctx.createOscillator();
    o.type = 'sawtooth'; o.frequency.value = 70;
    const g = ctx.createGain(); g.gain.value = 0.04;
    const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 300;
    o.connect(f).connect(g).connect(ctx.destination);
    o.start();
    this.motorNodes = { o, g };
  }
  stopMotor() {
    if (!this.motorNodes) return;
    try { this.motorNodes.o.stop(); } catch { /* already stopped */ }
    this.motorNodes = null;
  }
}
