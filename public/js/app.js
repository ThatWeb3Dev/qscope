import { $, $$, store, setCurrency, toast } from './util.js';
import { applyTheme, toggleTheme, isLight } from './theme.js';
import { initDrawer, openDrawer } from './ui.js';
import { renderHood, convert } from './api.js';
import { drawHero } from './halftone.js';
import { initScanner, runScan } from './scanner.js';
import { initEcosystem, onShowEcosystem } from './ecosystem.js';
import { initMarket, onShowMarket } from './market.js';
import { initRoadmap, onShowRoadmap } from './roadmap.js';

const VIEWS = ['scan', 'eco', 'market', 'roadmap'];

function go(view) {
  if (!VIEWS.includes(view)) view = 'scan';
  $$('.view').forEach((s) => s.classList.toggle('active', s.id === `view-${view}`));
  $$('.nav button').forEach((b) => b.classList.toggle('active', b.dataset.go === view));
  if (view !== 'scan') history.replaceState(null, '', `#${view}`);
  else if (location.hash) history.replaceState(null, '', location.pathname + location.search);
  window.scrollTo({ top: 0 });
  if (view === 'scan') requestAnimationFrame(() => drawHero($('#heroArt')));
  if (view === 'eco') onShowEcosystem();
  if (view === 'market') onShowMarket();
  if (view === 'roadmap') onShowRoadmap();
}

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-go]');
  if (!el) return;
  e.preventDefault();
  if (el.classList.contains('brand')) history.replaceState(null, '', '/');
  go(el.dataset.go);
});

// theme
applyTheme(isLight() ? 'light' : 'dark');
$('#themeBtn').addEventListener('click', toggleTheme);
addEventListener('qs-theme', () => drawHero($('#heroArt')));

// currency
const sel = $('#currency');
sel.value = store.get('qs-currency', 'USD');
async function useCurrency(code) {
  if (code === 'USD') { setCurrency('USD', 1); store.set('qs-currency', 'USD'); return; }
  const r = await convert(code).catch(() => null);
  if (r?.ok && r.rate) {
    setCurrency(code, r.rate);
    store.set('qs-currency', code);
  } else {
    toast(`Could not load the ${code} rate. Showing USD.`);
    sel.value = 'USD';
    setCurrency('USD', 1);
  }
}
sel.addEventListener('change', () => useCurrency(sel.value));
if (sel.value !== 'USD') useCurrency(sel.value);

// drawer + API calls panel
initDrawer();
$('#hoodBtn').addEventListener('click', () => { openDrawer('CoinMarketCap API calls', '', 'hood'); renderHood(); });

initScanner();
initEcosystem();
initMarket();
initRoadmap();

let rt;
addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => drawHero($('#heroArt')), 150); });

// deep links: /?a=<address> runs a scan, #eco / #market / #roadmap open a section
const params = new URLSearchParams(location.search);
const hash = location.hash.slice(1);
go(VIEWS.includes(hash) ? hash : 'scan');
if (params.get('a')) runScan(params.get('a'));
