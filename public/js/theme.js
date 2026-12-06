import { store } from './util.js';

export const isLight = () => document.documentElement.dataset.theme === 'light';

// Colours for canvas drawings that sit directly on a panel (gauge, exposure ring).
export const ink = () =>
  isLight()
    ? { text: '#0e1126', muted: '#545b7c', track: 'rgba(20,28,80,0.08)', tick: 'rgba(20,28,80,0.3)' }
    : { text: '#e8ecff', muted: '#8a93b8', track: 'rgba(255,255,255,0.07)', tick: 'rgba(232,236,255,0.35)' };

export function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'light' ? '#f5f6fb' : '#04050a');
  const btn = document.getElementById('themeBtn');
  if (btn) {
    btn.textContent = theme === 'light' ? '☾' : '☀';
    btn.title = theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode';
  }
  store.set('qs-theme', theme);
  window.dispatchEvent(new CustomEvent('qs-theme', { detail: theme }));
}

export const toggleTheme = () => applyTheme(isLight() ? 'dark' : 'light');
