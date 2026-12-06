import { $, esc, short, money, num, pct, pctClass, fitCanvas, untilDeadline, store, toast, currency, countUp } from './util.js';
import { scan } from './api.js';
import { ink } from './theme.js';
import { openDrawer, reveal } from './ui.js';

const ADDR_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
let last = null;

export function initScanner() {
  $('#scanForm').addEventListener('submit', (e) => {
    e.preventDefault();
    runScan($('#scanInput').value.trim());
  });
  document.querySelectorAll('.examples [data-addr]').forEach((b) => b.addEventListener('click', () => runScan(b.dataset.addr)));
  $('#pasteBtn').addEventListener('click', async () => {
    try {
      $('#scanInput').value = (await navigator.clipboard.readText()).trim();
      $('#scanInput').focus();
    } catch {
      toast('Clipboard is blocked here. Paste with Cmd/Ctrl + V.');
    }
  });
  addEventListener('qs-currency', () => last && render(last, false));
  addEventListener('qs-theme', () => last && paintCurve($('#curveCv'), last, 99));
  renderRecent();
}

export async function runScan(address) {
  $('#scanInput').value = address;
  $('#scanErr').textContent = '';
  if (!ADDR_RE.test(address)) {
    $('#scanErr').textContent = 'That is not a Solana address. It should be 32 to 44 base58 characters.';
    return;
  }
  const btn = $('#scanBtn');
  btn.disabled = true;
  btn.querySelector('.lbl').textContent = 'Scanning…';
  $('#report').innerHTML = '<div class="skeleton"></div><div class="skeleton" style="height:140px"></div>';
  $('#report').scrollIntoView({ behavior: 'smooth', block: 'start' });
  const data = await scan(address).catch((e) => ({ ok: false, error: e.message }));
  btn.disabled = false;
  btn.querySelector('.lbl').textContent = 'Scan';
  if (!data.ok) {
    $('#report').innerHTML = '';
    $('#scanErr').textContent = data.error || 'Scan failed. Try again.';
    return;
  }
  last = data;
  history.replaceState(null, '', `/?a=${data.address}`);
  remember(data);
  render(data, true);
}

// ---------------------------------------------------------------- report
function render(d, scroll) {
  const exposed = d.verdict === 'exposed';
  const total = d.totalUsd || 0;
  const priced = (d.assets || []).filter((a) => a.price != null);
  const w24 = weighted(priced, 'change24h'), w7 = weighted(priced, 'change7d');
  const top = priced[0];
  const days = untilDeadline().d;
  const checks = [
    [!exposed, exposed ? 'A private key exists for this address (it is a point on the Ed25519 curve)' : 'No private key exists for this address'],
    [d.verdict === 'protected', d.verdict === 'protected' ? 'Guarded by a hash-based signature program' : 'Not guarded by a post-quantum signature scheme'],
    [null, `Post-quantum recovery key: registration opens with Solana’s recovery-key program (target Q1 2027, ${days} days)`],
  ];
  const score = checks.filter((c) => c[0] === true).length;

  $('#report').innerHTML = `
    <div class="report-head">
      <div><div class="label">Scan report · ${new Date().toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' })}</div><div class="addr">${esc(d.address)}</div></div>
      <div class="acts">
        <button class="btn ghost sm" id="copyLink">Copy link</button>
        <button class="btn ghost sm" id="dlReport">Download report</button>
        <a class="btn ghost sm" href="https://solscan.io/account/${esc(d.address)}" target="_blank" rel="noopener" style="text-decoration:none">Solscan ↗</a>
      </div>
    </div>

    <div class="card verdict">
      <span class="pill ${d.verdict}"><i></i>${d.verdict === 'exposed' ? 'Exposed on Q-Day' : d.verdict === 'protected' ? 'Quantum protected' : 'No private key'}</span>
      <h2>${esc(d.title)}</h2>
      <p>${esc(d.why)}</p>
      <p class="note">${esc(d.note || '')}</p>
      <div class="readiness">
        <div class="row"><span class="label">Post-quantum readiness</span><b>${score} / 3</b></div>
        <div class="segs">${checks.map((c, i) => `<i class="${c[0] === true ? 'on' : c[0] === null ? 'wait' : ''}" style="--d:${400 + i * 220}ms"></i>`).join('')}</div>
      </div>
    </div>

    <div class="card value">
      <div>
        <div class="label">${exposed ? 'Value at risk on Q-Day' : 'Value held'}</div>
        <div class="big" id="vBig">${money(total)}</div>
        <div class="sub">${exposed ? 'Everything here is controlled by an Ed25519 key.' : 'Not reachable through a stolen key; check who controls this program.'} ${priced.length} asset${priced.length === 1 ? '' : 's'} priced by CoinMarketCap${d.unpricedCount ? `, ${d.unpricedCount} unlisted` : ''}.</div>
      </div>
      <div class="kv">
        <div><div class="k">24h, weighted</div><div class="v ${pctClass(w24)}">${pct(w24)}</div></div>
        <div><div class="k">7d, weighted</div><div class="v ${pctClass(w7)}">${pct(w7)}</div></div>
        <div><div class="k">Largest position</div><div class="v">${top ? `${esc(top.symbol)} · ${total ? Math.round((top.usd / total) * 100) : 0}%` : '—'}</div></div>
        <div><div class="k">SOL balance</div><div class="v">${num(d.sol || 0)}</div></div>
      </div>
    </div>

    <div class="card holdings">
      <div class="section-h"><span class="label">Holdings · live prices from CoinMarketCap</span><span class="muted" style="font-size:12px">Click a row for details</span></div>
      ${holdingsTable(d.assets || [], total)}
      <div class="foot-note">${d.unpricedCount ? `${d.unpricedCount} token(s) are not listed on CoinMarketCap and carry no value here. ` : ''}${d.priceError ? `Pricing error: ${esc(d.priceError)}` : ''}</div>
    </div>

    <div class="card compo">
      <div class="section-h"><span class="label">Composition</span></div>
      ${composition(priced, total)}
    </div>

    <div class="card anatomy">
      <div class="section-h"><span class="label">Key anatomy</span></div>
      <canvas id="curveCv"></canvas>
      <div class="hex">public key (hex) · ${esc(d.publicKeyHex)}</div>
      <div class="hex">owner · ${esc(ownerName(d.account?.owner))}${d.account?.executable ? ' · executable' : ''}</div>
    </div>

    <div class="card checks-card">
      <div class="section-h"><span class="label">Checks</span></div>
      <ul class="checks">${checks.map(([ok, t]) => `<li><span class="ic ${ok === true ? 'yes' : ok === false ? 'no' : ''}">${ok === true ? '✓' : ok === false ? '✕' : '…'}</span><span>${esc(t)}</span></li>`).join('')}</ul>
      <div class="todo">${(exposed ? TODO_EXPOSED : TODO_SHIELDED).map(([b, p]) => `<div><b>${b}</b><p>${p}</p></div>`).join('')}</div>
    </div>`;

  $('#report').querySelectorAll('tr[data-i]').forEach((tr) => tr.addEventListener('click', () => openToken(d.assets[Number(tr.dataset.i)])));
  $('#copyLink').onclick = async () => {
    try { await navigator.clipboard.writeText(`${location.origin}/?a=${d.address}`); toast('Link copied'); } catch { toast(`${location.origin}/?a=${d.address}`); }
  };
  $('#dlReport').onclick = () => downloadReport(d, score);
  drawCurve($('#curveCv'), d);
  reveal($('#report'), '.card, .report-head');
  // re-renders (currency switch) should not fade the report out and in again
  if (!scroll) $('#report').querySelectorAll('.reveal').forEach((el) => el.classList.add('in'));
  if (scroll) countUp($('#vBig'), total, { ms: 1400, fmt: money });
  requestAnimationFrame(() => setTimeout(() => {
    $('#report').querySelectorAll('circle.arc').forEach((c) => c.setAttribute('stroke-dasharray', `${c.dataset.len} ${2 * Math.PI * 70}`));
  }, 350));
  if (scroll) $('#report').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

const TODO_EXPOSED = [
  ['Nothing is broken today', 'No known quantum computer can do this. Solana says assets are safe today against known attacks.'],
  ['Register a backup key in 2027', 'When the recovery-key program goes live (target Q1 2027), register a post-quantum key for this wallet. Reports put the refundable deposit near 0.0014 SOL.'],
  ['Large balance? Plan ahead', 'Hash-based vaults and post-quantum multisigs (Squads has tested one) are the options for big holdings.'],
];
const TODO_SHIELDED = [
  ['No key to recover', 'Shor’s algorithm needs a public key with a private key behind it. This address has none.'],
  ['Check the authorities', 'Programs and PDAs answer to other keys: upgrade authorities, multisig members. Those can still be Ed25519.'],
  ['Scan the controller', 'Paste the upgrade authority or multisig member addresses to see their exposure.'],
];

function weighted(list, key) {
  const withV = list.filter((a) => a[key] != null && a.usd > 0);
  const tot = withV.reduce((s, a) => s + a.usd, 0);
  return tot ? withV.reduce((s, a) => s + a[key] * a.usd, 0) / tot : null;
}

const logo = (a) => `<span class="lg">${a.logo ? `<img src="${esc(a.logo)}" alt="" loading="lazy" onerror="this.remove()"/>` : esc((a.symbol || '?').slice(0, 3))}</span>`;

function holdingsTable(assets, total) {
  if (!assets.length) return '<p class="muted">No SOL or tokens in this account.</p>';
  return `<div class="table-wrap"><table><thead><tr><th>Asset</th><th class="r">Amount</th><th class="r">Price</th><th class="r">24h</th><th class="r">7d</th><th class="r">30d</th><th class="r">Value</th></tr></thead><tbody>
    ${assets.slice(0, 15).map((a, i) => `<tr class="click row-in" data-i="${i}" style="--d:${200 + i * 45}ms">
      <td><div class="tok">${logo(a)}<div><b>${esc(a.symbol)}</b><small>${esc(a.name)}</small>${total && a.usd ? `<div class="share" style="width:${Math.max(4, (a.usd / total) * 100)}%"></div>` : ''}</div></div></td>
      <td class="r">${num(a.amount)}</td>
      <td class="r">${a.price != null ? money(a.price) : '—'}</td>
      <td class="r ${pctClass(a.change24h)}">${pct(a.change24h)}</td>
      <td class="r ${pctClass(a.change7d)}">${pct(a.change7d)}</td>
      <td class="r ${pctClass(a.change30d)}">${pct(a.change30d)}</td>
      <td class="r">${a.price != null ? money(a.usd) : '—'}</td></tr>`).join('')}
    </tbody></table></div>${assets.length > 15 ? `<div class="foot-note">+${assets.length - 15} more</div>` : ''}`;
}

// Bucket holdings with CoinMarketCap tags (stablecoin, memes, defi, staking…)
function bucket(a) {
  const tags = (a.info?.tags || []).join(' ').toLowerCase();
  const sym = (a.symbol || '').toUpperCase();
  if (sym === 'SOL') return 'Native SOL';
  if (/stablecoin/.test(tags)) return 'Stablecoins';
  if (/liquid-staking|staking/.test(tags) || /SOL$/.test(sym)) return 'Liquid staking';
  if (/meme/.test(tags)) return 'Memecoins';
  if (/defi|dex|lending|yield|derivatives/.test(tags)) return 'DeFi';
  return 'Other tokens';
}
const BUCKET_COLOR = (c) => ({ 'Native SOL': c.text, Stablecoins: c.safe, 'Liquid staking': c.accent, Memecoins: c.risk, DeFi: c.text2, 'Other tokens': c.dim });

function composition(priced, total) {
  if (!total) return '<p class="muted">No priced assets to break down.</p>';
  const c = ink();
  const col = BUCKET_COLOR(c);
  const groups = {};
  for (const a of priced) groups[bucket(a)] = (groups[bucket(a)] || 0) + a.usd;
  const rows = Object.entries(groups).sort((a, b) => b[1] - a[1]);
  const R = 70, C = 2 * Math.PI * R;
  let off = 0;
  const arcs = rows.map(([k, v]) => {
    const len = (v / total) * C;
    const s = `<circle class="arc" data-len="${Math.max(0, len - 2)}" r="${R}" cx="85" cy="85" fill="none" stroke="${col[k]}" stroke-width="16" stroke-dasharray="0 ${C}" stroke-dashoffset="${-off}" transform="rotate(-90 85 85)"/>`;
    off += len;
    return s;
  });
  return `<div class="donut"><svg viewBox="0 0 170 170"><circle r="${R}" cx="85" cy="85" fill="none" stroke="${c.line}" stroke-width="16"/>${arcs.join('')}</svg>
      <div class="c"><b>${rows.length}</b><span>${rows.length === 1 ? 'bucket' : 'buckets'}</span></div></div>
    <ul class="legend-list">${rows.map(([k, v]) => `<li><i style="background:${col[k]}"></i><span>${k}</span><span>${Math.round((v / total) * 100)}%</span></li>`).join('')}</ul>`;
}

// ---------------------------------------------------------------- token drawer (CMC profile)
function openToken(a) {
  if (!a) return;
  const i = a.info || {};
  const cmcUrl = a.slug || i.slug ? `https://coinmarketcap.com/currencies/${esc(a.slug || i.slug)}/` : null;
  const links = [
    i.website && ['Website', i.website],
    i.twitter && ['X', i.twitter],
    i.explorer && ['Explorer', i.explorer],
    cmcUrl && ['CoinMarketCap', cmcUrl],
  ].filter(Boolean);
  openDrawer(a.price != null ? `CoinMarketCap · ${a.rank ? `rank #${a.rank}` : 'listed'}` : 'Not listed on CoinMarketCap', `
    <div class="tk-head">${a.logo ? `<img src="${esc(a.logo)}" alt="" onerror="this.remove()"/>` : ''}<div><h3>${esc(a.name)}</h3><div class="muted mono" style="font-size:12px">${esc(a.symbol)}${a.mint !== 'SOL' ? ` · ${esc(short(a.mint, 6))}` : ''}</div></div></div>
    <div class="tk-price">${a.price != null ? money(a.price) : '—'}</div>
    <div class="chg">${[['1H', a.change1h], ['24H', a.change24h], ['7D', a.change7d], ['30D', a.change30d]].map(([k, v]) => `<div><span>${k}</span><b class="${pctClass(v)}">${pct(v)}</b></div>`).join('')}</div>
    <h4>In this account</h4>
    <div class="kv" style="border:0;padding:0"><div><div class="k">Amount</div><div class="v">${num(a.amount)}</div></div><div><div class="k">Value</div><div class="v">${a.price != null ? money(a.usd) : '—'}</div></div>
      <div><div class="k">Market cap</div><div class="v">${money(a.marketCap, { compact: true })}</div></div><div><div class="k">Listed since</div><div class="v">${i.dateAdded ? new Date(i.dateAdded).getFullYear() : '—'}</div></div></div>
    ${i.description ? `<h4>About</h4><p class="desc">${esc(i.description)}${i.description.length >= 600 ? '…' : ''}</p>` : ''}
    ${i.tags?.length ? `<h4>Tags</h4><div class="tags">${i.tags.map((t) => `<span>${esc(t)}</span>`).join('')}</div>` : ''}
    ${links.length ? `<h4>Links</h4><div class="links">${links.map(([l, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${l} ↗</a>`).join('')}</div>` : ''}
    <h4>Quantum note</h4><p class="desc">Tokens sit in accounts controlled by the holder’s key. In an Ed25519 wallet they share that wallet’s exposure until it registers a post-quantum key.</p>`, 'token');
}

// ---------------------------------------------------------------- key anatomy (animated)
// The curve draws in, the scalar-multiplication hops travel from G to P, then P keeps a slow pulse.
let curveAnim = { raf: 0, start: 0, d: null };
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

function drawCurve(canvas, d) {
  if (!canvas) return;
  cancelAnimationFrame(curveAnim.raf);
  curveAnim = { raf: 0, start: performance.now(), d, last: 0 };
  const step = (now) => {
    if (!canvas.isConnected) return;
    if (canvas.offsetParent !== null && now - curveAnim.last > 33) { paintCurve(canvas, d, reduceMotion ? 99 : (now - curveAnim.start) / 1000); curveAnim.last = now; }
    if (!reduceMotion) curveAnim.raf = requestAnimationFrame(step);
  };
  curveAnim.raf = requestAnimationFrame(step);
}

function label(ctx, txt, x, y, align, c, color) {
  ctx.font = '500 11px Geist Mono, monospace';
  const w = ctx.measureText(txt).width + 14;
  const x0 = align === 'right' ? x - w : x;
  ctx.fillStyle = c.surface;
  ctx.strokeStyle = c.line;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect ? ctx.roundRect(x0, y - 15, w, 22, 11) : ctx.rect(x0, y - 15, w, 22);
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = color;
  ctx.textAlign = 'left';
  ctx.fillText(txt, x0 + 7, y);
}

function paintCurve(canvas, d, t) {
  const { ctx, w, h } = fitCanvas(canvas);
  if (w < 40) return;
  const c = ink();
  const ease = (x) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);
  const cx = w / 2, cy = h / 2 + 10, s = Math.min(w, h) * 0.34;
  const D = -30;
  const yOf = (x) => Math.sqrt(Math.max(0, (1 - x * x) / (1 - D * x * x)));
  ctx.clearRect(0, 0, w, h);

  // axes + curve drawing in
  const intro = ease(t / 1.2);
  ctx.strokeStyle = c.line; ctx.lineWidth = 1;
  ctx.globalAlpha = intro;
  ctx.beginPath(); ctx.moveTo(cx - s * 1.15, cy); ctx.lineTo(cx + s * 1.15, cy); ctx.moveTo(cx, cy - s * 1.15); ctx.lineTo(cx, cy + s * 1.15); ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.strokeStyle = c.text; ctx.lineWidth = 1.4;
  for (const sy of [1, -1]) {
    ctx.beginPath();
    const n = Math.floor(220 * intro);
    for (let i = 0; i <= n; i++) {
      const x = -1 + (2 * i) / 220;
      const px = cx + x * s, py = cy - sy * yOf(x) * s;
      i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
    }
    ctx.stroke();
  }
  ctx.font = '500 10.5px Geist Mono, monospace';
  ctx.fillStyle = c.muted; ctx.textAlign = 'left';
  ctx.fillText('x² + y² = 1 + d·x²y²  (stylised Edwards curve)', 4, 14);

  const bytes = (d.publicKeyHex || '00').match(/../g).map((x) => parseInt(x, 16));
  if (d.onCurve) {
    const x0 = ((bytes[0] / 255) * 2 - 1) * 0.85;
    const sg = bytes[7] & 1 ? 1 : -1;
    const P = [cx + x0 * s, cy - sg * yOf(x0) * s];
    const hops = [0.93, 0.5, -0.2, -0.7].map((x, i) => [cx - x * s, cy - (i % 2 ? -1 : 1) * yOf(-x) * s]);
    const path = [...hops, P];
    // hops travel from G to P between 1.0 s and 3.2 s
    const prog = ease((t - 1.0) / 2.2) * (path.length - 1);
    const done = Math.floor(prog), frac = prog - done;
    ctx.setLineDash([3, 4]); ctx.strokeStyle = c.muted; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(...path[0]);
    for (let i = 1; i <= done; i++) ctx.lineTo(...path[i]);
    if (done < path.length - 1) { const a = path[done], b = path[done + 1]; ctx.lineTo(a[0] + (b[0] - a[0]) * frac, a[1] + (b[1] - a[1]) * frac); }
    ctx.stroke(); ctx.setLineDash([]);
    if (t > 1.0) {
      for (let i = 1; i <= Math.min(done, hops.length - 1); i++) { ctx.fillStyle = c.muted; ctx.beginPath(); ctx.arc(...hops[i], 2.5, 0, Math.PI * 2); ctx.fill(); }
    }
    ctx.globalAlpha = intro;
    ctx.fillStyle = c.text; ctx.beginPath(); ctx.arc(...hops[0], 4, 0, Math.PI * 2); ctx.fill();
    label(ctx, 'G', hops[0][0] - 8, hops[0][1] - 14, 'right', c, c.text);
    ctx.globalAlpha = 1;

    if (prog >= path.length - 1 - 1e-6) {
      const since = t - 3.2;
      const appear = ease(since / 0.5);
      const col = d.verdict === 'exposed' ? c.risk : c.text;
      // slow pulse ring around P (every 2.8 s)
      const ph = (since % 2.8) / 2.8;
      ctx.strokeStyle = col; ctx.lineWidth = 1.2;
      ctx.globalAlpha = (1 - ph) * 0.6 * appear;
      ctx.beginPath(); ctx.arc(...P, 6 + ph * 18, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = appear;
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(...P, 5.5, 0, Math.PI * 2); ctx.fill();
      // label pushed outward from the centre so it never sits on the curve or the hops
      const dx = P[0] - cx, dy = P[1] - cy, len = Math.hypot(dx, dy) || 1;
      const lx = P[0] + (dx / len) * 22, ly = P[1] + (dy / len) * 22 + (dy < 0 ? -4 : 14);
      const right = dx < 0;
      label(ctx, 'P = k·G · your address', Math.max(8, Math.min(w - 8, lx)), Math.max(44, Math.min(h - 30, ly)), right ? 'right' : 'left', c, c.text);
      ctx.globalAlpha = 1;
      ctx.font = '500 10.5px Geist Mono, monospace';
      ctx.fillStyle = c.muted; ctx.textAlign = 'left';
      ctx.globalAlpha = appear;
      ctx.fillText('k is the private key. Shor’s algorithm could recover it from P.', 4, h - 6);
      ctx.globalAlpha = 1;
    }
  } else {
    const nx = cx + s * 0.55, ny = cy - yOf(0.55) * s;
    const float = Math.sin(t * 1.2) * 4 * intro;
    const px = nx + 18, py = cy - s * 1.0 + float;
    const appear = ease((t - 1.0) / 0.8);
    ctx.globalAlpha = appear;
    ctx.setLineDash([3, 4]);
    ctx.strokeStyle = c.muted;
    ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(nx, ny); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = c.safe; ctx.beginPath(); ctx.arc(px, py, 5.5, 0, Math.PI * 2); ctx.fill();
    label(ctx, 'address is off the curve', px - 14, py + 4, 'right', c, c.text);
    ctx.font = '500 10.5px Geist Mono, monospace';
    ctx.fillStyle = c.muted; ctx.textAlign = 'left';
    ctx.fillText('No k exists, so there is nothing to recover.', 4, h - 6);
    ctx.globalAlpha = 1;
  }
}

// ---------------------------------------------------------------- recent scans + downloadable report
function remember(d) {
  const list = store.get('qs-recent', []).filter((r) => r.a !== d.address);
  list.unshift({ a: d.address, v: d.verdict, usd: d.totalUsd || 0 });
  store.set('qs-recent', list.slice(0, 6));
  renderRecent();
}
function renderRecent() {
  const list = store.get('qs-recent', []);
  const el = $('#recent');
  el.hidden = !list.length;
  el.innerHTML = 'Recent:' + list.map((r) => `<button data-a="${esc(r.a)}"><span class="${r.v === 'exposed' ? 'v' : 's'}">●</span> ${esc(short(r.a, 4))}</button>`).join('');
  el.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => runScan(b.dataset.a)));
}

async function downloadReport(d, score) {
  try { await document.fonts.ready; } catch { /* optional */ }
  const W = 1200, H = 630;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const x = cv.getContext('2d');
  const light = document.documentElement.dataset.theme === 'light';
  const bg = light ? '#f3f0e8' : '#121211', fg = light ? '#171716' : '#ece8df', mu = light ? '#6d695f' : '#8b867b';
  const risk = light ? '#b4622f' : '#d08b5f', safe = light ? '#3f7d57' : '#8fbf9f';
  x.fillStyle = bg; x.fillRect(0, 0, W, H);
  x.strokeStyle = mu; x.globalAlpha = 0.35; x.strokeRect(24, 24, W - 48, H - 48); x.globalAlpha = 1;
  x.fillStyle = fg; x.font = '600 26px Geist, sans-serif'; x.fillText('Qscope', 64, 90);
  x.fillStyle = mu; x.font = '500 14px Geist Mono, monospace'; x.fillText('POST-QUANTUM SCAN REPORT · SOLANA', 180, 88);
  x.fillText(new Date().toISOString().slice(0, 10), W - 190, 88);
  x.fillStyle = d.verdict === 'exposed' ? risk : safe;
  x.font = '500 16px Geist Mono, monospace';
  x.fillText((d.verdict === 'exposed' ? '● EXPOSED ON Q-DAY' : d.verdict === 'protected' ? '● QUANTUM PROTECTED' : '● NO PRIVATE KEY').toString(), 64, 170);
  x.fillStyle = fg; x.font = '300 68px Geist, sans-serif'; x.fillText(d.title, 64, 250);
  x.fillStyle = mu; x.font = '400 20px Geist Mono, monospace'; x.fillText(short(d.address, 8), 64, 295);
  x.fillStyle = mu; x.font = '500 14px Geist Mono, monospace';
  x.fillText(d.verdict === 'exposed' ? 'VALUE AT RISK ON Q-DAY' : 'VALUE HELD', 64, 380);
  x.fillText('PQ READINESS', 560, 380);
  x.fillStyle = fg; x.font = '300 60px Geist, sans-serif';
  x.fillText(money(d.totalUsd || 0), 64, 450);
  x.fillText(`${score} / 3`, 560, 450);
  x.fillStyle = mu; x.font = '400 17px Geist, sans-serif';
  x.fillText(`Prices: CoinMarketCap (${currency.code}). Solana targets post-quantum asset security by 31 Mar 2027.`, 64, 540);
  x.fillText('Read-only scan. No wallet connection, no signatures.', 64, 568);
  const a = document.createElement('a');
  a.href = cv.toDataURL('image/png');
  a.download = `qscope-report-${d.address.slice(0, 6)}.png`;
  a.click();
}

const OWNERS = {
  '11111111111111111111111111111111': 'System Program (regular wallet)',
  TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA: 'SPL Token Program',
  TokenzQdBNbLqP7VEhdkAS6ef9q1MbS7dJJM7qkBHL: 'Token-2022 Program',
  BPFLoaderUpgradeab1e11111111111111111111111: 'Upgradeable BPF Loader',
  Stake11111111111111111111111111111111111111: 'Stake Program',
};
function ownerName(o) {
  if (!o) return 'System Program (account not funded yet)';
  return OWNERS[o] ? `${OWNERS[o]} · ${short(o, 4)}` : o;
}
