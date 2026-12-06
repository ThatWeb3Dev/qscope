import { $, esc, short, usd, num, pct, pctClass, fitCanvas, countUp, clamp, easeOut, untilDeadline } from './util.js';
import { scan } from './api.js';
import { ink } from './theme.js';

const ADDR_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
let anims = [];

export function initScanner() {
  $('#scanForm').addEventListener('submit', (e) => {
    e.preventDefault();
    runScan($('#scanInput').value.trim());
  });
}

export async function runScan(address) {
  $('#scanInput').value = address;
  $('#scanErr').textContent = '';
  if (!ADDR_RE.test(address)) {
    $('#scanErr').textContent = 'Enter a valid Solana address (32 to 44 base58 characters).';
    return;
  }
  anims.forEach((a) => (a.alive = false));
  anims = [];
  const report = $('#report');
  report.innerHTML = '<div class="skeleton"></div><div class="skeleton" style="height:160px"></div>';
  const data = await scan(address).catch((e) => ({ ok: false, error: e.message }));
  if (!data.ok) {
    report.innerHTML = '';
    $('#scanErr').textContent = data.error || 'Scan failed.';
    return;
  }
  render(data);
}

function render(d) {
  const exposed = d.verdict === 'exposed';
  const total = d.totalUsd || 0;
  const { d: days } = untilDeadline();
  const checks = [
    [d.onCurve ? 'no' : 'yes', d.onCurve ? 'Address is a point on the Ed25519 curve, so it is a usable public key' : 'Address is off the Ed25519 curve'],
    [exposed ? 'no' : 'yes', exposed ? 'A private key exists and can sign for this account' : 'No private key can sign for this account directly'],
    [d.verdict === 'protected' ? 'yes' : 'no', d.verdict === 'protected' ? 'Guarded by a hash-based signature program' : 'Not guarded by a post-quantum signature scheme'],
    ['wait', `Post-quantum recovery key: registration opens with Solana’s recovery-key program (target Q1 2027, ${days} days left)`],
  ];

  $('#report').innerHTML = `
    <div class="panel verdict">
      <canvas id="ringCv"></canvas>
      <div>
        <span class="badge ${d.verdict}">${d.verdict === 'exposed' ? 'Exposed on Q-Day' : d.verdict === 'protected' ? 'Quantum protected' : 'Shielded · no key'}</span>
        <h3>${esc(d.title)}</h3>
        <p>${esc(d.why)}</p>
        <p class="note">${esc(d.note || '')}</p>
      </div>
    </div>
    <div class="panel exposure">
      <div>
        <div class="k">Value at risk on Q-Day (simulated)</div>
        <div class="big ${exposed ? 'down' : 'up'}" id="riskAmt">${exposed ? '$0' : '$0.00'}</div>
        <div class="muted mono" style="font-size:12px;margin-top:4px">${exposed ? `of ${usd(total)} held, priced by CoinMarketCap` : `${usd(total)} held, not reachable through a stolen key`}</div>
      </div>
      <ul class="checks">${checks.map(([s, t]) => `<li><span class="ic ${s}">${s === 'yes' ? '✓' : s === 'no' ? '✕' : '…'}</span><span>${esc(t)}</span></li>`).join('')}</ul>
    </div>
    <div class="panel anatomy">
      <h4>Key anatomy</h4>
      <canvas id="curveCv"></canvas>
      <div class="hex">pubkey (hex): ${esc(d.publicKeyHex)}</div>
      <div class="hex">owner: ${esc(ownerName(d.account?.owner))}${d.account?.executable ? ' · executable' : ''}</div>
    </div>
    <div class="panel holdings">
      <h4>Holdings · live prices from CoinMarketCap</h4>
      ${holdingsTable(d.assets || [], total)}
      <div class="foot-note">${d.unpricedCount ? `${d.unpricedCount} token(s) not listed on CoinMarketCap, shown without value. ` : ''}${d.priceError ? `Pricing error: ${esc(d.priceError)}` : ''}</div>
    </div>
    <div class="panel todo">
      <h4>${exposed ? 'What to do (no panic needed)' : 'What this means'}</h4>
      ${(exposed ? TODO_EXPOSED : TODO_SHIELDED).map(([b, p]) => `<div class="t"><b>${b}</b><p>${p}</p></div>`).join('')}
    </div>`;

  countUp($('#riskAmt'), exposed ? total : 0, { ms: 1400 });
  anims.push(ring($('#ringCv'), d.verdict));
  anims.push(curve($('#curveCv'), d));
}

const TODO_EXPOSED = [
  ['1 · Nothing is broken today', 'No quantum computer can do this yet. Solana says assets are safe today against known attacks.'],
  ['2 · Register a backup key in 2027', 'When the recovery-key program goes live (target Q1 2027), register a post-quantum key for this wallet. Reports put the deposit at about 0.0014 SOL, refundable.'],
  ['3 · Big balance? Plan ahead', 'Hash-based vaults and post-quantum multisigs (Squads has tested one) are the options for large holdings.'],
];
const TODO_SHIELDED = [
  ['No key to steal', 'Shor’s algorithm needs a public key that has a private key behind it. This address has none.'],
  ['Check the authorities', 'Programs and PDAs are controlled by other keys: upgrade authorities, multisig members. Those can still be Ed25519.'],
  ['Scan the controller', 'Paste the upgrade authority or multisig member addresses to see their exposure.'],
];

function holdingsTable(assets, total) {
  if (!assets.length) return '<p class="muted">No SOL or tokens in this account.</p>';
  return `<table><thead><tr><th>Asset</th><th class="num">Amount</th><th class="num">Price</th><th class="num">24h</th><th class="num">Value</th></tr></thead><tbody>
    ${assets.slice(0, 12).map((a) => `<tr>
      <td><div class="tok">${a.logo ? `<img src="${esc(a.logo)}" alt="" loading="lazy" onerror="this.outerHTML='<span class=ph>${esc((a.symbol || '?').slice(0, 3))}</span>'"/>` : `<span class="ph">${esc((a.symbol || '?').slice(0, 3))}</span>`}<div>${esc(a.symbol)}<small>${esc(a.name)}</small></div></div>
        ${total && a.usd ? `<div class="share-bar" style="width:${Math.max(3, (a.usd / total) * 100)}%"></div>` : ''}</td>
      <td class="num">${num(a.amount)}</td>
      <td class="num">${a.price != null ? usd(a.price) : '—'}</td>
      <td class="num ${pctClass(a.change24h)}">${pct(a.change24h)}</td>
      <td class="num">${a.price != null ? usd(a.usd) : '—'}</td></tr>`).join('')}
    </tbody></table>${assets.length > 12 ? `<div class="foot-note">+${assets.length - 12} more</div>` : ''}`;
}

// Exposure ring: fills to 100% for exposed, stays empty with a shield glow otherwise.
function ring(canvas, verdict) {
  const a = { alive: true };
  const target = verdict === 'exposed' ? 1 : 0;
  const color = verdict === 'exposed' ? '#f0782f' : verdict === 'protected' ? '#38ffb0' : '#49f2ff';
  const start = performance.now();
  const frame = (now) => {
    if (!a.alive || !canvas.isConnected) return;
    const { ctx, w, h } = fitCanvas(canvas);
    if (w < 40) return requestAnimationFrame(frame);
    const p = easeOut(clamp((now - start) / 1400)) * target;
    const cx = w / 2, cy = h / 2, r = Math.min(w, h) * 0.4;
    ctx.clearRect(0, 0, w, h);
    const k = ink();
    ctx.lineCap = 'round';
    ctx.strokeStyle = k.track;
    ctx.lineWidth = 12;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 18;
    if (p > 0) { ctx.beginPath(); ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * p); ctx.stroke(); }
    else {
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i <= 6; i++) {
        const ang = (i / 6) * Math.PI * 2 + now / 3000;
        const x = cx + Math.cos(ang) * r * 0.62, y = cy + Math.sin(ang) * r * 0.62;
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
    ctx.fillStyle = k.text;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '600 28px Geist, sans-serif';
    ctx.fillText(`${Math.round(p * 100)}%`, cx, cy - 4);
    ctx.font = '500 9px Geist Mono, monospace';
    ctx.fillStyle = k.muted;
    ctx.fillText('EXPOSURE', cx, cy + 18);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  return a;
}

// Stylised Edwards curve x² + y² = 1 + d·x²·y² with a point hopping along it (scalar multiplication),
// or floating off the curve for a PDA.
function curve(canvas, d) {
  const a = { alive: true };
  const D = -30;
  const yOf = (x) => Math.sqrt(Math.max(0, (1 - x * x) / (1 - D * x * x)));
  const bytes = (d.publicKeyHex || '00').match(/../g).map((h) => parseInt(h, 16));
  const frame = (now) => {
    if (!a.alive || !canvas.isConnected) return;
    const { ctx, w, h } = fitCanvas(canvas);
    if (w < 40) return requestAnimationFrame(frame);
    const t = now / 1000;
    const cx = w / 2, cy = h / 2, s = Math.min(w, h) * 0.42;
    ctx.clearRect(0, 0, w, h);
    // axes
    ctx.strokeStyle = 'rgba(140,160,255,0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(cx - s * 1.15, cy); ctx.lineTo(cx + s * 1.15, cy); ctx.moveTo(cx, cy - s * 1.15); ctx.lineTo(cx, cy + s * 1.15); ctx.stroke();
    // curve
    ctx.strokeStyle = '#8c5cff';
    ctx.shadowColor = '#8c5cff';
    ctx.shadowBlur = 12;
    ctx.lineWidth = 2;
    for (const sy of [1, -1]) {
      ctx.beginPath();
      for (let i = 0; i <= 200; i++) {
        const x = -1 + (2 * i) / 200;
        const px = cx + x * s, py = cy - sy * yOf(x) * s;
        i ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
      }
      ctx.stroke();
    }
    ctx.shadowBlur = 0;

    ctx.font = '500 10px Geist Mono, monospace';
    ctx.fillStyle = '#565e82';
    ctx.textAlign = 'left';
    ctx.fillText('x² + y² = 1 + d·x²y²  (stylised)', 8, 14);

    if (d.onCurve) {
      // hopping point: k·G, each hop is one doubling/addition step
      const hop = Math.floor(t * 1.6);
      const frac = (t * 1.6) % 1;
      const xAt = (k) => ((bytes[k % 32] / 255) * 2 - 1) * 0.96;
      const sAt = (k) => (bytes[(k + 7) % 32] & 1 ? 1 : -1);
      const x1 = xAt(hop), x2 = xAt(hop + 1);
      const p1 = [cx + x1 * s, cy - sAt(hop) * yOf(x1) * s];
      const p2 = [cx + x2 * s, cy - sAt(hop + 1) * yOf(x2) * s];
      ctx.strokeStyle = 'rgba(73,242,255,0.35)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath(); ctx.moveTo(...p1); ctx.lineTo(p1[0] + (p2[0] - p1[0]) * frac, p1[1] + (p2[1] - p1[1]) * frac); ctx.stroke();
      ctx.setLineDash([]);
      dot(ctx, p1[0], p1[1], '#49f2ff', 5);
      const px = cx + xAt(0) * s, py = cy - sAt(0) * yOf(xAt(0)) * s;
      dot(ctx, px, py, d.verdict === 'exposed' ? '#f0782f' : '#49f2ff', 7 + Math.sin(t * 4) * 1.5);
      ctx.fillStyle = '#e8ecff';
      ctx.font = '600 11px Geist Mono, monospace';
      ctx.fillText('your public key P = k·G', Math.min(px + 12, w - 170), py - 10);
      ctx.fillStyle = '#f0782f';
      ctx.fillText('Shor recovers k', 8, h - 10);
    } else {
      const px = cx + s * 0.55 + Math.sin(t) * 4, py = cy - s * 0.95 + Math.cos(t * 1.3) * 4;
      const nx = cx + s * 0.55, ny = cy - yOf(0.55) * s;
      ctx.strokeStyle = 'rgba(73,242,255,0.5)';
      ctx.setLineDash([3, 5]);
      ctx.beginPath(); ctx.moveTo(px, py); ctx.lineTo(nx, ny); ctx.stroke();
      ctx.setLineDash([]);
      dot(ctx, px, py, '#38ffb0', 7);
      ctx.fillStyle = '#38ffb0';
      ctx.font = '600 11px Geist Mono, monospace';
      ctx.fillText('address is OFF the curve', Math.max(8, px - 200), py - 14);
      ctx.fillText('no k exists → nothing to recover', 8, h - 10);
    }
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  return a;
}

function dot(ctx, x, y, c, r) {
  ctx.fillStyle = c;
  ctx.shadowColor = c;
  ctx.shadowBlur = 16;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
}

export { short };

const OWNERS = {
  '11111111111111111111111111111111': 'System Program (regular wallet)',
  TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA: 'SPL Token Program',
  TokenzQdBNbLqP7VEhdkAS6ef9q1MbS7dJJM7qkBHL: 'Token-2022 Program',
  'BPFLoaderUpgradeab1e11111111111111111111111': 'Upgradeable BPF Loader',
  Stake11111111111111111111111111111111111111: 'Stake Program',
};
function ownerName(o) {
  if (!o) return 'System Program (account not funded yet)';
  return OWNERS[o] ? `${OWNERS[o]} · ${short(o, 4)}` : o;
}
