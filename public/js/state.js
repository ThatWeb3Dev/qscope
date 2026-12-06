import { store, $, num } from './util.js';

export const RANKS = [
  [0, 'Qubit Rookie'],
  [100, 'Superposer'],
  [1_000, 'Entangler'],
  [10_000, 'Decoherence Dealer'],
  [100_000, 'Shor Apprentice'],
  [1_000_000, 'Shor Lord'],
  [100_000_000, 'Q-Day Overlord'],
];

export function rankFor(points) {
  let i = 0;
  while (i + 1 < RANKS.length && points >= RANKS[i + 1][0]) i++;
  const [floor, name] = RANKS[i];
  const next = RANKS[i + 1];
  const progress = next ? (points - floor) / (next[0] - floor) : 1;
  return { name, level: i + 1, next: next ? { at: next[0], name: next[1] } : null, progress };
}

export const getPoints = () => store.get('qs-points', 0);
export const getHistory = () => store.get('qs-history', []);

export function addRaid(entry) {
  const before = getPoints();
  const after = before + entry.points;
  store.set('qs-points', after);
  const hist = [{ ...entry, at: Date.now() }, ...getHistory()].slice(0, 12);
  store.set('qs-history', hist);
  paintHud();
  return { before, after, rankBefore: rankFor(before), rankAfter: rankFor(after) };
}

export function paintHud() {
  const p = getPoints();
  $('#qpChip').textContent = num(p);
  $('#rankChip').textContent = rankFor(p).name;
}
