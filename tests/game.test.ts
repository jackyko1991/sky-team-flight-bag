import { describe, expect, it } from 'vitest';
import type { Airport } from '../src/content/schema';
import { autoLandingChecks, clearTraffic, createGame, endRound, moveApproach, moveHazard, setAxis } from '../src/engine/game';
import { signedDiff, type HeadingState } from '../src/modules/heading/rules';

const airport: Airport = {
  id: 'test-field',
  code: 'TEST',
  name: { en: 'Test', 'zh-Hant': '測試' },
  source: 'original',
  author: 'tests',
  license: 'CC-BY-SA-4.0',
  altitudes: [3000, 2000, 1000, 0],
  spaces: [{ traffic: 0 }, { traffic: 1 }, { traffic: 0 }, { traffic: 0 }],
};

describe('game setup', () => {
  it('is deterministic for the same seed', () => {
    const a = createGame({ seed: 77, airport, modules: ['heading'] });
    const b = createGame({ seed: 77, airport, modules: ['heading'] });
    expect(a.mods).toEqual(b.mods);
    const h = a.mods.heading as HeadingState;
    const off = Math.abs(signedDiff(h.heading, h.runway));
    expect(off).toBeGreaterThanOrEqual(2); // starts 2–4 bearings off the runway
    expect(off).toBeLessThanOrEqual(4);
  });
  it('respects a fixed runway heading', () => {
    const g = createGame({ seed: 1, airport: { ...airport, runwayHeading: 9 }, modules: ['heading'] });
    expect((g.mods.heading as HeadingState).runway).toBe(9);
  });
});

describe('approach', () => {
  it('cannot pass a space with traffic', () => {
    const g = createGame({ seed: 1, airport, modules: [] });
    expect(moveHazard(g, airport, 1)).toBeNull();
    expect(moveHazard(g, airport, 2)).toBe('traffic');
    moveApproach(g, airport, 1);
    expect(moveHazard(g, airport, 1)).toBe('traffic');
    expect(clearTraffic(g, 1)).toBe(true);
    expect(moveHazard(g, airport, 3)).toBe('overshoot');
    moveApproach(g, airport, 2);
    expect(g.approach).toBe(3);
    expect(g.status).toBe('flying');
  });
  it('crashes when the players confirm a hazardous move', () => {
    const g = createGame({ seed: 1, airport, modules: [] });
    moveApproach(g, airport, 2);
    expect(g.status).toBe('crashed');
  });
  it('axis at ±3 is a crash', () => {
    const g = createGame({ seed: 1, airport, modules: [] });
    setAxis(g, -3);
    expect(g.status).toBe('crashed');
  });
});

describe('rounds and landing', () => {
  it('turns the heading at the end of the round and stops at the final round', () => {
    const g = createGame({ seed: 5, airport, modules: ['heading'] });
    const h = g.mods.heading as HeadingState;
    h.windStrength = 1; // no drift, keep the test about turning
    const start = h.heading;
    setAxis(g, 1);
    endRound(g, airport);
    expect(g.round).toBe(2);
    expect(h.heading).toBe((start + 1) % 16);
    endRound(g, airport);
    endRound(g, airport);
    expect(g.round).toBe(4);
    endRound(g, airport);
    expect(g.round).toBe(4);
  });
  it('reports landing checks including heading alignment', () => {
    const g = createGame({ seed: 5, airport, modules: ['heading'] });
    const keys = autoLandingChecks(g, airport).map((c) => c.key);
    expect(keys).toEqual(['land.atAirport', 'land.trafficClear', 'land.axisLevel', 'heading.landingAligned']);
  });
});
