// 《無望》官網鏡頭試玩：蹲下躲光，再保持不動。
// 影像只進 PoseLandmarker（本機 WebAssembly），不寫檔、不傳出。
import { Body } from './body.js';
import { Sound } from './sound.js';

const $ = (id) => document.getElementById(id);
const T = JSON.parse($('text').textContent);   // 中英文的字都寫在各自的頁面裡
const stage = $('stage'), sound = new Sound();
const set = (k, v) => stage.style.setProperty('--' + k, v);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));

const DUCK = 0.55;      // 蹲到幾成算躲好
const PASS = 5.2;       // 光掃過一次的秒數
const STILL = 8;        // 要靜止的秒數
const s = { step: 'intro', t: 0, down: 0, fear: 0, beam: 0, bx: -30, by: 46, lit: 0, tries: 0, from: '' };
let body = null;        // 鏡頭模式才有
let key = { down: false, move: 0 };
let raf = 0, last = 0;

function show(id) { const box = $('say'); box.hidden = !id; if (id) box.replaceChildren($(id).content.cloneNode(true)); }
function step(name) {
  s.step = name; s.t = 0;
  if (name === 'stand') show('t-stand');
  if (name === 'pass') { show('t-down'); s.bx = -30; s.by = 44; }
  if (name === 'still') { show('t-still'); s.from = ''; }
  if (name === 'seen') {
    show('t-seen'); s.tries++;
    $('hint').textContent = s.from === 'stand' ? T.hitStand : T.hitMove;
    sound.hit();
  }
  if (name === 'end') finish();
}

function finish() {
  show(null);
  const cam = !!body;
  closeCamera();
  $('hold').hidden = true;
  $('end').hidden = false;
  $('tries').textContent = s.tries ? T.tries.replace('{n}', s.tries) : T.clean;
  $('other').textContent = cam ? T.useKeys : T.useCamera;
  $('other').onclick = () => { $('end').hidden = true; cam ? startKeys() : startCamera(); };
  $('again').onclick = () => { $('end').hidden = true; cam ? startCamera() : startKeys(); };
  $('again').focus({ preventScroll: true });
}

function tick(now) {
  raf = requestAnimationFrame(tick);
  const dt = Math.min(0.1, (now - last) / 1000 || 0); last = now;
  let down, move, seen = true;
  if (body) {
    let r;
    try { r = body.read(now); } catch (e) { console.error(e); quit(T.broken); return; }
    down = r.down; move = r.move; seen = r.seen; }
  else { down = key.down ? 1 : 0; key.move = Math.max(0, key.move - dt * 2.5); move = key.move; }
  s.t += dt;
  s.down += (down - s.down) * clamp(dt * 9);

  let beam = 0, fear = 0, lit = 0;
  if (s.step === 'stand') {
    const p = body ? body.calibrate(dt) : clamp(s.t / 1.6);
    $('fill').style.width = p * 100 + '%';
    if (body) $('hint').textContent = seen ? T.calm : T.backUp;
    if (p >= 1) step('pass');
  } else if (s.step === 'pass') {
    // 前 1.6 秒留給人反應，再讓光掃進來
    const p = clamp((s.t - 1.6) / PASS);
    s.bx = -30 + p * 160; s.by = 42 - s.down * 14 + Math.sin(p * 9) * 3; beam = p > 0 ? 1 : 0;
    fear = 0.25 + 0.35 * Math.sin(p * Math.PI);
    if (s.bx > 38 && s.bx < 66 && s.down < DUCK) { s.from = 'stand'; step('seen'); }
    else if (p >= 1) { step('still'); s.quiet = 0; s.alarm = 0; }
  } else if (s.step === 'still') {
    const back = clamp(s.t / 1.8);          // 光折回來，停在你頭上
    if (s.t > 2.2) {
      s.alarm = clamp(s.alarm + (move > 1 ? dt * 0.9 * Math.min(1.8, move) : -dt * 0.7));
      s.quiet += move > 1 ? 0 : dt;
    }
    const aim = 62 - 12 * s.alarm;
    s.bx = back < 1 ? 130 - (130 - aim) * (1 - (1 - back) ** 3) : s.bx + (aim + Math.sin(s.t * 1.3) * 5 * (1 - s.alarm) - s.bx) * clamp(dt * 4);
    s.by = 28 + s.alarm * 10; beam = 1;
    fear = 0.45 + 0.5 * s.alarm;
    if (s.t > 1.4 && s.down < DUCK - 0.12) { s.from = 'stand'; step('seen'); }
    else if (s.alarm >= 1) { s.from = 'move'; step('seen'); }
    else if (s.quiet >= STILL - 2.2) step('leave');
  } else if (s.step === 'leave') {
    show(null); s.bx += dt * 45; beam = clamp(1 - s.t / 1.8); fear = 0.4 * beam;
    if (s.t > 2.2) step('end');
  } else if (s.step === 'seen') {
    s.bx += (50 - s.bx) * clamp(dt * 5); beam = 1; fear = 0.3;
    lit = 0.34 * Math.sin(clamp(s.t / 2.6) * Math.PI);  // 慢慢亮起再退掉，不閃
    if (s.t > 3) step('pass');
  }
  s.beam += (beam - s.beam) * clamp(dt * 6);
  s.fear += (fear - s.fear) * clamp(dt * 4);
  s.lit = lit;
  set('down', s.down.toFixed(3)); set('bx', s.bx.toFixed(1) + '%'); set('by', s.by.toFixed(1) + '%');
  set('beam', s.beam.toFixed(3)); set('fear', s.fear.toFixed(3)); set('lit', s.lit.toFixed(3));
  sound.update(dt, s.fear, s.step === 'pass' || s.step === 'leave' ? clamp(1 - Math.abs(s.bx - 50) / 110) : 0);
}
function run() { sound.start(); s.tries = 0; s.fear = s.beam = s.lit = s.down = 0; last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(tick); step('stand'); }

// ---- 鍵盤與觸控 ----
function startKeys() { $('intro').hidden = true; $('hold').hidden = false; key = { down: false, move: 0 }; run(); $('hint').textContent = T.keysHint; }
const typing = () => !body && s.step !== 'intro' && s.step !== 'end';
addEventListener('keydown', (e) => { if (!typing() || e.repeat || e.metaKey || e.ctrlKey) return; if (e.code === 'KeyC') key.down = true; else if (e.key !== 'Tab') key.move = 1.6; });
addEventListener('keyup', (e) => { if (e.code === 'KeyC') key.down = false; });
addEventListener('blur', () => { key.down = false; });
$('hold').addEventListener('pointerdown', (e) => { key.down = true; e.currentTarget.setPointerCapture(e.pointerId); });
for (const n of ['pointerup', 'pointercancel']) $('hold').addEventListener(n, () => { key.down = false; });
$('hold').addEventListener('contextmenu', (e) => e.preventDefault());
addEventListener('pointermove', (e) => { if (typing()) key.move = Math.min(2, key.move + Math.hypot(e.movementX || 0, e.movementY || 0) / (e.pointerType === 'mouse' ? 60 : 120)); });

// ---- 鏡頭 ----
function fail(text) { $('load').hidden = true; $('err').textContent = text; $('err').hidden = false; $('intro').hidden = false; $('go').disabled = false; }
const reasons = { NotAllowedError: T.denied, NotFoundError: T.missing, NotReadableError: T.inUse };
async function startCamera() {
  $('intro').hidden = false; $('err').hidden = true; $('go').disabled = true;
  // 辨識要用 WebGL；沒有就不必開鏡頭
  if (!document.createElement('canvas').getContext('webgl2')) { fail(T.noWebgl); return; }
  let stream;
  try {
    if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error(), { name: 'NotAllowedError' });
    stream = await navigator.mediaDevices.getUserMedia({ video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' }, audio: false });
  } catch (e) { fail(reasons[e.name] || T.other); return; }
  $('cam').hidden = false;
  const b = new Body($('video'), $('mirror'));
  body = b;
  try {
    await b.open(stream);
    $('load').hidden = false;
    await Body.load((p) => { $('loadbar').style.width = p * 100 + '%'; $('loadtext').textContent = p < 1 ? T.loading.replace('{n}', Math.round(p * 100)) : T.ready; });
  } catch (e) { console.error(e); closeCamera(); fail(T.noModel); return; }
  if (body !== b) return;                   // 載入途中就關掉鏡頭
  $('load').hidden = true; $('intro').hidden = true; $('go').disabled = false;
  stream.getVideoTracks()[0].addEventListener('ended', () => { if (body === b) quit(T.ended); });
  run();
}
function closeCamera() { if (body) body.close(); body = null; $('cam').hidden = true; }
function quit(text) { cancelAnimationFrame(raf); sound.stop(); closeCamera(); show(null); s.step = 'intro'; for (const k of ['down', 'beam', 'fear', 'lit']) set(k, 0); $('load').hidden = true; $('go').disabled = false; $('intro').hidden = false; $('err').hidden = true; if (text) fail(text); }

$('go').onclick = startCamera;
$('keys').onclick = () => { if (!body) startKeys(); else { quit(); startKeys(); } };
$('off').onclick = () => quit();
$('mute').onclick = (e) => { const m = sound.toggle(); e.currentTarget.textContent = m ? T.unmute : T.mute; e.currentTarget.setAttribute('aria-pressed', m); };
addEventListener('pagehide', closeCamera);
document.addEventListener('visibilitychange', () => { if (document.hidden && body && s.step !== 'intro') quit(T.hidden); });
