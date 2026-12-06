import { describe, expect, it } from 'vitest';
import { APPROACHES, approachByRef } from '../src/data/approach';
import { CARDS, cardById, isReady } from '../src/data/scenarios';
import { flightFromCard } from '../src/data/flightSetup';
import { setupText } from '../src/data/boardSetup';
import { STORIES } from '../src/data/stories';
import { REROLL_ALTS, speed, windNow } from '../src/engine/flight';

const official = CARDS.filter((c) => c.box !== 'cs');

describe('Approach Tracks and cards', () => {
  it('every card with a coloured track ref finds its tile', () => {
    for (const c of official) {
      if (c.track && /-(green|yellow|red|black)@/.test(c.track)) expect(approachByRef(c.track), c.id).toBeDefined();
    }
  });
  it('every tile is used by at least one card', () => {
    const used = new Set(official.map((c) => c.track?.split('@')[0]));
    for (const id of APPROACHES.keys()) expect(used.has(id), id).toBe(true);
  });
  it('Print & Play: 7 airports, two sides each, each card on its own side', () => {
    const promo = official.filter((c) => c.box === 'promo');
    expect(promo).toHaveLength(14);
    for (const c of promo) expect(c.track).toBe(`promo/${c.code}-${c.difficulty}@1`);
  });
  it('the Airport space never has a Turn tab', () => {
    for (const [id, a] of APPROACHES) expect(a.spaces.at(-1)?.turn, id).toBeUndefined();
  });
  it('Print & Play tiles read from the PDF (spot checks)', () => {
    const dus = approachByRef('promo/DUS-black@1')!;
    expect(dus.spaces).toHaveLength(8);
    expect(dus.spaces[0]).toEqual({ airplanes: 1, trafficIcons: 2 });
    expect(dus.spaces[1]?.turn).toEqual([0]);
    expect(dus.spaces[6]?.airplanes).toBe(3);
    expect(approachByRef('promo/TER-yellow@1')!.spaces).toHaveLength(7);
    expect(approachByRef('promo/NZIR-red@1')!.spaces).toHaveLength(8);
    expect(approachByRef('promo/LGA-black@1')!.spaces[0]?.turn).toEqual([0, 1, 2]);
  });
});

describe('Which cards are playable', () => {
  it('base, Ready to Play and all of Print & Play', () => {
    const ready = (id: string) => isReady(cardById(id)!);
    expect(ready('base/KUL-yellow')).toBe(true);
    expect(ready('rtp/LHR-red')).toBe(true);
    expect(ready('promo/DUS-black')).toBe(true);
    expect(ready('promo/NZIR-red')).toBe(true);
    expect(ready('promo/TER-yellow')).toBe(true);
    expect(ready('promo/TER-black')).toBe(true);
    expect(official.filter((c) => c.box === 'turbulence').some(isReady)).toBe(false);
  });
});

describe('Flight set up from a card', () => {
  it('copies the tile: planes, Traffic icons, Turn tabs, track length', () => {
    const s = flightFromCard(cardById('promo/DUS-black'), []);
    expect(s.traffic).toEqual([1, 0, 0, 1, 2, 1, 3, 2]);
    expect(s.trafficDice).toEqual([2, 0, 1, 2, 0, 1, 0, 0]);
    expect(s.turns?.[3]).toEqual([-2, -1]);
  });
  it('adds the card setup on top of the tile (Ready to Play LHR)', () => {
    const tile = approachByRef('base/LHR-green@1')!;
    const s = flightFromCard(cardById('rtp/LHR-red'), []);
    expect(s.traffic[0]).toBe((tile.spaces[0]?.airplanes ?? 0) + 1);
    expect(s.startAlt).toBe(5000);
    expect(s.rerolls).toBe(0);
    expect(s.rerollAt).toEqual([]);
  });
  it('red/black side: one Reroll token, taken at 6000', () => {
    const s = flightFromCard(cardById('promo/BLQ-red'), []);
    expect(s.rerolls).toBe(1);
    expect(s.rerollAt).toEqual(REROLL_ALTS.redBlack.filter((a) => a < 6000));
  });
  it('BUD red: Altitude 5000 module, no Reroll token', () => {
    const s = flightFromCard(cardById('promo/BUD-red'), ['wind', 'alt5000']);
    expect(s.startAlt).toBe(5000);
    expect(s.rerolls).toBe(0);
  });
  it('NZIR: head-on wind starts at −3 and slows the engines', () => {
    const s = flightFromCard(cardById('promo/NZIR-red'), ['wind', 'ice']);
    expect(s.windHeadOn).toBe(true);
    expect(windNow(s)).toBe(-3);
    expect(speed(s, true)).toBe(s.engB + s.engO - 3);
    expect(flightFromCard(cardById('promo/BUD-yellow'), ['wind']).windHeadOn).toBeUndefined();
  });
});

describe('TER: glide with no engines', () => {
  it('the card switches the flight to glide: 7 spaces, 7 rounds, no engine speed', () => {
    const s = flightFromCard(cardById('promo/TER-yellow'), ['ice']);
    expect(s.glide).toBe(true);
    expect(s.traffic).toHaveLength(7);
    expect(speed(s, false)).toBe(0);
    expect(flightFromCard(cardById('promo/DUS-black'), []).glide).toBeUndefined();
  });
});

describe('Setup text (cards, Pre-flight, check sheets)', () => {
  it('has words for every step type', () => {
    expect(setupText({ op: 'traffic', spaces: [1, 2] })[0]).toBe('Add an Airplane token on spaces 1 and 2');
    expect(setupText({ op: 'startAltitude', feet: 5000, reroll: false })[0]).toBe('Start at 5000 ft: no Reroll token');
    expect(setupText({ op: 'windHeadOn' })[1]).toContain('逆風');
    expect(setupText({ op: 'noEngines' })[0]).toContain('No engines');
    expect(setupText({ op: 'note', text: { en: 'x' } })).toEqual(['x', 'x']);
  });
});

describe('Real stories', () => {
  it('every card story exists, and every photo is free to reuse with a credit', () => {
    for (const c of official) if (c.story) expect(STORIES.has(c.story), c.id).toBe(true);
    for (const [id, s] of STORIES) {
      expect(s.photo.license, id).toMatch(/^(Public domain|CC0|CC BY(-SA)? \d\.\d)/);
      expect(s.photo.author.length, id).toBeGreaterThan(0);
      expect(s.photo.file, id).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
    }
  });

  it('a card only links a story that happened at its own airport', () => {
    for (const c of official) if (c.story) expect(STORIES.get(c.story)?.airport, c.id).toBe(c.code);
  });

  it('every story is linked from at least one card', () => {
    const used = new Set(official.map((c) => c.story).filter(Boolean));
    for (const id of STORIES.keys()) expect(used.has(id), id).toBe(true);
  });

  it('only a card that plays the real event links it: TER = Air Transat 236', () => {
    const linked = official.filter((c) => c.story);
    expect(linked.map((c) => c.id).sort()).toEqual(['promo/TER-black', 'promo/TER-yellow', 'turbulence/TER-black', 'turbulence/TER-yellow']);
    for (const c of linked) expect(c.story).toBe('air-transat-236');
    expect([...STORIES.keys()]).toEqual(['air-transat-236']);
  });
});
