// 1200x630 share card, drawn on canvas so it can be downloaded or copied straight into a post.
// Token logos are NOT drawn here: remote images would taint the canvas and block export.
import { short, symColor } from './util.js';

const W = 1200, H = 630;

export async function makeCard({ outcome, totalUsd, address, assets = [], rank, kind }) {
  try { await document.fonts.ready; } catch { /* fonts optional */ }
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');
  const exposed = outcome === 'exposed';
  const accent = exposed ? '#f0782f' : '#38ffb0';

  // background
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, '#07081a');
  g.addColorStop(1, exposed ? '#1f0c0e' : '#04170f');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // qubit lattice on the right
  const ox = 930, oy = 300;
  for (let i = 0; i < 420; i++) {
    const r = Math.sqrt((i + 0.5) / 420) * 250;
    const a = i * 2.399963;
    const v = Math.cos((r / 250) * 22);
    const x = ox + r * Math.cos(a), y = oy + r * Math.sin(a);
    ctx.fillStyle = v > 0 ? `rgba(73,242,255,${0.15 + v * 0.55})` : `rgba(140,92,255,${0.15 - v * 0.5})`;
    ctx.beginPath();
    ctx.arc(x, y, 1.5 + Math.abs(v) * 2.4, 0, Math.PI * 2);
    ctx.fill();
  }
  const glow = ctx.createRadialGradient(ox, oy, 0, ox, oy, 260);
  glow.addColorStop(0, exposed ? 'rgba(240,120,47,0.35)' : 'rgba(56,255,176,0.35)');
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(ox - 280, oy - 280, 560, 560);

  // emblem: broken lock or shield
  ctx.save();
  ctx.translate(ox, oy);
  ctx.strokeStyle = accent;
  ctx.shadowColor = accent;
  ctx.shadowBlur = 30;
  ctx.lineWidth = 8;
  if (exposed) {
    ctx.beginPath();
    ctx.arc(-6, -52, 46, Math.PI, Math.PI * 1.95);
    ctx.stroke();
    ctx.fillStyle = 'rgba(8,10,22,0.85)';
    ctx.fillRect(-72, -40, 144, 110);
    ctx.strokeRect(-72, -40, 144, 110);
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-10, -40); ctx.lineTo(8, -5); ctx.lineTo(-12, 22); ctx.lineTo(6, 70);
    ctx.stroke();
  } else {
    ctx.beginPath();
    for (let i = 0; i <= 6; i++) {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
      i ? ctx.lineTo(Math.cos(a) * 95, Math.sin(a) * 95) : ctx.moveTo(Math.cos(a) * 95, Math.sin(a) * 95);
    }
    ctx.fillStyle = 'rgba(56,255,176,0.12)';
    ctx.fill();
    ctx.stroke();
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(-34, 2); ctx.lineTo(-8, 28); ctx.lineTo(40, -26);
    ctx.stroke();
  }
  ctx.restore();

  // header: logo mark + wordmark
  ctx.save();
  ctx.translate(64, 50);
  const mg = ctx.createLinearGradient(0, 0, 32, 32);
  mg.addColorStop(0, '#49f2ff'); mg.addColorStop(0.55, '#8c5cff'); mg.addColorStop(1, '#f19b40');
  ctx.strokeStyle = mg; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(16, 16, 12, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#49f2ff'; ctx.beginPath(); ctx.arc(16, 16, 3.2, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#f19b40'; ctx.lineWidth = 3.6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(25, 25); ctx.lineTo(34, 34); ctx.stroke();
  ctx.restore();
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#f4f6ff';
  ctx.font = '600 30px Geist, sans-serif';
  ctx.fillText('Qscope', 112, 78);
  const brandW = ctx.measureText('Qscope').width;
  ctx.fillStyle = '#8a93b8';
  ctx.font = '500 15px Geist Mono, monospace';
  ctx.fillText('Q-DAY SIMULATION · SOLANA', 112 + brandW + 18, 76);

  // main text
  ctx.fillStyle = '#e8ecff';
  ctx.font = '600 40px Geist, sans-serif';
  ctx.fillText(exposed ? 'At risk on Q-Day' : 'Q-Day attack', 64, 178);

  const big = exposed ? formatBig(totalUsd) : 'Shield held';
  let size = 112;
  ctx.font = `700 ${size}px Geist, sans-serif`;
  while (ctx.measureText(big).width > 700 && size > 56) {
    size -= 4;
    ctx.font = `700 ${size}px Geist, sans-serif`;
  }
  const tg = ctx.createLinearGradient(64, 0, 64 + ctx.measureText(big).width, 0);
  if (exposed) { tg.addColorStop(0, '#ffffff'); tg.addColorStop(0.5, '#f19b40'); tg.addColorStop(1, '#de5e2d'); }
  else { tg.addColorStop(0, '#ffffff'); tg.addColorStop(1, '#38ffb0'); }
  ctx.fillStyle = tg;
  ctx.fillText(big, 60, 178 + size + 4);

  const y2 = 178 + size + 62;
  ctx.fillStyle = '#c3cbef';
  ctx.font = '500 26px Geist Mono, monospace';
  ctx.fillText(exposed ? `in ${short(address, 4)}` : `${short(address, 4)} · ${kind || 'no curve key'}`, 64, y2);

  // token pills
  let px = 64;
  const py = y2 + 34;
  if (exposed) {
    for (const a of assets.filter((x) => x.usd > 0).slice(0, 4)) {
      const label = `${a.symbol} ${formatBig(a.usd, true)}`;
      ctx.font = '600 18px Geist Mono, monospace';
      const tw = ctx.measureText(label).width + 44;
      if (px + tw > 780) break;
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      pill(ctx, px, py, tw, 38, 19);
      ctx.fill();
      ctx.fillStyle = symColor(a.symbol);
      ctx.beginPath();
      ctx.arc(px + 19, py + 19, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#e8ecff';
      ctx.fillText(label, px + 32, py + 26);
      px += tw + 10;
    }
  } else {
    ctx.font = '500 20px Geist, sans-serif';
    ctx.fillStyle = '#9ff5d3';
    ctx.fillText('No Ed25519 private key exists for this address.', 64, py + 24);
  }

  // rank
  if (rank) {
    ctx.font = '600 18px Geist Mono, monospace';
    ctx.fillStyle = '#8a93b8';
    ctx.fillText(`RANK · ${rank.toUpperCase()}`, 64, py + 84);
  }

  // footer strip
  ctx.fillStyle = 'rgba(255,194,75,0.1)';
  ctx.fillRect(0, H - 64, W, 64);
  ctx.fillStyle = '#ffc24b';
  ctx.font = '600 17px Geist Mono, monospace';
  ctx.fillText('SIMULATION · NO FUNDS MOVED · SOLANA GOES POST-QUANTUM BY 31 MAR 2027', 64, H - 26);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#8a93b8';
  ctx.fillText('#BuildwithCMC', W - 50, H - 26);
  ctx.textAlign = 'left';

  // frame
  ctx.strokeStyle = accent;
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 2;
  ctx.strokeRect(1, 1, W - 2, H - 2);
  ctx.globalAlpha = 1;
  return c;
}

function formatBig(v, compact = false) {
  if (!v) return '$0.00';
  if (compact || v >= 1e7) return '$' + Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(v);
  return '$' + v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function pill(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
