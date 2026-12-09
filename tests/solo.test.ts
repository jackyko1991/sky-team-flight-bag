import { describe, expect, it } from 'vitest';
import { endRound, newFlight, type FlightState } from '../src/engine/flight';
import { SOLO_DICE, soloPlace, soloStep } from '../src/engine/solo';
import { buildSetup, modeOf } from '../src/app/flight.svelte';
import { flightFromCard } from '../src/data/flightSetup';
import { cardById } from '../src/data/scenarios';

/** Solo variant v1.0 (S. Couture): the arrow's colour rolls 4 dice; then place 1 of them, roll 1 die of the other colour and place it, until all 8 are placed. */
const solo = (over: Partial<FlightState> = {}): FlightState => ({ ...newFlight(), soloPlaced: 0, ...over });
const place = (s: FlightState, n: number): FlightState => { for (let i = 0; i < n; i++) s = { ...s, ...soloPlace(s) }; return s; };

describe('Solo variant: step tracker', () => {
  it('round 1 at 6000 ft: blue leads, first step places a blue die, all 4 blue dice may be rerolled', () => {
    const st = soloStep(solo());
    expect(st).toMatchObject({ lead: 'blue', other: 'orange', action: 'placeLead', placed: 0, leadLeft: 4, otherLeft: 4 });
    expect(st.reroll).toEqual({ lead: 4, other: 0 });
  });

  it('after a lead die: roll 1 die of the other colour; a Reroll may hit the unplaced lead dice and that die', () => {
    const st = soloStep(place(solo(), 1));
    expect(st).toMatchObject({ action: 'rollOther', leadLeft: 3, otherLeft: 4 });
    expect(st.reroll).toEqual({ lead: 3, other: 1 });
  });

  it('alternates lead / other until all 8 dice are placed, then stops', () => {
    const actions = [];
    let s = solo();
    for (let i = 0; i < SOLO_DICE; i++) { actions.push(soloStep(s).action); s = place(s, 1); }
    expect(actions).toEqual(['placeLead', 'rollOther', 'placeLead', 'rollOther', 'placeLead', 'rollOther', 'placeLead', 'rollOther']);
    expect(soloStep(s)).toMatchObject({ action: 'done', placed: 8, leadLeft: 0, otherLeft: 0, reroll: { lead: 0, other: 0 } });
    expect(soloPlace(s)).toEqual({});
  });

  it('the lead colour follows the altitude arrow: orange at 5000 ft (round 2)', () => {
    expect(soloStep(solo({ round: 2 }))).toMatchObject({ lead: 'orange', other: 'blue' });
    expect(soloStep(solo({ startAlt: 5000 }))).toMatchObject({ lead: 'orange' });
  });

  it('END ROUND starts the next round with no dice placed and the other colour leading', () => {
    const s = place(solo(), 8);
    const next = { ...s, ...endRound(s) };
    expect(next.soloPlaced).toBe(0);
    expect(soloStep(next)).toMatchObject({ lead: 'orange', action: 'placeLead' });
  });

  it('a two-pilot flight has no solo tracker', () => {
    const s = newFlight();
    expect(s.soloPlaced).toBeUndefined();
    expect(endRound(s).soloPlaced).toBeUndefined();
  });
});

describe('Solo variant: setup', () => {
  it('Solo crew makes a solo setup; the card still decides everything else', () => {
    expect(buildSetup({ card: 'base/YUL-green', crew: 'solo' }).mode).toBe('solo');
    expect(buildSetup({ card: 'base/YUL-green' }).mode).toBe(modeOf(cardById('base/YUL-green')));
  });

  it('a solo flight starts with the tracker at 0', () => {
    expect(flightFromCard(cardById('base/YUL-green'), [], { solo: true }).soloPlaced).toBe(0);
    expect(flightFromCard(cardById('base/YUL-green'), []).soloPlaced).toBeUndefined();
  });
});
