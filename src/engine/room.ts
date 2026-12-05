/**
 * Room code: the whole flight setup packed into 13 Crockford base32 characters (65 bits).
 * There is no server. The host shows the code (and a QR/link); each joining device decodes
 * it and checks that it has the same cards, modules and rules versions (the "data key").
 *
 * Bit layout, least significant first:
 *   3  format version
 *   5  data key (hash of every card id and module id@version this app knows)
 *   2  mode (base, turbulence, cs, solo)
 *   1  custom route flag
 *  10  card index, or departure (5 bits) + arrival (5 bits) airport index
 *  20  extra modules, one bit per module in MODULE_ORDER
 *  20  modules played on the printed board instead of a screen
 *   4  devices at the table minus 1 (1–16)
 */
import { decodeBase32ToBig, encodeBigToBase32 } from './base32';

export const ROOM_VERSION = 1;
export const ROOM_LENGTH = 13;
export type Mode = 'base' | 'turbulence' | 'cs' | 'solo';
export const MODES: Mode[] = ['base', 'turbulence', 'cs', 'solo'];

export interface Setup {
  mode: Mode;
  /** Card id (scenario or a preset Clear Skies route), or null for a custom route. */
  card: string | null;
  route?: { dep: string; arr: string };
  /** Optional modules added on top of the card's own. */
  extras: string[];
  /** Modules played with the printed component instead of a digital panel. */
  printed: string[];
  devices: number;
}

/** What the code needs from the app's data, so it can be tested without the content files. */
export interface RoomData {
  cards: string[];
  airports: string[];
  modules: { id: string; version: number }[];
}

/** FNV-1a 32-bit. */
export function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

export function dataKey(data: RoomData): number {
  return hash([...data.cards, '|', ...data.modules.map((m) => `${m.id}@${m.version}`)].join(',')) & 31;
}

function mask(ids: string[], data: RoomData): bigint {
  let m = 0n;
  data.modules.forEach((mod, i) => { if (i < 20 && ids.includes(mod.id)) m |= 1n << BigInt(i); });
  return m;
}

function unmask(m: bigint, data: RoomData): string[] {
  return data.modules.filter((_, i) => i < 20 && (m >> BigInt(i)) & 1n).map((mod) => mod.id);
}

export function encodeRoom(setup: Setup, data: RoomData): string {
  let v = 0n, shift = 0n;
  const put = (value: number | bigint, bits: number): void => {
    const big = BigInt(value);
    if (big < 0n || big >= 1n << BigInt(bits)) throw new RangeError(`value ${value} does not fit in ${bits} bits`);
    v |= big << shift;
    shift += BigInt(bits);
  };
  put(ROOM_VERSION, 3);
  put(dataKey(data), 5);
  put(MODES.indexOf(setup.mode), 2);
  if (setup.card === null) {
    if (!setup.route) throw new Error('custom route needs dep and arr');
    const d = data.airports.indexOf(setup.route.dep), a = data.airports.indexOf(setup.route.arr);
    if (d < 0 || a < 0) throw new Error('unknown airport');
    put(1, 1);
    put(d | (a << 5), 10);
  } else {
    const i = data.cards.indexOf(setup.card);
    if (i < 0) throw new Error(`unknown card ${setup.card}`);
    put(0, 1);
    put(i, 10);
  }
  put(mask(setup.extras, data), 20);
  put(mask(setup.printed, data), 20);
  put(Math.min(16, Math.max(1, setup.devices)) - 1, 4);
  return encodeBigToBase32(v, ROOM_LENGTH);
}

export type DecodeResult =
  | { ok: true; setup: Setup }
  | { ok: false; reason: 'format' | 'version' | 'data' };

export function decodeRoom(code: string, data: RoomData): DecodeResult {
  const v = decodeBase32ToBig(code);
  if (v === null || code.replace(/[\s-]/g, '').length !== ROOM_LENGTH) return { ok: false, reason: 'format' };
  let shift = 0n;
  const take = (bits: number): bigint => {
    const out = (v >> shift) & ((1n << BigInt(bits)) - 1n);
    shift += BigInt(bits);
    return out;
  };
  if (Number(take(3)) !== ROOM_VERSION) return { ok: false, reason: 'version' };
  if (Number(take(5)) !== dataKey(data)) return { ok: false, reason: 'data' };
  const mode = MODES[Number(take(2))] as Mode;
  const custom = take(1) === 1n;
  const where = Number(take(10));
  let card: string | null = null;
  let route: Setup['route'];
  if (custom) {
    const dep = data.airports[where & 31], arr = data.airports[where >> 5];
    if (!dep || !arr) return { ok: false, reason: 'data' };
    route = { dep, arr };
  } else {
    card = data.cards[where] ?? null;
    if (card === null) return { ok: false, reason: 'data' };
  }
  const extras = unmask(take(20), data);
  const printed = unmask(take(20), data);
  const devices = Number(take(4)) + 1;
  return { ok: true, setup: { mode, card, route, extras, printed, devices } };
}

/** Shown on every device: same match code = same flight. Covers the setup and the rules data. */
export function matchCode(code: string, data: RoomData): string {
  return (hash(code.toUpperCase() + dataKey(data)) & 0xff).toString(16).toUpperCase().padStart(2, '0');
}

export function formatRoom(code: string): string {
  const c = code.replace(/[\s-]/g, '').toUpperCase();
  return `${c.slice(0, 4)}-${c.slice(4, 8)}-${c.slice(8)}`;
}
