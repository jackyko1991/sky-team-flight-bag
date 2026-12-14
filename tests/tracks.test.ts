import { describe, expect, it } from 'vitest';
import { endRound, newFlight, REROLL_ALTS, type FlightState } from '../src/engine/flight';
import { advance, altitudeView, approachView, tracksStatus } from '../src/engine/tracks';
import { APPROACHES } from '../src/data/approach';
import { flightFromCard } from '../src/data/flightSetup';
import { cardById, CARDS } from '../src/data/scenarios';

const flight = (over: Partial<FlightState> = {}): FlightState => ({ ...newFlight(), ...over });
const step = (s: FlightState, p: Partial<FlightState>): FlightState => ({ ...s, ...p });

describe('Tracks: Approach card view', () => {
  it('every track file: one row per space, the start is current, the last row is the Airport', () => {
    for (const [id, a] of APPROACHES) {
      const card = CARDS.find((c) => c.track?.split('@')[0] === id);
      const v = approachView(flightFromCard(card, []), { axis: false });
      expect(v.length, id).toBe(a.spaces.length);
      expect(v[0]?.at, id).toBe('current');
      expect(v.slice(1).every((x) => x.at === 'ahead'), id).toBe(true);
      expect(v.filter((x) => x.airport).map((x) => x.i), id).toEqual([a.spaces.length - 1]);
      // What is printed on the tile shows on the card (the card's own ADDITIONAL SETUP may add planes on top).
      a.spaces.forEach((sp, i) => {
        expect(v[i]?.icons, `${id} #${i}`).toBe(sp.trafficIcons ?? 0);
        expect(v[i]?.turn ?? null, `${id} #${i}`).toEqual(sp.turn ?? null);
        expect(v[i]!.airplanes, `${id} #${i}`).toBeGreaterThanOrEqual(sp.airplanes ?? 0);
      });
    }
  });

  it('after advancing, spaces behind the plane are past and keep no tokens', () => {
    const s = flight({ pos: 2, traffic: [1, 0, 1, 2, 0, 0, 0, 0] });
    const v = approachView(s, { axis: false });
    expect(v.map((x) => x.at).slice(0, 4)).toEqual(['past', 'past', 'current', 'ahead']);
    expect(v[2]?.airplanes).toBe(1);
    expect(v[3]?.ahead).toBe(1);
  });

  it('traffic icons on the current space count down as they are rolled', () => {
    const s = flight({ trafficDice: [2, 1, 0, 0, 0, 0, 0, 0] });
    expect(approachView(s, { axis: false })[0]?.iconsLeft).toBe(2);
    expect(approachView({ ...s, trafficAdded: 1 }, { axis: false })[0]?.iconsLeft).toBe(1);
    expect(approachView(s, { axis: false })[1]?.iconsLeft).toBe(1);
  });

  it('plane in the app: a Turn tab the Axis breaks is flagged; plane on the board: never', () => {
    const turns = [[-1, 0, 1], null, null, null, null, null, null, null];
    const s = flight({ turns, axis: 2 });
    expect(approachView(s, { axis: true })[0]?.turnBad).toBe(true);
    expect(approachView(s, { axis: false })[0]?.turnBad).toBe(false);
    expect(approachView({ ...s, axis: 1 }, { axis: true })[0]?.turnBad).toBe(false);
  });
});

describe('Tracks: Altitude card view', () => {
  it('green/yellow side: 6000 → 0, current at the start altitude, Reroll icons at 6000 and 2000', () => {
    const s = flight();
    const v = altitudeView(s, 'greenYellow');
    expect(v.map((x) => x.ft)).toEqual([6000, 5000, 4000, 3000, 2000, 1000, 0]);
    expect(v[0]?.at).toBe('current');
    expect(v.filter((x) => x.reroll).map((x) => x.ft)).toEqual([...REROLL_ALTS.greenYellow]);
    // Round 1 took the token on 6000; the one on 2000 is still there.
    expect(v.find((x) => x.ft === 6000)?.reroll).toBe('taken');
    expect(v.find((x) => x.ft === 2000)?.reroll).toBe('token');
    expect(v.at(-1)?.landing).toBe(true);
  });

  it('arrows alternate: Pilot first at 6000, 4000, 2000, 0', () => {
    const v = altitudeView(flight(), 'greenYellow');
    expect(v.map((x) => x.first)).toEqual(['pilot', 'copilot', 'pilot', 'copilot', 'pilot', 'copilot', 'pilot']);
  });

  it('red/black side has only the 6000 Reroll icon', () => {
    const v = altitudeView(flight({ rerollAt: [6000] }), 'redBlack');
    expect(v.filter((x) => x.reroll).map((x) => x.ft)).toEqual([6000]);
  });

  it('the card slides down one space when a round ends', () => {
    const s = step(flight(), endRound(flight()));
    const v = altitudeView(s, 'greenYellow');
    expect(v.map((x) => x.at).slice(0, 3)).toEqual(['past', 'current', 'ahead']);
  });

  it('Altitude 5000 start: 6000 is above the start and never used', () => {
    const s = flight({ startAlt: 5000, rerollAt: [2000] });
    const v = altitudeView(s, 'greenYellow');
    expect(v[0]).toMatchObject({ ft: 6000, used: false });
    expect(v[1]).toMatchObject({ ft: 5000, at: 'current', used: true });
  });
});

describe('Tracks: advance by hand (the board works out the speed)', () => {
  it('+1 and +2 move the plane when the way is clear', () => {
    expect(advance(flight(), 1, { axis: false })).toMatchObject({ pos: 1, msg: null });
    expect(advance(flight(), 2, { axis: false })).toMatchObject({ pos: 2, msg: null });
  });

  it('a plane on the Current Position blocks (Collision); one on the next space blocks +2 only', () => {
    expect(advance(flight({ traffic: [1, 0, 0, 0, 0, 0, 0, 0] }), 1, { axis: false })).toEqual({ msg: 'COLLISION · CLEAR TRAFFIC FIRST' });
    const s = flight({ traffic: [0, 1, 0, 0, 0, 0, 0, 0] });
    expect(advance(s, 1, { axis: false })).toMatchObject({ pos: 1 });
    expect(advance(s, 2, { axis: false })).toEqual({ msg: 'COLLISION · CLEAR TRAFFIC FIRST' });
  });

  it('cannot fly past the Airport (Overshoot)', () => {
    const s = flight({ pos: 6, traffic: [0, 0, 0, 0, 0, 0, 0, 0] });
    expect(advance(s, 1, { axis: false })).toMatchObject({ pos: 7 });
    expect(advance(s, 2, { axis: false })).toEqual({ msg: 'OVERSHOOT' });
    expect(advance({ ...s, pos: 7 }, 1, { axis: false })).toEqual({ msg: 'OVERSHOOT' });
  });

  it('Turn tabs are checked only when the plane is in the app', () => {
    const s = flight({ turns: [[0], null, null, null, null, null, null, null], axis: 1 });
    expect(advance(s, 1, { axis: true })).toEqual({ msg: 'TURN · AXIS NOT PERMITTED' });
    expect(advance(s, 1, { axis: false })).toMatchObject({ pos: 1 });
  });

  it('no advance in the final round, when gliding, or after the flight ends', () => {
    expect(advance(flight({ round: 7 }), 1, { axis: false })).toEqual({ msg: 'FINAL ROUND · NO ADVANCE' });
    expect(advance(flight({ glide: true }), 1, { axis: false })).toEqual({ msg: 'GLIDE · ADVANCES AT END OF ROUND' });
    expect(advance(flight({ outcome: 'crashed' }), 1, { axis: false })).toEqual({ msg: 'FLIGHT LOST' });
  });
});

describe('Tracks: status line', () => {
  /** 6 spaces to go in 6 rounds: on profile. */
  const onProfile = (over: Partial<FlightState> = {}): FlightState => ({ ...newFlight({ spaces: 6 }), ...over });

  it('normal, traffic to roll, traffic to clear, behind profile, final round', () => {
    expect(tracksStatus(onProfile(), { axis: false })).toEqual({ text: 'APPROACH NORMAL', level: 'normal' });
    expect(tracksStatus(onProfile({ trafficDice: [1, 0, 0, 0, 0, 0, 0] }), { axis: false })).toEqual({ text: 'ROLL 1 TRAFFIC DIE', level: 'caution' });
    expect(tracksStatus(onProfile({ traffic: [1, 0, 0, 0, 0, 0, 0] }), { axis: false }).text).toBe('TRAFFIC · CLEAR BEFORE ADVANCING');
    expect(tracksStatus(flight(), { axis: false })).toEqual({ text: 'BEHIND PROFILE', level: 'caution' });
    expect(tracksStatus(onProfile({ round: 7, pos: 6 }), { axis: false }).text).toBe('FINAL ROUND · LANDING CHECK');
  });

  it('Axis warnings only with the plane in the app', () => {
    const s = onProfile({ axis: 3 });
    expect(tracksStatus(s, { axis: true })).toEqual({ text: 'AXIS LIMIT · CRASH', level: 'warning' });
    expect(tracksStatus(s, { axis: false }).text).toBe('APPROACH NORMAL');
  });

  it('a message from the last action wins', () => {
    expect(tracksStatus(flight({ msg: 'OVERSHOOT' }), { axis: false })).toEqual({ text: 'OVERSHOOT', level: 'warning' });
  });

  it('Ready to Play PRG: roll the start space traffic die first, then the card\'s plane on space 1 blocks', () => {
    const s = flightFromCard(cardById('rtp/PRG-red'), []);
    expect(tracksStatus(s, { axis: false }).text).toBe('ROLL 1 TRAFFIC DIE');
    expect(tracksStatus({ ...s, trafficAdded: 1 }, { axis: false }).text).toBe('TRAFFIC · CLEAR BEFORE ADVANCING');
  });
});
