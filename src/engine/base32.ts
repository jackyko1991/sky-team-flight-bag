/** Crockford base32: no I, L, O, U, so codes are easy to read aloud and type. */
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';

export function encodeBase32(value: number, length: number): string {
  if (!Number.isInteger(value) || value < 0 || value >= 2 ** (5 * length)) {
    throw new RangeError(`value ${value} does not fit in ${length} base32 chars`);
  }
  let out = '';
  let v = value;
  for (let i = 0; i < length; i++) {
    out = ALPHABET[v % 32] + out;
    v = Math.floor(v / 32);
  }
  return out;
}

/** Returns null for invalid input. Accepts lower case and the usual look-alikes (O→0, I/L→1). */
export function decodeBase32(text: string): number | null {
  const clean = text.trim().toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  if (clean.length === 0) return null;
  let v = 0;
  for (const ch of clean) {
    const d = ALPHABET.indexOf(ch);
    if (d < 0) return null;
    v = v * 32 + d;
  }
  return v;
}

/** BigInt versions for codes longer than 53 bits. */
export function encodeBigToBase32(value: bigint, length: number): string {
  if (value < 0n || value >= 1n << BigInt(5 * length)) throw new RangeError('value does not fit');
  let out = '';
  let v = value;
  for (let i = 0; i < length; i++) {
    out = ALPHABET[Number(v % 32n)] + out;
    v /= 32n;
  }
  return out;
}

export function decodeBase32ToBig(text: string): bigint | null {
  const clean = text.trim().toUpperCase().replace(/[\s-]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
  if (clean.length === 0) return null;
  let v = 0n;
  for (const ch of clean) {
    const d = ALPHABET.indexOf(ch);
    if (d < 0) return null;
    v = v * 32n + BigInt(d);
  }
  return v;
}
