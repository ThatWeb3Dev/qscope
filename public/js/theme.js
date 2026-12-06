import { store } from './util.js';

export const isLight = () => document.documentElement.dataset.theme === 'light';

// Colours for canvas drawings that sit directly on a panel (gauge, exposure ring).
export const ink = () => {
  const v = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  return { text: v('--text'), text2: v('--text-2'), muted: v('--muted'), dim: v('--dim'), line: v('--line-2'), bg: v('--bg'), bg2: v('--bg-2'), surface: v('--surface'), accent: v('--accent'), risk: v('--risk'), safe: v('--safe') };
};

export function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'light' ? '#f3f0e8' : '#121211');
  const btn = document.getElementById('themeBtn');
  if (btn) {
    btn.title = theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode';
    btn.innerHTML = theme === 'light'
      ? '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><path d="M20 14.5A8 8 0 019.5 4 8 8 0 1020 14.5z"/></svg>'
      : '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
  }
  store.set('qs-theme', theme);
  window.dispatchEvent(new CustomEvent('qs-theme', { detail: theme }));
}

export const toggleTheme = () => applyTheme(isLight() ? 'dark' : 'light');
