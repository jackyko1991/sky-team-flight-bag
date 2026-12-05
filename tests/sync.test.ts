import { describe, expect, it } from 'vitest';
import { decodeBase32, encodeBase32 } from '../src/engine/base32';
import { decodeAnyCode, decodeLongCode, decodeShortCode, encodeLongCode, encodeShortCode, MAX_SEED } from '../src/engine/sync';
import { mulberry32 } from '../src/engine/rng';

describe('base32', () => {
  it('round-trips and accepts look-alikes', () => {
    expect(decodeBase32(encodeBase32(123456, 6))).toBe(123456);
    expect(decodeBase32('o1l')).toBe(decodeBase32('011'));
    expect(decodeBase32('U')).toBeNull();
  });
});

describe('short code', () => {
  it('round-trips preset and seed at the edges', () => {
    for (const [p, s] of [[0, 0], [31, MAX_SEED], [2, 987654]] as const) {
      const code = encodeShortCode(p, s);
      expect(code).toHaveLength(6);
      expect(decodeShortCode(code)).toEqual({ preset: p, seed: s });
      expect(decodeShortCode(code.toLowerCase().slice(0, 3) + '-' + code.slice(3))).toEqual({ preset: p, seed: s });
    }
  });
  it('rejects bad input', () => {
    expect(decodeShortCode('ABC')).toBeNull();
    expect(decodeShortCode('ABCDEU')).toBeNull();
    expect(() => encodeShortCode(32, 0)).toThrow();
  });
});

describe('long code', () => {
  it('round-trips a custom setup', () => {
    const setup = { seed: 4242, airportId: 'harbour-island', modules: ['heading'] };
    const code = encodeLongCode(setup);
    expect(decodeLongCode(code)).toEqual(setup);
    expect(decodeAnyCode(code)).toEqual(setup);
    expect(decodeLongCode('xnot-json')).toBeNull();
  });
});

describe('rng', () => {
  it('is deterministic (sync contract: changing this breaks old codes)', () => {
    const r = mulberry32(12345);
    expect([r(), r(), r()].map((x) => Math.floor(x * 1000))).toEqual([979, 306, 484]);
  });
});
