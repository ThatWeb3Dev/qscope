import { $, $$, untilDeadline } from './util.js';
import { startField } from './fx.js';
import { initRaid } from './raid.js';
import { initScanner, runScan } from './scanner.js';
import { initRoadmap, onShowRoadmap } from './roadmap.js';
import { initFud, onShowFud } from './fud.js';
import { initMap, onShowMap } from './map.js';
import { paintHud } from './state.js';
import { renderHood } from './api.js';
import { isMuted, toggleMute } from './audio.js';
import { applyTheme, toggleTheme, isLight } from './theme.js';

const TABS = ['raid', 'scan', 'map', 'roadmap', 'fud'];

function go(tab, arg) {
  if (!TABS.includes(tab)) tab = 'raid';
  $$('.tab').forEach((s) => s.classList.toggle('active', s.id === `tab-${tab}`));
  $$('.tabs button').forEach((b) => b.classList.toggle('active', b.dataset.go === tab));
  if (location.hash !== `#${tab}`) history.replaceState(null, '', `#${tab}`);
  window.scrollTo({ top: 0, behavior: 'smooth' });
  if (tab === 'roadmap') onShowRoadmap();
  if (tab === 'fud') onShowFud();
  if (tab === 'map') onShowMap();
  if (tab === 'scan' && arg) runScan(arg);
}

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-go]');
  if (!el) return;
  e.preventDefault();
  go(el.dataset.go);
});

function clock() {
  const u = untilDeadline();
  $('#qdayChip').textContent = `${u.d}d ${String(u.h).padStart(2, '0')}h ${String(u.m).padStart(2, '0')}m`;
}

applyTheme(isLight() ? 'light' : 'dark');
$('#themeBtn').addEventListener('click', toggleTheme);
$('#soundBtn').textContent = isMuted() ? '🔇' : '🔊';
$('#soundBtn').addEventListener('click', () => { $('#soundBtn').textContent = toggleMute() ? '🔇' : '🔊'; });
$('#hoodBtn').addEventListener('click', () => { renderHood(); $('#drawer').classList.add('open'); });
$('#hoodClose').addEventListener('click', () => $('#drawer').classList.remove('open'));
document.addEventListener('keydown', (e) => e.key === 'Escape' && $('#drawer').classList.remove('open'));

startField();
initRaid({ go });
initScanner();
initRoadmap();
initFud();
initMap();
paintHud();
clock();
setInterval(clock, 30_000);
go(location.hash.slice(1) || 'raid');
