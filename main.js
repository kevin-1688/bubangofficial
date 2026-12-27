// ── BǑ-BĀNG 無望 — main.js v4 (Security Hardened) ──

// ── 1. SCROLL REVEAL ──
const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach(e => {
    if (e.isIntersecting) {
      e.target.classList.add('visible');
      revealObserver.unobserve(e.target);
    }
  });
}, { threshold: 0.08, rootMargin: '0px 0px -40px 0px' });
document.querySelectorAll('.reveal').forEach(el => revealObserver.observe(el));

// ── 2. MOBILE MENU ──
const burger = document.getElementById('nav-burger');
const mobileMenu = document.getElementById('mobile-menu');

function closeMenu() {
  burger.classList.remove('open');
  burger.setAttribute('aria-expanded', 'false');
  mobileMenu.classList.remove('open');
  mobileMenu.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
}
function openMenu() {
  burger.classList.add('open');
  burger.setAttribute('aria-expanded', 'true');
  mobileMenu.classList.add('open');
  mobileMenu.setAttribute('aria-hidden', 'false');
  document.body.style.overflow = 'hidden';
}
if (burger) {
  burger.addEventListener('click', () =>
    burger.classList.contains('open') ? closeMenu() : openMenu()
  );
}
document.querySelectorAll('.mobile-link').forEach(l => l.addEventListener('click', closeMenu));
document.addEventListener('keydown', e => { if (e.key === 'Escape') closeMenu(); });

// ── 3. NAV SCROLL SHRINK ──
const nav = document.getElementById('main-nav');
window.addEventListener('scroll', () => {
  if (!nav) return;
  const compact = window.scrollY > 60;
  nav.style.background = compact ? 'rgba(17,17,24,0.98)' : '';
  nav.style.borderBottomColor = compact ? 'rgba(196,98,45,0.2)' : '';
}, { passive: true });

// ── 4. HERO TYPEWRITER on tagline ──
function typewriter(el, text, speed = 38) {
  // Safe: uses createTextNode only, no innerHTML
  el.textContent = '';
  const cursor = document.createElement('span');
  cursor.className = 'typewriter-cursor';
  el.appendChild(cursor);
  let i = 0;
  const interval = setInterval(() => {
    if (i < text.length) {
      el.insertBefore(document.createTextNode(text[i]), cursor);
      i++;
    } else {
      clearInterval(interval);
      setTimeout(() => { cursor.style.display = 'none'; }, 2000);
    }
  }, speed);
}

const taglineEl = document.querySelector('.hero-tagline');
if (taglineEl && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const taglineText = taglineEl.textContent.trim();
  setTimeout(() => typewriter(taglineEl, taglineText, 32), 2000);
}

// ── 5. CANVAS PARTICLE SYSTEM (ember sparks) ──
const canvas = document.getElementById('particles');
if (canvas) {
  const ctx = canvas.getContext('2d');
  let W, H, particles = [];
  let rafId = null;
  let heroVisible = true;

  function resize() {
    W = canvas.width = canvas.offsetWidth;
    H = canvas.height = canvas.offsetHeight;
  }
  resize();
  window.addEventListener('resize', resize, { passive: true });

  class Particle {
    constructor() { this.reset(); }
    reset() {
      this.x = Math.random() * W;
      this.y = H + Math.random() * 20;
      this.vx = (Math.random() - 0.5) * 0.4;
      this.vy = -(Math.random() * 0.8 + 0.3);
      this.life = 1;
      this.decay = Math.random() * 0.004 + 0.002;
      this.size = Math.random() * 1.5 + 0.5;
      const hue = 20 + Math.random() * 20;
      this.color = `hsla(${hue}, 80%, 55%,`;
    }
    update() {
      this.x += this.vx;
      this.y += this.vy;
      this.life -= this.decay;
      if (this.life <= 0 || this.y < -10) this.reset();
    }
    draw() {
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
      ctx.fillStyle = this.color + this.life * 0.6 + ')';
      ctx.fill();
    }
  }

  const COUNT = window.innerWidth < 640 ? 30 : 60;
  for (let i = 0; i < COUNT; i++) {
    const p = new Particle();
    p.y = Math.random() * H;
    particles.push(p);
  }

  // FIX: RAF fully stops when hero not visible (was still looping before)
  function loop() {
    if (!heroVisible) return;
    ctx.clearRect(0, 0, W, H);
    particles.forEach(p => { p.update(); p.draw(); });
    rafId = requestAnimationFrame(loop);
  }

  new IntersectionObserver(entries => {
    heroVisible = entries[0].isIntersecting;
    if (heroVisible && !rafId) {
      rafId = requestAnimationFrame(loop);
    } else if (!heroVisible) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
  }, { threshold: 0 }).observe(document.getElementById('hero'));

  rafId = requestAnimationFrame(loop);
}

// ── 6. SF BAR ANIMATION (RAF, only when visible) ──
const barFills = document.querySelectorAll('.sf-bar-fill');
let tick = 0, sfRaf;

function animateBars() {
  tick += 0.018;
  barFills.forEach((bar, i) => {
    const base = i === 0 ? 65 : 38;
    const wave = Math.sin(tick + i * 1.6) * 9;
    bar.style.width = Math.max(8, base + wave) + '%';
  });
  sfRaf = requestAnimationFrame(animateBars);
}

const sfSection = document.getElementById('sf-system');
if (sfSection && barFills.length) {
  new IntersectionObserver(entries => {
    if (entries[0].isIntersecting) { sfRaf = requestAnimationFrame(animateBars); }
    else { cancelAnimationFrame(sfRaf); }
  }, { threshold: 0.1 }).observe(sfSection);
}

// ── 7. PARALLAX on hero-bg (desktop only) ──
if (window.matchMedia('(min-width: 1024px)').matches) {
  const heroBg = document.querySelector('.hero-bg');
  window.addEventListener('scroll', () => {
    if (!heroBg) return;
    const y = window.scrollY;
    if (y < window.innerHeight) {
      heroBg.style.transform = `translateY(${y * 0.25}px)`;
    }
  }, { passive: true });
}

// ── 8. EMAIL SIGNUP (Secured) ──
// FIX: Removed localStorage — emails now sent to /api/signup (Supabase backend)
// FIX: Added submit debounce + button disable to prevent spam
// FIX: Server-side validation is the source of truth; client-side is UX only

const form = document.getElementById('signup-form');
const emailInput = document.getElementById('signup-email');
const msgEl = document.getElementById('signup-msg');

function showMsg(text, type) {
  if (!msgEl) return;
  msgEl.textContent = text;
  msgEl.className = 'signup-note' + (type ? ' ' + type : '');
}

if (form) {
  let submitting = false;

  form.addEventListener('submit', async e => {
    e.preventDefault();

    if (submitting) return;

    const email = emailInput.value.trim();

    // Client-side pre-check (UX only — backend validates again)
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showMsg('請輸入有效的 Email — Please enter a valid email.', 'error');
      emailInput.focus();
      return;
    }

    // Lock submission
    submitting = true;
    const btn = form.querySelector('.signup-btn');
    if (btn) btn.disabled = true;
    showMsg('送出中… — Submitting…', '');

    try {
      const res = await fetch('/api/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });

      const data = await res.json();

      if (res.status === 429) {
        showMsg('送出太頻繁，請稍後再試。— Too many requests, please wait.', 'error');
        return;
      }
      if (res.status === 409) {
        showMsg("你已在名單上 — You're already on the list.", '');
        emailInput.value = '';
        return;
      }
      if (!res.ok) {
        throw new Error(data.error || 'Server error');
      }

      showMsg("感謝登記，上線時通知你。— We'll be in touch.", 'success');
      emailInput.value = '';

    } catch (err) {
      // Fallback: mailto if API completely unreachable
      showMsg('伺服器無法連線，請用 Email 直接聯絡我們。— Server unreachable.', 'error');
      console.error('[signup]', err.message);
    } finally {
      // Re-enable after 6s regardless of outcome
      setTimeout(() => {
        submitting = false;
        if (btn) btn.disabled = false;
      }, 6000);
    }
  });

  emailInput.addEventListener('input', () => {
    if (msgEl && msgEl.classList.contains('error')) showMsg('', '');
  });
}

// ── 9. ACTIVE NAV HIGHLIGHT on scroll ──
const sections = document.querySelectorAll('section[id]');
const navLinks = document.querySelectorAll('.nav-links a');

const sectionObserver = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      const id = entry.target.id;
      navLinks.forEach(a => {
        a.style.color = a.getAttribute('href') === '#' + id
          ? 'var(--ember-glow)'
          : '';
      });
    }
  });
}, { threshold: 0.4 });
sections.forEach(s => sectionObserver.observe(s));

// ── 10. STEAM LINK ──
// 商店頁公開後，把網址填進 STEAM_URL，中英文頁面的按鈕就會一起出現。
// 只接受 https://store.steampowered.com/app/<App ID>，留空就完全不顯示。
const STEAM_URL = '';

if (/^https:\/\/store\.steampowered\.com\/app\/\d+/.test(STEAM_URL)) {
  document.querySelectorAll('[data-steam-slot]').forEach(slot => {
    const link = document.createElement('a');
    link.href = STEAM_URL;
    link.className = 'btn-primary';
    link.target = '_blank';
    link.rel = 'noopener';
    const label = document.createElement('span');
    label.textContent = document.documentElement.lang === 'en' ? 'Wishlist on Steam' : '在 Steam 加入願望清單';
    link.appendChild(label);
    slot.replaceWith(link);
  });
}

// ── 11. DONATE LINK ──
// 抖內頁開好後，把網址填進 DONATE_URL，中英文頁面的支持區塊、選單和頁尾連結就會一起出現。
// 只接受 https:// 開頭的網址，留空就完全不顯示。
const DONATE_URL = '';

if (/^https:\/\/[^\s/]+\.[^\s/]+/.test(DONATE_URL)) {
  document.querySelectorAll('[data-donate-slot]').forEach(slot => {
    const link = document.createElement('a');
    link.href = DONATE_URL;
    link.className = 'btn-primary';
    link.target = '_blank';
    link.rel = 'noopener';
    const label = document.createElement('span');
    label.textContent = document.documentElement.lang === 'en' ? 'Leave a tip' : '抖內支持';
    link.appendChild(label);
    slot.replaceWith(link);
  });
  document.querySelectorAll('[data-donate]').forEach(el => { el.hidden = false; });
}
