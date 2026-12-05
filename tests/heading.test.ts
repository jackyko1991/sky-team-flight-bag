import { describe, expect, it } from 'vitest';
import { crosswindDrift, isAligned, relativeWind, runwayNumber, signedDiff, speedModifier, turn, windKind, type HeadingState } from '../src/modules/heading/rules';

const base: HeadingState = { heading: 0, windFrom: 0, windStrength: 2, runway: 0 };

describe('wind relative to heading', () => {
  it('classifies head, tail and crosswind', () => {
    expect(windKind(0, 0)).toBe('head');
    expect(windKind(0, 2)).toBe('head');
    expect(windKind(0, 14)).toBe('head');
    expect(windKind(0, 3)).toBe('cross');
    expect(windKind(0, 13)).toBe('cross');
    expect(windKind(0, 6)).toBe('tail');
    expect(windKind(0, 8)).toBe('tail');
    expect(windKind(0, 10)).toBe('tail');
  });
  it('tailwind speeds up, headwind slows down', () => {
    expect(speedModifier('tail')).toBe(1);
    expect(speedModifier('head')).toBe(-1);
    expect(speedModifier('cross')).toBe(0);
  });
  it('signs: wind from the right is positive', () => {
    expect(relativeWind(0, 4)).toBe(4);
    expect(relativeWind(0, 12)).toBe(-4);
    expect(signedDiff(1, 15)).toBe(2);
  });
});

describe('crosswind drift (start of round)', () => {
  it('wind from the right banks the plane left', () => {
    expect(crosswindDrift({ ...base, windFrom: 4 }, 0)).toEqual({ drift: -1, axis: -1, blocked: false });
  });
  it('wind from the left banks the plane right', () => {
    expect(crosswindDrift({ ...base, windFrom: 12 }, 1)).toEqual({ drift: 1, axis: 2, blocked: false });
  });
  it('stops at ±2 and never crashes', () => {
    expect(crosswindDrift({ ...base, windFrom: 4 }, -2)).toEqual({ drift: -1, axis: -2, blocked: true });
  });
  it('a breeze (strength 1) does not drift', () => {
    expect(crosswindDrift({ ...base, windFrom: 4, windStrength: 1 }, 0).drift).toBe(0);
  });
  it('head or tail wind does not drift', () => {
    expect(crosswindDrift({ ...base, windFrom: 0 }, 0).drift).toBe(0);
    expect(crosswindDrift({ ...base, windFrom: 8 }, 0).drift).toBe(0);
  });
});

describe('turning and landing', () => {
  it('turns by the axis position at the end of the round', () => {
    expect(turn(0, 2)).toBe(2);
    expect(turn(0, -1)).toBe(15);
    expect(turn(5, 0)).toBe(5);
  });
  it('lands within ±1 bearing of the runway', () => {
    expect(isAligned(0, 15)).toBe(true);
    expect(isAligned(0, 1)).toBe(true);
    expect(isAligned(0, 2)).toBe(false);
  });
  it('labels runways like real designators', () => {
    expect(runwayNumber(12)).toBe('27');
    expect(runwayNumber(0)).toBe('36');
    expect(runwayNumber(4)).toBe('09');
  });
});
