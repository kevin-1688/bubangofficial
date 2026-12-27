// BǑ-BĀNG 首頁：Steam 與抖內連結，以及六段場景的換幕動態（GSAP）
(() => {
// 商店頁公開後，把網址填進 STEAM_URL，中英文首頁的按鈕就會一起出現。
// 只接受 https://store.steampowered.com/app/<App ID>，留空就完全不顯示。
const STEAM_URL = '';
if (/^https:\/\/store\.steampowered\.com\/app\/\d+/.test(STEAM_URL)) {
  document.querySelectorAll('[data-steam-slot]').forEach((slot) => {
    const link = Object.assign(document.createElement('a'), { href: STEAM_URL, className: 'steam', target: '_blank', rel: 'noopener' });
    link.textContent = document.documentElement.lang === 'en' ? 'Wishlist on Steam' : '在 Steam 加入願望清單';
    slot.replaceWith(link);
  });
}

// 抖內頁開好後，把網址填進 DONATE_URL，中英文首頁的支持區塊、選單和頁尾連結就會一起出現。
// 只接受 https:// 開頭的網址，留空就完全不顯示。
const DONATE_URL = '';
if (/^https:\/\/[^\s/]+\.[^\s/]+/.test(DONATE_URL)) {
  document.querySelectorAll('[data-donate-slot]').forEach((slot) => {
    const link = Object.assign(document.createElement('a'), { href: DONATE_URL, className: 'tip', target: '_blank', rel: 'noopener' });
    link.textContent = document.documentElement.lang === 'en' ? 'Leave a tip' : '抖內支持';
    slot.replaceWith(link);
  });
  document.querySelectorAll('[data-donate]').forEach((el) => { el.hidden = false; });
}

const { gsap, ScrollTrigger } = window;
if (!gsap || !ScrollTrigger) return;          // 動態載不到，頁面照樣可以讀
gsap.registerPlugin(ScrollTrigger);
const root = document.getElementById('root'), still = matchMedia('(prefers-reduced-motion: reduce)');
let mode, view, width, ctx, off, wait;

// 視窗太矮或開啟「減少動態」時，保持靜態、照常捲動
function sync() {
  const h = innerHeight, w = root.offsetWidth, next = still.matches || h < 480 ? 'still' : 'run';
  // 手機網址列收合只會差幾十 px，不必重來
  if (next === mode && (next === 'still' || (w === width && Math.abs(h - view) < 120))) return;
  stop();
  mode = next; view = h; width = w;
  if (mode === 'still') return;
  root.style.setProperty('--scene', h + 'px');
  root.classList.add('run');
  const at = [...root.querySelectorAll('.scene')].findIndex((el) => '#' + el.id === location.hash);
  if (at > 0) window.scrollTo(0, at * h);
  ctx = gsap.context(() => move(h, w > 860), root);
  document.fonts?.ready.then(() => ScrollTrigger.refresh());
}
function stop() {
  off?.(); ctx?.revert(); off = ctx = null;
  root.classList.remove('run'); root.style.removeProperty('--scene');
}

function move(H, wide) {
  const all = (s, el = root) => gsap.utils.toArray(el.querySelectorAll(s));
  const scenes = all('.scene'), last = scenes.length - 1;
  const top = () => window.scrollY;
  const cut = { opacity: 0, x: -90, y: 50, rotation: -7, duration: 0.55, ease: 'power4.out', stagger: 0.03 };

  // 進場：每一幕停好之後各演一次。鏡頭越往後越慢，馬場町完全不動，只剩霧。
  const shots = [
    null,
    [{ scale: 1.12, xPercent: -5 }, { xPercent: 3, duration: 7 }],
    [{ scale: 1, transformOrigin: '40% 45%' }, { scale: 1.1, duration: 8 }],
    [{ scale: 1.08, yPercent: 3 }, { yPercent: -2, duration: 9 }],
    [{ scale: 1.05, xPercent: 2 }, { xPercent: -1, duration: 12 }],
    null,
  ];
  const plays = scenes.map((el, i) => {
    const tl = gsap.timeline({ paused: true });
    if (i === 0) {
      tl.set('.night', { opacity: 1, '--r': 0 })
        .to('.night', { '--r': 7, duration: 0.5, ease: 'power2.out' }, 0.25)
        .to('.night', { '--r': 4, duration: 0.25, ease: 'none' })
        .to('.night', { '--r': 130, duration: 2.4, ease: 'power2.inOut' })
        .set('.night', { opacity: 0 })
        .from(all('h1 path'), cut, wide ? 1.2 : 0.3)
        .from('.herotext p, .herotext .fact', { opacity: 0, duration: 0.9, ease: 'power1.out' }, wide ? 2.3 : 1.3);
      return tl;
    }
    tl.from(all('.place path', el), cut, 0).from(all('.say', el), { opacity: 0, duration: 0.7, ease: 'power1.out', stagger: 0.12 }, 0.35);
    if (shots[i]) tl.fromTo(all('.print img', el), shots[i][0], { ...shots[i][1], ease: 'power1.out' }, 0);
    if (i === 2) tl.fromTo(all('.fog', el), { opacity: 0.95 }, { opacity: 0, duration: 4.5, ease: 'power1.inOut' }, 0);
    if (i === 5) tl.fromTo(all('.fog', el), { opacity: 0 }, { opacity: 0.6, duration: 9, ease: 'power1.inOut' }, 1.2);
    return tl;
  });

  // 換幕：下一幕從下面滑上來蓋住，前一幕慢半拍往上退、變暗
  scenes.slice(0, -1).forEach((el, i) => gsap.timeline({ scrollTrigger: { start: i * H, end: (i + 1) * H, scrub: true } })
    .to(all('.inner', el), { y: -H * 0.18, ease: 'none' }, 0)
    .fromTo(all('.shade', el), { opacity: 0 }, { opacity: 0.6, ease: 'none' }, 0));

  let now = -1, busy = null, quiet = 0, seen = 0, size = 0, dir = 1, before = top(), idle = 0, touch = null;
  const show = (i) => { if (i === now) return; now = i; if (plays[i]) plays[i].restart(); };
  const go = (i) => {
    i = Math.max(0, Math.min(last, i));
    const at = { y: top() };
    if (busy) busy.kill();
    busy = gsap.to(at, {
      y: i * H, duration: 1.05, ease: 'power3.inOut',
      onUpdate: () => window.scrollTo(0, at.y),
      onComplete: () => { window.scrollTo(0, i * H); busy = null; quiet = 1; },
    });
  };
  const near = () => Math.round(top() / H);
  // 六段之內由我們換幕；停在最後一段再往下，就交還一般捲動
  const ours = (d) => (d > 0 ? top() < last * H - 2 : top() <= last * H + 2 && top() > 2);

  const wheel = (e) => {
    if (e.ctrlKey || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    const t = e.timeStamp, d = e.deltaY * (e.deltaMode === 1 ? 18 : e.deltaMode === 2 ? H : 1);
    // 觸控板放手後的慣性不算新的一次滑動
    const fresh = t - seen > 160 || (Math.abs(d) > 24 && Math.abs(d) > size * 1.5);
    seen = t; size = Math.abs(d);
    if (busy) { e.preventDefault(); return; }
    if (quiet) { if (!fresh) { e.preventDefault(); return; } quiet = 0; }
    if (!ours(d)) return;
    e.preventDefault();
    if (Math.abs(d) > 2) go(d > 0 ? Math.floor(top() / H + 0.02) + 1 : Math.ceil(top() / H - 0.02) - 1);
  };
  const down = (e) => { touch = e.touches.length === 1 ? { y: e.touches[0].clientY, x: e.touches[0].clientX, mine: null } : null; };
  const drag = (e) => {
    if (!touch || e.touches.length !== 1) return;
    const d = touch.y - e.touches[0].clientY, x = touch.x - e.touches[0].clientX;
    if (touch.mine === null) { if (Math.abs(d) < 3 || Math.abs(x) > Math.abs(d)) return; touch.mine = !!busy || ours(d); }
    if (!touch.mine) return;
    if (e.cancelable) e.preventDefault();
    if (Math.abs(d) > 36 && !touch.done && !busy) { touch.done = true; go(near() + (d > 0 ? 1 : -1)); }
  };
  // 鍵盤、捲軸、Tab 走到別幕：停下來後自動對齊
  const scroll = () => {
    const y = top();
    if (Math.abs(y - before) > 0.5) dir = y > before ? 1 : -1;
    before = y;
    show(Math.min(last, near()));
    clearTimeout(idle);
    if (!busy) idle = setTimeout(() => {
      const p = top() / H;
      if (busy || touch || p >= last || Math.abs(p - Math.round(p)) < 0.01) return;
      go(dir > 0 ? Math.ceil(p) : Math.floor(p));
    }, 160);
  };
  const up = () => { touch = null; scroll(); };
  const click = (e) => {
    const a = e.target.closest('[data-go]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault(); go(+a.dataset.go);
  };
  const on = [[window, 'wheel', wheel], [window, 'touchstart', down], [window, 'touchmove', drag], [window, 'touchend', up], [window, 'touchcancel', up], [window, 'scroll', scroll], [root, 'click', click]];
  on.forEach(([el, k, f]) => el.addEventListener(k, f, { passive: false }));
  off = () => { on.forEach(([el, k, f]) => el.removeEventListener(k, f)); clearTimeout(idle); if (busy) busy.kill(); };
  // 還沒到的幕先收在第一格，已經在看的那一幕直接開演
  plays.forEach((tl, i) => { if (i) tl.progress(1).progress(0); });
  show(Math.min(last, near()));

  // 六段之後：提問一個字一個字浮出來
  gsap.fromTo(all('#question path'), { opacity: 0.08 }, { opacity: 1, ease: 'none', stagger: 0.5, scrollTrigger: { trigger: '#question h2', start: 'top 82%', end: 'bottom 45%', scrub: true } });
  // 操作表：每一列都滑進來，只有「不要動」不動
  gsap.from(all('.key').slice(0, -1), { x: wide ? 80 : 40, opacity: 0, duration: 0.6, ease: 'power3.out', stagger: 0.09, scrollTrigger: { trigger: '.key', start: 'top 80%' } });
}

const check = () => { clearTimeout(wait); wait = setTimeout(sync, 150); };
addEventListener('resize', check);
still.addEventListener('change', check);
sync();
})();
