export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const easeOut = (t) => 1 - Math.pow(1 - clamp(t), 3);
export const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const short = (a, n = 4) => (a && a.length > n * 2 + 1 ? `${a.slice(0, n)}…${a.slice(-n)}` : a || '');
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function usd(v, { compact = false } = {}) {
  if (v == null || Number.isNaN(v)) return '—';
  if (compact && Math.abs(v) >= 1e6) return '$' + Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 }).format(v);
  const digits = Math.abs(v) >= 1 ? 2 : Math.abs(v) >= 0.01 ? 4 : 8;
  return '$' + v.toLocaleString('en-US', { minimumFractionDigits: Math.min(2, digits), maximumFractionDigits: digits });
}
export function num(v) {
  if (v == null) return '—';
  if (Math.abs(v) >= 1e6) return Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 }).format(v);
  return v.toLocaleString('en-US', { maximumFractionDigits: Math.abs(v) >= 1 ? 2 : 6 });
}
export const pct = (v) => (v == null ? '—' : `${v >= 0 ? '+' : ''}${v.toFixed(2)}%`);
export const pctClass = (v) => (v == null ? 'muted' : v >= 0 ? 'up' : 'down');

// Stable colour per token symbol, for coins drawn on canvas without a logo.
export function symColor(sym = '') {
  let h = 0;
  for (const c of sym) h = (h * 31 + c.charCodeAt(0)) % 360;
  return `hsl(${(h + 170) % 360} 90% 62%)`;
}

export function fitCanvas(canvas) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const r = canvas.getBoundingClientRect();
  const w = Math.max(1, Math.round(r.width * dpr));
  const h = Math.max(1, Math.round(r.height * dpr));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w: r.width, h: r.height };
}

export function countUp(el, to, { ms = 1600, fmt = usd, from = 0 } = {}) {
  const t0 = performance.now();
  return new Promise((done) => {
    const step = (now) => {
      const t = clamp((now - t0) / ms);
      el.textContent = fmt(lerp(from, to, easeOut(t)));
      if (t < 1) requestAnimationFrame(step);
      else done();
    };
    requestAnimationFrame(step);
  });
}

export function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => el.classList.remove('show'), 2600);
}

// localStorage can be missing or throw (private mode, sandboxed frames). Never let that break the page.
export const store = {
  get(k, d) {
    try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; }
  },
  set(k, v) {
    try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* ignore */ }
  },
};

export const PQ_DEADLINE = Date.UTC(2027, 2, 31, 23, 59, 59);
export function untilDeadline() {
  const ms = Math.max(0, PQ_DEADLINE - Date.now());
  const s = Math.floor(ms / 1000);
  return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
}

// ---------- Display currency (USD by default, converted with CoinMarketCap's price-conversion) ----------
const SYMBOLS = { USD: '$', INR: '₹', EUR: '€', GBP: '£', JPY: '¥', AED: 'AED ', SGD: 'S$' };
export const currency = { code: 'USD', rate: 1 };
export function setCurrency(code, rate) {
  currency.code = code;
  currency.rate = rate;
  window.dispatchEvent(new CustomEvent('qs-currency'));
}
// money(): a USD amount shown in the chosen currency.
export function money(v, { compact = false } = {}) {
  if (v == null || Number.isNaN(v)) return '—';
  const x = v * currency.rate;
  const sym = SYMBOLS[currency.code] || '';
  if (compact && Math.abs(x) >= 1e6) return sym + Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 }).format(x);
  const digits = Math.abs(x) >= 1 ? 2 : Math.abs(x) >= 0.01 ? 4 : 8;
  return sym + x.toLocaleString('en-US', { minimumFractionDigits: Math.min(2, digits), maximumFractionDigits: digits });
}
export const cssVar = (name) => getComputedStyle(document.documentElement).getPropertyValue(name).trim();
