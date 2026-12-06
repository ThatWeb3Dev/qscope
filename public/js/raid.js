import { $, esc, short, usd, num, pct, pctClass, countUp, toast, sleep } from './util.js';
import { decodeBase58, toHex } from './b58.js';
import { Reactor } from './reactor.js';
import { scan } from './api.js';
import { sfx } from './audio.js';
import { burst, shake, flash } from './fx.js';
import { addRaid, getHistory, rankFor } from './state.js';
import { makeCard } from './card.js';

let reactor = null;
let running = false;
let skip = false;
let t0 = 0;

const ADDR_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export function initRaid({ go }) {
  $('#raidForm').addEventListener('submit', (e) => {
    e.preventDefault();
    launch($('#raidInput').value.trim(), go);
  });
  document.querySelectorAll('.quick [data-addr]').forEach((b) =>
    b.addEventListener('click', () => {
      $('#raidInput').value = b.dataset.addr;
      launch(b.dataset.addr, go);
    }),
  );
  $('#pasteBtn').addEventListener('click', async () => {
    try {
      const txt = (await navigator.clipboard.readText()).trim();
      $('#raidInput').value = txt;
      $('#raidInput').focus();
    } catch {
      toast('Clipboard blocked. Paste with Ctrl/Cmd + V.');
    }
  });
  $('#skipBtn').addEventListener('click', () => { skip = true; });
  renderHistory();
}

// wait that collapses to 0 when the user skips
async function wait(ms) {
  const end = performance.now() + ms;
  while (!skip && performance.now() < end) await sleep(30);
}

function log(text, cls = '') {
  const el = $('#log');
  el.querySelector('.cursor')?.remove();
  const t = ((performance.now() - t0) / 1000).toFixed(1).padStart(5, ' ');
  el.insertAdjacentHTML('beforeend', `<span class="dim">[${t}]</span> <span class="${cls}">${text}</span>\n<span class="cursor"></span>`);
  el.scrollTop = el.scrollHeight;
  $('#clockTag').textContent = `t+${t.trim()}s`;
  sfx.tick();
}
const prog = (v) => { $('#prog').style.width = `${Math.round(v * 100)}%`; };
const tag = (s, color) => { const el = $('#phaseTag'); el.textContent = s; el.style.color = color || ''; };

async function launch(address, go) {
  if (running) return;
  const err = $('#raidErr');
  err.textContent = '';
  if (!ADDR_RE.test(address)) {
    err.textContent = 'That is not a Solana address. It should be 32 to 44 base58 characters.';
    $('#raidForm').classList.remove('shake'); void $('#raidForm').offsetWidth; $('#raidForm').classList.add('shake');
    sfx.deny();
    return;
  }
  let pubHex;
  try {
    const bytes = decodeBase58(address);
    if (bytes.length !== 32) throw new Error();
    pubHex = toHex(bytes);
  } catch {
    err.textContent = 'That address does not decode to a 32-byte key.';
    return;
  }

  running = true;
  skip = false;
  t0 = performance.now();
  $('#raidBtn').disabled = true;
  $('#result').innerHTML = '';
  $('#arena').hidden = false;
  $('#log').innerHTML = '';
  $('#target-short').textContent = `target: ${short(address, 6)}`;
  prog(0);
  if (!reactor) reactor = new Reactor($('#reactor'));
  reactor.address = address;
  reactor.pubHex = pubHex;
  reactor.assets = [];
  $('#arena').scrollIntoView({ behavior: 'smooth', block: 'center' });

  const pending = scan(address).catch((e) => ({ ok: false, error: e.message }));

  // 1. lock
  tag('LOCKING TARGET', '#f0782f');
  reactor.setPhase('lock', 1500);
  log(`qscope attack --target <span class="hi">${esc(short(address, 8))}</span> --mode q-day-sim`);
  sfx.lock();
  await wait(700);
  log('resolving account on Solana mainnet…', 'dim');
  await wait(800);
  prog(0.12);

  // 2. public key
  tag('READING PUBLIC KEY');
  reactor.setPhase('pubkey', 1700);
  log('address is base58 → decoding 32 bytes');
  await wait(900);
  log(`pubkey = <span class="hi">${pubHex.slice(0, 16)}…${pubHex.slice(-8)}</span>`);
  await wait(800);
  prog(0.3);

  // 3. Shor
  tag("RUNNING SHOR'S ALGORITHM", '#8c5cff');
  reactor.setPhase('shor', 3400);
  sfx.hum();
  sfx.sweep();
  log('allocating ~2,330 logical qubits (Roetteler et al. estimate for 256-bit curves)');
  await wait(1100);
  log('superposition over scalar k ∈ [1, ℓ) · quantum Fourier transform…');
  await wait(1100);
  prog(0.5);

  let data = await Promise.race([pending, sleep(skip ? 0 : 1200).then(() => null)]);
  if (!data) {
    tag('AWAITING MAINNET');
    reactor.setPhase('wait', 1e9);
    log('waiting for chain + CoinMarketCap data…', 'warn');
    data = await pending;
  }

  if (!data?.ok) {
    reactor.setPhase('abort', 1000);
    tag('ABORTED', '#ffc24b');
    log(`error: ${esc(data?.error || 'unknown')}`, 'bad');
    $('#raidErr').textContent = data?.error || 'Something went wrong. Try again.';
    return done();
  }

  reactor.assets = data.assets || [];
  reactor.kindLabel = data.title;
  log(`account type: <span class="hi">${esc(data.title)}</span> · on Ed25519 curve: ${data.onCurve ? 'yes' : 'no'}`);
  const priced = (data.assets || []).filter((a) => a.price != null).length;
  log(`CoinMarketCap: priced ${priced} asset${priced === 1 ? '' : 's'} via /v2/cryptocurrency/quotes/latest`, 'dim');

  if (data.verdict === 'exposed') await exposedRun(data);
  else await shieldedRun(data);
  done();
  await showResult(data, go);
}

async function exposedRun(data) {
  if (!skip) await wait(600);
  log('period found → in theory, the private key is now derivable', 'bad');
  tag('KEY EXPOSED · SIMULATED', '#f0782f');
  reactor.setPhase('key', 1300);
  flash('rgba(240,120,47,0.35)');
  sfx.crack();
  shake();
  prog(0.72);
  await wait(1300);

  tag('MEASURING EXPOSURE', '#f0782f');
  reactor.setPhase('drain', 2900);
  log(`tallying ${data.assets.length} asset${data.assets.length === 1 ? '' : 's'} at risk (read-only, nothing moves)`, 'warn');
  await wait(2900);
  reactor.finishDrain(data.totalUsd);
  reactor.setPhase('done-exposed', 1);
  prog(1);
  log(`value at risk: <span class="hi">${usd(data.totalUsd)}</span> · ${data.unpricedCount ? `${data.unpricedCount} unlisted token(s) not valued` : 'all holdings priced'}`, 'ok');
  sfx.win();
  const r = $('#reactor').getBoundingClientRect();
  burst(r.left + r.width / 2, r.top + r.height * 0.8, { count: 120 });
  tag('SIMULATION COMPLETE', '#49f2ff');
}

async function shieldedRun(data) {
  tag('SHIELD DETECTED', '#38ffb0');
  reactor.setPhase('shield', 2600);
  sfx.deny();
  log('searching for Ed25519 private key…', 'warn');
  await wait(900);
  log(`none exists: ${esc(data.why)}`, 'ok');
  sfx.shield();
  await wait(1700);
  reactor.setPhase('done-shielded', 1);
  prog(1);
  tag('ATTACK FAILED', '#38ffb0');
  const r = $('#reactor').getBoundingClientRect();
  burst(r.left + r.width / 2, r.top + r.height * 0.45, { count: 70, colors: ['#38ffb0', '#49f2ff', '#ffffff'] });
}

function done() {
  running = false;
  $('#raidBtn').disabled = false;
}

async function showResult(data, go) {
  const exposed = data.verdict === 'exposed';
  const points = exposed ? Math.max(10, Math.round(data.totalUsd)) : 25;
  const r = addRaid({ address: data.address, usd: exposed ? data.totalUsd : 0, outcome: exposed ? 'exposed' : 'shielded', points });
  const rank = r.rankAfter;
  const top = (data.assets || []).slice(0, 6);

  $('#result').innerHTML = `
    <div class="result">
      <div class="panel loot ${exposed ? 'exposed' : 'shielded'}">
        <div class="label">${exposed ? 'Value at risk on Q-Day · simulated' : 'Attack failed'}</div>
        <div class="amount" id="lootAmt">${exposed ? '$0.00' : 'Shield held 🛡'}</div>
        <div class="from">${exposed ? `exposed in <b>${esc(short(data.address, 6))}</b> · ${esc(data.title)}` : `<b>${esc(short(data.address, 6))}</b> · ${esc(data.title)}`}</div>
        ${exposed ? `<div class="assets">${top.length ? top.map(assetRow).join('') : '<div class="muted">Empty wallet. Nothing at risk right now, but its key is exposed all the same.</div>'}</div>` : `<p class="muted" style="margin-top:16px;line-height:1.55">${esc(data.why)}<br/><span>${esc(data.note || '')}</span></p>`}
        <div class="rankbox">
          <div class="row"><span>+${num(points)} QP · total ${num(r.after)}</span><b>${esc(rank.name)}</b></div>
          <div class="bar"><i id="rankBar"></i></div>
          <div class="row" style="margin-top:8px"><span>${rank.next ? `${num(rank.next.at - r.after)} QP to ${esc(rank.next.name)}` : 'Max rank reached'}</span><span>LV ${rank.level}</span></div>
        </div>
        <div class="calm">Relax: this is a simulation. Solana says assets are <b>safe today against known attacks</b>, and targets post-quantum protection on mainnet by <b>31 Mar 2027</b>. <a data-go="roadmap">See how →</a></div>
      </div>
      <div class="panel share">
        <button class="btn protect" id="protectBtn">Is your wallet ready? Scan + protect →</button>
        <h3>Your share card</h3>
        <img class="cardimg" id="cardImg" alt="Qscope share card" />
        <div class="actions">
          <button class="btn danger small" id="postX">Post on X</button>
          <button class="btn ghost small" id="copyCard">Copy image</button>
          <button class="btn ghost small" id="dlCard">Download PNG</button>
          <button class="btn ghost small" id="scanThis">Full scan report</button>
          <button class="btn ghost small" id="again">Test another wallet ⚛</button>
        </div>
        <div class="hint">Tip: copy the image, then paste it into your post. The address stays shortened.</div>
      </div>
    </div>`;

  if (exposed) countUp($('#lootAmt'), data.totalUsd, { ms: 1800 });
  requestAnimationFrame(() => { $('#rankBar').style.width = `${Math.round(rank.progress * 100)}%`; });
  if (r.rankAfter.level > r.rankBefore.level) {
    setTimeout(() => { toast(`Rank up: ${rank.name}`); sfx.win(); }, 1200);
  }

  const card = await makeCard({ outcome: exposed ? 'exposed' : 'shielded', totalUsd: data.totalUsd, address: data.address, assets: data.assets, rank: rank.name, kind: data.title });
  $('#cardImg').src = card.toDataURL('image/png');

  const text = exposed
    ? `I ran a Q-Day simulation on ${short(data.address, 4)}: ${usd(data.totalUsd)} would be at risk ⚛️\n\nEvery normal Solana address is a public key. Solana goes post-quantum by 31 Mar 2027. Is your wallet ready?\n\nTry Qscope 👉 ${location.origin}\n#BuildwithCMC #Solana`
    : `I ran a Q-Day simulation on ${short(data.address, 4)}… the quantum shield held 🛡️\n\nSolana goes post-quantum by 31 Mar 2027. Test any wallet on Qscope 👉 ${location.origin}\n#BuildwithCMC #Solana`;
  $('#postX').onclick = () => window.open(`https://x.com/intent/post?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  $('#dlCard').onclick = () => {
    const a = document.createElement('a');
    a.href = card.toDataURL('image/png');
    a.download = `qscope-${data.address.slice(0, 6)}.png`;
    a.click();
  };
  $('#copyCard').onclick = () =>
    card.toBlob(async (blob) => {
      try {
        await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
        toast('Card copied. Paste it into your post.');
      } catch {
        toast('Copy not supported here. Use Download PNG.');
      }
    });
  $('#scanThis').onclick = () => go('scan', data.address);
  $('#protectBtn').onclick = () => go('scan', data.address);
  $('#again').onclick = () => {
    $('#raidInput').value = '';
    window.scrollTo({ top: 0, behavior: 'smooth' });
    setTimeout(() => $('#raidInput').focus(), 400);
  };
  $('#result [data-go]').onclick = () => go('roadmap');
  renderHistory();
}

const assetRow = (a, i) => `
  <div class="asset" style="animation-delay:${i * 80}ms">
    <div class="logo">${a.logo ? `<img src="${esc(a.logo)}" alt="" loading="lazy" onerror="this.replaceWith(document.createTextNode('${esc((a.symbol || '?').slice(0, 3))}'))"/>` : esc((a.symbol || '?').slice(0, 3))}</div>
    <div><div class="nm">${esc(a.symbol)} <span class="muted" style="font-weight:400;font-size:12px">${esc(a.name)}</span></div>
      <div class="sub">${num(a.amount)} × ${a.price != null ? usd(a.price) : 'unlisted'}</div></div>
    <div class="val">${a.price != null ? usd(a.usd) : '—'}<small class="${pctClass(a.change24h)}">${pct(a.change24h)}</small></div>
  </div>`;

function renderHistory() {
  const h = getHistory();
  $('#history').hidden = !h.length;
  $('#historyList').innerHTML = h
    .map((e) => `<li><span>${esc(short(e.address, 5))} · ${e.outcome === 'exposed' ? '<span class="down">exposed</span>' : '<span class="up">shield held</span>'}</span><b>${e.outcome === 'exposed' ? usd(e.usd) : '—'} · +${num(e.points)} QP</b></li>`)
    .join('');
}

export { rankFor };
