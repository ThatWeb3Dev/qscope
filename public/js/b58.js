// Minimal base58 (Bitcoin alphabet) decoder, enough to turn a Solana address into its 32 bytes.
const ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const MAP = new Map([...ALPHABET].map((c, i) => [c, i]));

export function decodeBase58(str) {
  if (typeof str !== 'string' || !str.length) throw new Error('empty');
  const bytes = [];
  for (const ch of str) {
    const val = MAP.get(ch);
    if (val === undefined) throw new Error(`invalid base58 character "${ch}"`);
    let carry = val;
    for (let i = 0; i < bytes.length; i++) {
      carry += bytes[i] * 58;
      bytes[i] = carry & 0xff;
      carry >>= 8;
    }
    while (carry > 0) {
      bytes.push(carry & 0xff);
      carry >>= 8;
    }
  }
  for (const ch of str) {
    if (ch !== '1') break;
    bytes.push(0);
  }
  return Uint8Array.from(bytes.reverse());
}

export const toHex = (u8) => [...u8].map((b) => b.toString(16).padStart(2, '0')).join('');
