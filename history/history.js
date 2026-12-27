const frame = document.querySelector('#map-frame');
const markers = document.querySelectorAll('.map-pick');

for (const marker of markers) {
  marker.hidden = false;
  marker.addEventListener('click', () => {
    frame.src = marker.dataset.src;
    for (const item of markers) {
      item.setAttribute('aria-pressed', String(item === marker));
    }
  });
}

const share = document.querySelector('#share');
const status = document.querySelector('#status');
const en = document.documentElement.lang === 'en';

if (navigator.clipboard) {
  share.hidden = false;
  share.addEventListener('click', async () => {
    try {
      const canonical = document.querySelector('link[rel="canonical"]');
      await navigator.clipboard.writeText(canonical.href);
      status.textContent = en ? 'Link copied' : '已複製本頁連結';
    } catch {
      status.textContent = en ? 'Copy the link from your browser’s address bar' : '請從瀏覽器網址列複製連結';
    }
  });
}

const readingBar = document.querySelector('.reading-bar');
const tabList = readingBar.querySelector('.reading-nav');
const tabs = Array.from(tabList.querySelectorAll('a'));
const panels = tabs.map(tab => document.getElementById(tab.hash.slice(1)));
const track = readingBar.querySelector('.reading-track');
const progress = track.querySelector('progress');
const progressFill = track.querySelector('span');
const indicator = document.createElement('span');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
let currentTab = -1;
let indicatorAnimation;
let progressAnimation;

indicator.className = 'reading-indicator';
indicator.setAttribute('aria-hidden', 'true');
tabList.setAttribute('role', 'tablist');
progress.max = tabs.length;
track.hidden = false;

tabs.forEach((tab, index) => {
  const panel = panels[index];
  tab.id = `tab-${panel.id}`;
  tab.setAttribute('role', 'tab');
  tab.setAttribute('aria-controls', panel.id);
  panel.setAttribute('role', 'tabpanel');
  panel.setAttribute('aria-labelledby', tab.id);
  panel.tabIndex = 0;

  tab.addEventListener('click', event => {
    if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    openTab(index);
  });

  tab.addEventListener('keydown', event => {
    let next;
    switch (event.key) {
      case 'ArrowLeft': next = (index + tabs.length - 1) % tabs.length; break;
      case 'ArrowRight': next = (index + 1) % tabs.length; break;
      case 'Home': next = 0; break;
      case 'End': next = tabs.length - 1; break;
      case ' ': next = index; break;
      default: return;
    }
    event.preventDefault();
    openTab(next);
    tabs[next].focus({ preventScroll: true });
  });
});

function selectTab(index) {
  if (currentTab === index) return;
  const gsap = !motion.matches && window.gsap;
  const flip = gsap && window.Flip;
  let state;
  if (flip && currentTab !== -1) {
    gsap.registerPlugin(flip);
    state = flip.getState(indicator);
  }

  currentTab = index;
  tabs.forEach((tab, position) => {
    const selected = index === position;
    tab.setAttribute('aria-selected', String(selected));
    tab.tabIndex = selected ? 0 : -1;
    panels[position].hidden = !selected;
  });
  tabs[index].append(indicator);
  if (state) {
    indicatorAnimation = flip.from(state, { duration: 0.25, ease: 'power2.out', scale: true });
  }

  progress.value = index + 1;
  const fraction = (index + 1) / tabs.length;
  if (gsap) {
    progressAnimation = gsap.to(progressFill, { scaleX: fraction, duration: 0.22, overwrite: true });
  } else {
    progressFill.style.transform = `scaleX(${fraction})`;
  }
}

function openTab(index) {
  const hash = tabs[index].hash;
  if (location.hash !== hash) history.pushState(null, '', hash);
  selectTab(index);
  panels[index].scrollIntoView();
}

function syncFromLocation() {
  const target = document.getElementById(location.hash.slice(1));
  const index = target ? panels.findIndex(panel => panel.contains(target)) : -1;
  if (index !== -1) {
    selectTab(index);
    target.scrollIntoView();
  } else if (!location.hash || currentTab === -1) {
    selectTab(0);
  }
}

function updateBarHeight() {
  document.documentElement.style.setProperty('--reading-bar-height', `${readingBar.offsetHeight}px`);
}
updateBarHeight();
if ('ResizeObserver' in window) {
  new ResizeObserver(updateBarHeight).observe(readingBar);
}
motion.addEventListener('change', () => {
  if (motion.matches) {
    indicatorAnimation?.progress(1);
    progressAnimation?.progress(1);
  }
});
addEventListener('hashchange', syncFromLocation);
syncFromLocation();
