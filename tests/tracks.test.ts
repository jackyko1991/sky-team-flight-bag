import { describe, expect, it } from 'vitest';
import { newFlight, REROLL_ALTS, type FlightState } from '../src/engine/flight';
import { addPlane, altitudeSpaces, approachSpaces, MAX_PLANES, removePlane, toggleReroll } from '../src/engine/tracks';
import { APPROACHES } from '../src/data/approach';
import { flightFromCard } from '../src/data/flightSetup';
import { CARDS } from '../src/data/scenarios';

const flight = (over: Partial<FlightState> = {}): FlightState => ({ ...newFlight(), ...over });

describe('Tracks: Approach card', () => {
  it('every track file: one row per space as printed, the last row is the Airport', () => {
    for (const [id, a] of APPROACHES) {
      const card = CARDS.find((c) => c.track?.split('@')[0] === id);
      const v = approachSpaces(flightFromCard(card, []));
      expect(v.length, id).toBe(a.spaces.length);
      expect(v.filter((x) => x.airport).map((x) => x.i), id).toEqual([a.spaces.length - 1]);
      a.spaces.forEach((sp, i) => {
        expect(v[i]?.icons, `${id} #${i}`).toBe(sp.trafficIcons ?? 0);
        expect(v[i]?.turn ?? null, `${id} #${i}`).toEqual(sp.turn ?? null);
        // The card's own ADDITIONAL SETUP may add planes on top of the printed ones.
        expect(v[i]!.airplanes, `${id} #${i}`).toBeGreaterThanOrEqual(sp.airplanes ?? 0);
      });
    }
  });

  it('tap a space adds a plane; past the limit it goes back to none', () => {
    let s = flight();
    s = { ...s, ...addPlane(s, 2) };
    expect(s.traffic[2]).toBe(1);
    for (let k = 1; k < MAX_PLANES; k++) s = { ...s, ...addPlane(s, 2) };
    expect(s.traffic[2]).toBe(MAX_PLANES);
    expect(addPlane(s, 2).traffic?.[2]).toBe(0);
  });

  it('tap a plane takes it off; nothing to take on an empty space', () => {
    const s = flight({ traffic: [0, 2, 0, 0, 0, 0, 0, 0] });
    expect(removePlane(s, 1).traffic?.[1]).toBe(1);
    expect(removePlane(s, 0)).toEqual({});
  });
});

describe('Tracks: Altitude card', () => {
  it('green/yellow side: 6000 → 0, Reroll icons at 6000 and 2000, the round-1 token already taken', () => {
    const v = altitudeSpaces(flight(), 'greenYellow');
    expect(v.map((x) => x.ft)).toEqual([6000, 5000, 4000, 3000, 2000, 1000, 0]);
    expect(v.filter((x) => x.reroll).map((x) => x.ft)).toEqual([...REROLL_ALTS.greenYellow]);
    expect(v.find((x) => x.ft === 6000)?.reroll).toBe('taken');
    expect(v.find((x) => x.ft === 2000)?.reroll).toBe('token');
    expect(v.at(-1)?.landing).toBe(true);
  });

  it('arrows alternate: Pilot first at 6000, 4000, 2000, 0', () => {
    expect(altitudeSpaces(flight(), 'greenYellow').map((x) => x.first)).toEqual(['pilot', 'copilot', 'pilot', 'copilot', 'pilot', 'copilot', 'pilot']);
  });

  it('red/black side has only the 6000 Reroll icon', () => {
    expect(altitudeSpaces(flight({ rerollAt: [6000] }), 'redBlack').filter((x) => x.reroll).map((x) => x.ft)).toEqual([6000]);
  });

  it('tap a Reroll icon takes its token into the supply; tap again puts it back', () => {
    const s = flight();
    const took = { ...s, ...toggleReroll(s, 2000) };
    expect(took.rerollAt).not.toContain(2000);
    expect(took.rerolls).toBe((s.rerolls ?? 0) + 1);
    const back = { ...took, ...toggleReroll(took, 2000) };
    expect(back.rerollAt).toContain(2000);
    expect(back.rerolls).toBe(s.rerolls ?? 0);
  });
});
