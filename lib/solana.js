import { ed25519 } from '@noble/curves/ed25519';
import { decodeBase58, toHex } from './base58.js';

const RPC_URL = () => process.env.SOLANA_RPC_URL || 'https://api.mainnet-beta.solana.com';

export const SYSTEM_PROGRAM = '11111111111111111111111111111111';
export const TOKEN_PROGRAM = 'TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA';
export const TOKEN_2022_PROGRAM = 'TokenzQdBNbLqP7VEhdkAS6ef9q1MbS7dJJM7qkBHL';

// Programs whose accounts are guarded by hash-based (quantum-resistant) signatures.
// Add the Winternitz Vault program id, and the recovery-key program once it is on mainnet (Q1 2027),
// through PQ_PROGRAM_IDS="id1,id2".
const pqPrograms = () =>
  new Set((process.env.PQ_PROGRAM_IDS || '').split(',').map((s) => s.trim()).filter(Boolean));

async function rpc(method, params) {
  const res = await fetch(RPC_URL(), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || json.error) throw new Error(json.error?.message || `Solana RPC ${method} failed (${res.status})`);
  return json.result;
}

export function parseAddress(address) {
  const clean = String(address || '').trim();
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(clean)) return { ok: false, reason: 'Not a Solana address (base58, 32 to 44 characters).' };
  let bytes;
  try {
    bytes = decodeBase58(clean);
  } catch (e) {
    return { ok: false, reason: e.message };
  }
  if (bytes.length !== 32) return { ok: false, reason: 'A Solana address decodes to 32 bytes.' };
  let onCurve = true;
  try {
    ed25519.ExtendedPoint.fromHex(bytes);
  } catch {
    onCurve = false;
  }
  return { ok: true, address: clean, bytesHex: toHex(bytes), onCurve };
}

// The whole quantum verdict lives here.
// Solana addresses are raw Ed25519 public keys, so a key-holding account exposes its public key
// from day one (unlike Bitcoin P2PKH, which hides it behind a hash until the first spend).
export function classify({ onCurve, account }) {
  const owner = account?.owner || SYSTEM_PROGRAM;
  if (account?.executable) {
    return {
      verdict: 'shielded',
      kind: 'Program',
      title: 'Executable program',
      why: 'Programs have no private key to recover. Shor has nothing to factor here.',
      note: 'Upgrade authority keys can still be Ed25519. Check who controls upgrades.',
    };
  }
  if (pqPrograms().has(owner)) {
    return {
      verdict: 'protected',
      kind: 'PQ vault',
      title: 'Post-quantum vault',
      why: 'Owned by a hash-based signature program. Hashes cannot be run backwards, even with a quantum computer.',
      note: 'Hash-based one-time keys rotate on every spend.',
    };
  }
  if (!onCurve) {
    return {
      verdict: 'shielded',
      kind: 'PDA',
      title: 'Program-derived address',
      why: 'This address is deliberately off the Ed25519 curve. No private key exists for it.',
      note: 'Funds move only when its program says so. That program’s authorities may still use Ed25519.',
    };
  }
  return {
    verdict: 'exposed',
    kind: owner === SYSTEM_PROGRAM ? 'Wallet' : 'Keypair account',
    title: owner === SYSTEM_PROGRAM ? 'Ed25519 wallet' : 'Ed25519 keypair account',
    why: 'The address itself is the Ed25519 public key, visible to everyone. A large enough quantum computer running Shor’s algorithm could derive the private key from it.',
    note: 'Safe today against known attacks. Solana targets post-quantum asset security on mainnet by 31 Mar 2027.',
  };
}

export async function scanAddress(address) {
  const parsed = parseAddress(address);
  if (!parsed.ok) return { ok: false, error: parsed.reason };

  const [info, tok, tok22] = await Promise.all([
    rpc('getAccountInfo', [parsed.address, { encoding: 'base64', dataSlice: { offset: 0, length: 0 } }]),
    rpc('getTokenAccountsByOwner', [parsed.address, { programId: TOKEN_PROGRAM }, { encoding: 'jsonParsed' }]).catch(() => ({ value: [] })),
    rpc('getTokenAccountsByOwner', [parsed.address, { programId: TOKEN_2022_PROGRAM }, { encoding: 'jsonParsed' }]).catch(() => ({ value: [] })),
  ]);

  const account = info?.value
    ? { lamports: info.value.lamports, owner: info.value.owner, executable: info.value.executable, space: info.value.space ?? null }
    : null;

  const holdings = [...(tok?.value || []), ...(tok22?.value || [])]
    .map((a) => a.account?.data?.parsed?.info)
    .filter(Boolean)
    .map((i) => ({ mint: i.mint, amount: Number(i.tokenAmount?.uiAmount || 0), decimals: i.tokenAmount?.decimals }))
    .filter((h) => h.amount > 0);

  // Merge duplicate mints (multiple token accounts for one mint)
  const byMint = new Map();
  for (const h of holdings) byMint.set(h.mint, { ...h, amount: (byMint.get(h.mint)?.amount || 0) + h.amount });

  return {
    ok: true,
    address: parsed.address,
    publicKeyHex: parsed.bytesHex,
    onCurve: parsed.onCurve,
    exists: !!account,
    account,
    sol: (account?.lamports || 0) / 1e9,
    holdings: [...byMint.values()].sort((a, b) => b.amount - a.amount),
    ...classify({ onCurve: parsed.onCurve, account }),
  };
}
