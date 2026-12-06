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
