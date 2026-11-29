// audio.js — synthesised WebAudio SFX, no audio files. A thunk for a beam
// snapping, a thud for a landing, a pop for a balloon, a rising whine for a
// rocket. All generated in code so the game stays a handful of files.

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.enabled = false;
  }

  ensure() {
    if (!this.ctx) {
      try {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        this.enabled = true;
      } catch { this.enabled = false; }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
    return this.enabled;
  }

  tone(freq, dur, type = 'sine', vol = 0.12, slideTo = null) {
    if (!this.enabled || this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain); gain.connect(this.ctx.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  }

  noise(dur, vol = 0.15, lowpass = 1200) {
    if (!this.enabled || this.muted || !this.ctx) return;
    const t = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = lowpass;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter); filter.connect(gain); gain.connect(this.ctx.destination);
    src.start(t);
  }

  crack() { this.noise(0.09, 0.2, 3000); this.tone(180, 0.08, 'square', 0.06, 60); }
  thud(mag = 1) { this.tone(90, 0.18, 'sine', Math.min(0.25, 0.08 * mag), 40); this.noise(0.12, 0.1, 500); }
  pop() { this.tone(500, 0.12, 'sine', 0.12, 1200); }
  click() { this.tone(700, 0.05, 'square', 0.05); }
  win() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => this.tone(f, 0.22, 'triangle', 0.12), i * 110)); }
  boom() { this.noise(0.6, 0.3, 900); this.tone(60, 0.5, 'sine', 0.25, 30); }
}
