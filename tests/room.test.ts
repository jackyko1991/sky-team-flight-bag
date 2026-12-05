import { describe, expect, it } from 'vitest';
import { decodeRoom, encodeRoom, formatRoom, matchCode, ROOM_LENGTH, type RoomData, type Setup } from '../src/engine/room';
import { decodeBase32, encodeBase32 } from '../src/engine/base32';
import { mulberry32 } from '../src/engine/rng';

const data: RoomData = {
  cards: ['cs/YUL-KEF', 'base/YUL-green', 'turbulence/NZIR-red'],
  airports: ['KEF', 'NZIR', 'YUL'],
  modules: [{ id: 'kerosene', version: 1 }, { id: 'wind', version: 1 }, { id: 'ice', version: 1 }, { id: 'heading', version: 1 }],
};

describe('room code', () => {
  it('round-trips a scenario setup', () => {
    const setup: Setup = { mode: 'turbulence', card: 'turbulence/NZIR-red', extras: ['heading'], printed: ['ice'], devices: 3 };
    const code = encodeRoom(setup, data);
    expect(code).toHaveLength(ROOM_LENGTH);
    expect(decodeRoom(code, data)).toEqual({ ok: true, setup: { ...setup, route: undefined } });
  });

  it('round-trips a custom Clear Skies route', () => {
    const setup: Setup = { mode: 'cs', card: null, route: { dep: 'YUL', arr: 'NZIR' }, extras: [], printed: [], devices: 1 };
    const res = decodeRoom(encodeRoom(setup, data), data);
    expect(res).toEqual({ ok: true, setup });
  });

  it('accepts the formatted code with dashes and lower case', () => {
    const code = encodeRoom({ mode: 'base', card: 'base/YUL-green', extras: [], printed: [], devices: 2 }, data);
    expect(decodeRoom(formatRoom(code).toLowerCase(), data).ok).toBe(true);
  });

  it('refuses a device with different rules data', () => {
    const code = encodeRoom({ mode: 'base', card: 'base/YUL-green', extras: [], printed: [], devices: 2 }, data);
    const newer: RoomData = { ...data, modules: data.modules.map((m) => (m.id === 'heading' ? { ...m, version: 2 } : m)) };
    expect(decodeRoom(code, newer)).toEqual({ ok: false, reason: 'data' });
  });

  it('refuses garbage', () => {
    expect(decodeRoom('HELLO', data)).toEqual({ ok: false, reason: 'format' });
    expect(decodeRoom('!!!!!!!!!!!!!', data)).toEqual({ ok: false, reason: 'format' });
  });

  it('gives the same match code to the same flight', () => {
    const code = encodeRoom({ mode: 'base', card: 'base/YUL-green', extras: ['kerosene'], printed: [], devices: 2 }, data);
    expect(matchCode(code, data)).toBe(matchCode(formatRoom(code).replace(/-/g, ''), data));
    expect(matchCode(code, data)).toMatch(/^[0-9A-F]{2}$/);
  });
});

describe('base32 + rng', () => {
  it('base32 round-trips', () => {
    for (const v of [0, 1, 31, 32, 123456789]) expect(decodeBase32(encodeBase32(v, 7))).toBe(v);
  });
  it('mulberry32 is deterministic', () => {
    const a = mulberry32(42), b = mulberry32(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });
});
