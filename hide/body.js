// 把鏡頭裡的人變成兩個數字：down（蹲多低，0–1）和 move（動多少，超過 1 算動了）。
const HEAD = [0, 7, 8], SHOULDER = [11, 12], WATCH = [0, 7, 8, 11, 12, 13, 14, 15, 16];
const LINES = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24]];
const SIZE = { '/hide/mp/vision.wasm': 14754812, '/hide/mp/pose.task': 5777746 };
let model = null, loading = null;

async function bytes(url, tell) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(url + ' ' + r.status);
  if (!r.body) { const b = new Uint8Array(await r.arrayBuffer()); tell(b.length); return b; }
  const out = [], reader = r.body.getReader();
  for (;;) { const { done, value } = await reader.read(); if (done) break; out.push(value); tell(value.length); }
  return new Uint8Array(await new Blob(out).arrayBuffer());
}

export class Body {
  static load(progress) {
    if (model) { progress(1); return Promise.resolve(model); }
    loading ||= (async () => {
      const total = Object.values(SIZE).reduce((a, b) => a + b); let got = 0;
      const tell = (n) => { got += n; Body.progress(Math.min(1, got / total)); };
      const [{ PoseLandmarker }, wasm, task] = await Promise.all([import('./mp/vision.js'), bytes('/hide/mp/vision.wasm', tell), bytes('/hide/mp/pose.task', tell)]);
      const url = URL.createObjectURL(new Blob([wasm], { type: 'application/wasm' }));
      const files = { wasmLoaderPath: '/hide/mp/loader.js', wasmBinaryPath: url };
      const make = (delegate) => PoseLandmarker.createFromOptions(files, { baseOptions: { modelAssetBuffer: task.slice(), delegate }, runningMode: 'VIDEO', numPoses: 1 });
      try { model = await make('GPU'); } catch { model = await make('CPU'); }
      URL.revokeObjectURL(url);
      return model;
    })().catch((e) => { loading = null; throw e; });
    Body.progress = progress;
    return loading;
  }
  constructor(video, mirror) {
    this.video = video; this.mirror = mirror; this.pen = mirror.getContext('2d');
    this.small = Object.assign(document.createElement('canvas'), { width: 48, height: 36 }).getContext('2d', { willReadFrequently: true });
    this.base = null; this.sum = { t: 0, y: 0, w: 0, n: 0 }; this.pts = null; this.gray = null;
    this.down = 0; this.move = 0; this.seen = false; this.at = 0; this.frame = -1; this.lost = 0;
  }
  async open(stream) { this.stream = stream; this.video.srcObject = stream; await this.video.play(); }
  close() { this.stream?.getTracks().forEach((t) => t.stop()); this.video.srcObject = null; this.closed = true; }

  read(now) {
    const v = this.video;
    if (model && !this.closed && v.readyState >= 2 && v.currentTime !== this.frame && now - this.at >= 45) {
      const dt = Math.min(0.3, (now - this.at) / 1000); this.at = now; this.frame = v.currentTime;
      const p = model.detectForVideo(v, now).landmarks[0];
      this.measure(p, v.videoWidth / v.videoHeight, dt);
      this.draw(p);
    }
    return this;
  }
  measure(p, ratio, dt) {
    const ok = (i) => p && (p[i].visibility ?? 1) > 0.5 && p[i].x > -0.02 && p[i].x < 1.02 && p[i].y > -0.02 && p[i].y < 1.02;
    this.seen = !!p && SHOULDER.every(ok) && ok(0);
    const frame = this.frameMove(dt);
    if (p && ok(0)) {
      const head = HEAD.reduce((a, i) => a + p[i].y, 0) / HEAD.length, sh = (p[11].y + p[12].y) / 2;
      const wide = Math.hypot((p[11].x - p[12].x) * ratio, p[11].y - p[12].y);
      this.now = { y: this.seen ? (head + sh) / 2 : head + (this.base ? this.base.gap : 0), w: wide, gap: (sh - head) / 2 };
      this.lost = 0;
      if (this.base) this.down = Math.min(1, Math.max(0, (this.now.y - this.base.y) / (this.base.w * 0.6)));
    } else {
      this.lost += dt;
      // 往下蹲到看不見了，也算蹲下；本來站著卻不見，就當作離開畫面
      if (this.base && this.down > 0.25) this.down = 1;
    }
    let speed = null;
    if (p) {
      // 貼著畫面邊緣的點是猜出來的，會自己抖，不算
      const inside = (i) => ok(i) && p[i].y < 0.94 && p[i].x > 0.03 && p[i].x < 0.97;
      const q = WATCH.map((i) => (inside(i) ? [p[i].x * ratio, p[i].y] : null));
      if (this.pts) {
        const k = 1 - Math.exp(-dt * 9), d = [];
        q.forEach((a, i) => {
          const b = this.pts[i]; if (!a || !b) { this.pts[i] = a; return; }
          const n = [b[0] + (a[0] - b[0]) * k, b[1] + (a[1] - b[1]) * k];
          d.push(Math.hypot(n[0] - b[0], n[1] - b[1]) / dt); this.pts[i] = n;
        });
        d.sort((a, b) => b - a);
        // 取動得最多的三個點，用肩寬換算，遠近都一樣
        if (d.length > 2) speed = (d[0] + d[1] + d[2]) / 3 / (this.base?.w || this.now?.w || 0.3) / 0.38;
      } else this.pts = q;
    } else this.pts = null;
    const raw = Math.min(3, speed ?? frame);
    this.move += (raw - this.move) * (1 - Math.exp(-dt * 6));
  }
  // 身體不在畫面裡時，改看整張畫面變了多少
  frameMove(dt) {
    this.small.drawImage(this.video, 0, 0, 48, 36);
    const d = this.small.getImageData(0, 0, 48, 36).data, g = new Float32Array(48 * 36); let n = 0;
    for (let i = 0; i < g.length; i++) { g[i] = d[i * 4] * 0.3 + d[i * 4 + 1] * 0.6 + d[i * 4 + 2] * 0.1; if (this.gray && Math.abs(g[i] - this.gray[i]) > 16) n++; }
    this.gray = g;
    return n / g.length / 0.04;
  }
  // 站好約 1.5 秒，記住原本的高度；中途離開或亂動就重來
  calibrate(dt) {
    if (!this.seen || !this.now) { this.sum = { t: 0, y: 0, w: 0, gap: 0, n: 0 }; return 0; }
    const s = this.sum; if (this.move > 2.5) { this.sum = { t: 0, y: 0, w: 0, gap: 0, n: 0 }; return 0; }
    s.t += dt; s.y += this.now.y; s.w += this.now.w; s.gap = (s.gap || 0) + this.now.gap; s.n++;
    if (s.t >= 1.5) this.base = { y: s.y / s.n, w: Math.max(0.08, s.w / s.n), gap: s.gap / s.n };
    return Math.min(1, s.t / 1.5);
  }
  draw(p) {
    const c = this.pen, W = this.mirror.width, H = this.mirror.height, v = this.video;
    c.save(); c.translate(W, 0); c.scale(-1, 1);
    const k = Math.max(W / v.videoWidth, H / v.videoHeight), w = v.videoWidth * k, h = v.videoHeight * k, x = (W - w) / 2, y = (H - h) / 2;
    c.filter = 'grayscale(1) brightness(.55)'; c.drawImage(v, x, y, w, h); c.filter = 'none';
    if (this.base) { const by = y + (this.base.y + this.base.w * 0.6 * 0.55) * h; c.fillStyle = '#ece6dc88'; c.fillRect(0, by, W, 2); }
    if (p) {
      c.strokeStyle = this.move > 1 ? '#ff7a5c' : '#f0b653'; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath();
      for (const [a, b] of LINES) if (p[a].visibility > 0.4 && p[b].visibility > 0.4) { c.moveTo(x + p[a].x * w, y + p[a].y * h); c.lineTo(x + p[b].x * w, y + p[b].y * h); }
      const r = Math.max(8, Math.abs(p[7].x - p[8].x) * w * 0.6); c.moveTo(x + p[0].x * w + r, y + p[0].y * h); c.arc(x + p[0].x * w, y + p[0].y * h, r, 0, 7); c.stroke();
    }
    c.restore();
  }
}
