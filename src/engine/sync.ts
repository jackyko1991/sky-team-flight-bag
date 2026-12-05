import { decodeBase32, encodeBase32 } from './base32';

/**
 * Two ways to share a game setup without a backend:
 * - Short code: 6 Crockford base32 chars = 30 bits = 5-bit preset number + 25-bit seed.
 *   Typed by hand; every device with the same preset list rebuilds the same setup.
 * - Long code (QR / URL): any custom setup, as base64url JSON prefixed with "x".
 */
export const SHORT_CODE_LENGTH = 6;
export const SEED_BITS = 25;
export const MAX_SEED = 2 ** SEED_BITS - 1;
export const MAX_PRESET = 31;
export const SYNC_VERSION = 1;

export interface GameSetupCode {
  seed: number;
  /** Preset number (short code), or undefined for a custom setup. */
  preset?: number;
  airportId?: string;
  modules?: string[];
}

export function randomSeed(): number {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return (buf[0] as number) & MAX_SEED;
}

export function encodeShortCode(preset: number, seed: number): string {
  if (!Number.isInteger(preset) || preset < 0 || preset > MAX_PRESET) throw new RangeError('preset out of range');
  if (!Number.isInteger(seed) || seed < 0 || seed > MAX_SEED) throw new RangeError('seed out of range');
  return encodeBase32(preset * 2 ** SEED_BITS + seed, SHORT_CODE_LENGTH);
}

export function decodeShortCode(code: string): { preset: number; seed: number } | null {
  const clean = code.trim().replace(/[\s-]/g, '');
  if (clean.length !== SHORT_CODE_LENGTH) return null;
  const v = decodeBase32(clean);
  if (v === null) return null;
  return { preset: Math.floor(v / 2 ** SEED_BITS), seed: v % 2 ** SEED_BITS };
}

function toBase64Url(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let bin = '';
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(text: string): string | null {
  try {
    const b64 = text.replace(/-/g, '+').replace(/_/g, '/');
    const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
    return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)));
  } catch {
    return null;
  }
}

export function encodeLongCode(setup: { seed: number; airportId: string; modules: string[] }): string {
  return 'x' + toBase64Url(JSON.stringify([SYNC_VERSION, setup.seed, setup.airportId, setup.modules]));
}

export function decodeLongCode(code: string): { seed: number; airportId: string; modules: string[] } | null {
  if (!code.startsWith('x')) return null;
  const json = fromBase64Url(code.slice(1));
  if (json === null) return null;
  try {
    const data: unknown = JSON.parse(json);
    if (!Array.isArray(data) || data[0] !== SYNC_VERSION) return null;
    const [, seed, airportId, modules] = data as [number, unknown, unknown, unknown];
    if (typeof seed !== 'number' || !Number.isInteger(seed) || seed < 0 || seed > MAX_SEED) return null;
    if (typeof airportId !== 'string') return null;
    if (!Array.isArray(modules) || !modules.every((m) => typeof m === 'string')) return null;
    return { seed, airportId, modules };
  } catch {
    return null;
  }
}

/** Either kind of code → setup, or null if it isn't valid. */
export function decodeAnyCode(code: string): GameSetupCode | null {
  const trimmed = code.trim();
  const long = decodeLongCode(trimmed);
  if (long) return long;
  const short = decodeShortCode(trimmed);
  if (short) return short;
  return null;
}
