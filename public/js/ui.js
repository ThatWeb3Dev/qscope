import { $ } from './util.js';

let lastFocus = null;
export function openDrawer(title, html, kind = '') {
  lastFocus = document.activeElement;
  $('#drawerTitle').textContent = title;
  const body = $('#drawerBody');
  body.dataset.kind = kind;
  body.innerHTML = html;
  body.scrollTop = 0;
  $('#drawer').classList.add('open');
  $('#scrim').classList.add('on');
  $('#drawerClose').focus();
}
export function closeDrawer() {
  $('#drawer').classList.remove('open');
  $('#scrim').classList.remove('on');
  $('#drawerBody').dataset.kind = '';
  lastFocus?.focus?.();
}
export function initDrawer() {
  $('#drawerClose').addEventListener('click', closeDrawer);
  $('#scrim').addEventListener('click', closeDrawer);
  document.addEventListener('keydown', (e) => e.key === 'Escape' && closeDrawer());
}

// ---------- Scroll reveals: cards and blocks fade up once as they enter the viewport ----------
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const io = 'IntersectionObserver' in window
  ? new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 })
  : null;

export function reveal(root = document, selector = '.card, .facts, .timeline .tl, .countdown, .controls, .examples, .trust, .lede, .scanbar, .eyebrow, .sec-head p') {
  const els = [...root.querySelectorAll(selector)].filter((el) => !el.classList.contains('reveal'));
  els.forEach((el, i) => {
    el.classList.add('reveal');
    el.style.setProperty('--d', `${Math.min(i % 6, 5) * 70}ms`);
    if (reduce || !io) el.classList.add('in');
    else io.observe(el);
  });
}

// headline lines and the hero ribbon animate each time their view opens
export function playHeadlines(view) {
  view.querySelectorAll('.ln, .ribbon').forEach((el) => {
    el.classList.remove('in');
    void el.getBoundingClientRect();
    requestAnimationFrame(() => el.classList.add('in'));
  });
}
