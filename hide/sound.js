// 心跳和腳步聲都用 Web Audio 現場合成，沒有音檔。
export class Sound {
  start() {
    try {
      this.ctx ||= new (window.AudioContext || window.webkitAudioContext)();
      this.ctx.resume();
      if (!this.out) { this.out = this.ctx.createGain(); this.out.connect(this.ctx.destination); this.out.gain.value = this.muted ? 0 : 0.8; }
      if (!this.noise) { this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate * 0.2, this.ctx.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3; }
    } catch { this.ctx = null; }
    this.beat = 0.3; this.foot = 0.2;
  }
  stop() { this.ctx?.suspend(); }
  toggle() { this.muted = !this.muted; if (this.out) this.out.gain.value = this.muted ? 0 : 0.8; return this.muted; }
  thump(f, v, at = 0) {
    const c = this.ctx, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * 0.6, t + 0.14);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
    o.connect(g).connect(this.out); o.start(t); o.stop(t + 0.22);
  }
  hit() { if (this.ctx) this.thump(46, 0.9); }
  update(dt, fear, near) {
    if (!this.ctx) return;
    if ((this.beat -= dt) <= 0) { this.beat = 1.15 - 0.6 * fear; if (fear > 0.08) { this.thump(62, 0.15 + 0.6 * fear); this.thump(52, 0.1 + 0.4 * fear, 0.17); } }
    if ((this.foot -= dt) <= 0) {
      this.foot = 0.58;
      if (near > 0.05) { const n = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain(); n.buffer = this.noise; f.type = 'lowpass'; f.frequency.value = 320 + 900 * near; g.gain.value = 0.5 * near; n.connect(f).connect(g).connect(this.out); n.start(); }
    }
  }
}
