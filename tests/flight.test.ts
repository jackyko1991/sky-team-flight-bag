import { describe, expect, it } from 'vitest';
import { rollTraffic, setTrackLength, trafficToRoll, altitude, annunciate, clearTraffic, endRound, fly, idealAltitude, leakLoss, moves, newFlight, rounds, setAxis, spendKerosene, speed, turnBreach, turnWind, windValue, windNow, spendReroll, firstPlayer, REROLL_ALTS, landingChecks, setSwitches, profile, setCoffee, addReroll, brakeValue, ICE_BRAKE_VALUES, ICE_LAST, toGo, stops, altitudeSide, type FlightState } from '../src/engine/flight';

describe('flight rules', () => {
  it('counts rounds and altitude from the start altitude', () => {
    const s = newFlight();
    expect(rounds(s)).toBe(7);
    expect(rounds(newFlight({ startAlt: 5000 }))).toBe(6);
    expect(altitude({ ...s, round: 3 })).toBe(4000);
    expect(idealAltitude({ ...s, round: 7 })).toBe(0);
  });

  it('maps speed to moves with the blue and orange markers', () => {
    const s = { ...newFlight(), blue: 5, orange: 9 };
    expect(moves({ ...s, engB: 2, engO: 2 }, false)).toBe(0);
    expect(moves({ ...s, engB: 2, engO: 3 }, false)).toBe(1);
    expect(moves({ ...s, engB: 4, engO: 5 }, false)).toBe(1);
    expect(moves({ ...s, engB: 5, engO: 5 }, false)).toBe(2);
  });

  it('adds wind to the engines when the module is on', () => {
    const s = { ...newFlight(), engB: 5, engO: 3, windTurn: 2 };
    expect(windValue(2)).toBe(2);
    expect(speed(s, true)).toBe(10);
    expect(speed(s, false)).toBe(8);
  });

  it('wind ring is symmetric and wraps', () => {
    expect(windValue(0)).toBe(3);
    expect(windValue(10)).toBe(-3);
    expect(windValue(-2)).toBe(windValue(2));
    expect(windValue(22)).toBe(windValue(2));
  });

  it('head-on wind (ring upside down) reverses every value: start at −3', () => {
    const s = { ...newFlight(), engB: 5, engO: 3, windHeadOn: true };
    expect(windNow(s)).toBe(-3);
    expect(speed(s, true)).toBe(5);
    expect(windNow({ ...s, windTurn: 10 })).toBe(3);
    expect(windNow({ ...s, windTurn: 4 })).toBe(-windValue(4));
    expect(windNow({ windTurn: 0 })).toBe(3);
  });

  it('turns the wind once per round by the Axis offset', () => {
    const s = { ...newFlight(), axis: -2 };
    const p = turnWind(s);
    expect(p).toEqual({ windTurn: -2, windDone: true });
    expect(turnWind({ ...s, ...p })).toEqual({});
    expect(endRound({ ...s, ...p }).windDone).toBe(false);
  });

  it('blocks moves into traffic and past the airport', () => {
    const s = { ...newFlight({ spaces: 2 }), engB: 6, engO: 6 };
    expect(fly({ ...s, traffic: [0, 1, 0] }, false).msg).toMatch(/COLLISION/);
    expect(fly({ ...s, pos: 1 }, false).msg).toBe('OVERSHOOT');
    expect(fly(s, false)).toEqual({ pos: 2, msg: null });
  });

  it('clears one plane at a time', () => {
    const s = { ...newFlight(), traffic: [0, 2, 0] };
    expect(clearTraffic(s, 1).traffic).toEqual([0, 1, 0]);
    expect(clearTraffic(s, 0)).toEqual({});
  });

  it('keeps the Axis within ±3 and warns at the ends', () => {
    let s = newFlight();
    for (let i = 0; i < 5; i++) s = { ...s, ...setAxis(s, -1) };
    expect(s.axis).toBe(-3);
    expect(annunciate(s, false)).toEqual({ text: 'AXIS LIMIT · CRASH', level: 'warning' });
  });

  it('spends kerosene and leak', () => {
    const s = newFlight();
    expect(spendKerosene(s, 4).fuel).toBe(16);
    expect(spendKerosene(s, null).fuel).toBe(14);
    expect(spendKerosene({ ...s, fuel: 3 }, null).fuel).toBe(0);
    expect(leakLoss({ ...s, engB: 6, engO: 3 })).toBe(4);
  });

  it('stops at the last round', () => {
    const s = { ...newFlight(), round: 7 };
    expect(endRound(s).msg).toMatch(/FINAL/);
  });

  it('rolls traffic from the current position, capped at the airport', () => {
    const s = { ...newFlight({ spaces: 4 }), pos: 1 };
    const withDice = { ...s, trafficDice: [0, 2, 0, 0, 0] };
    expect(trafficToRoll(withDice)).toBe(2);
    const p = rollTraffic(withDice, [3, 6]);
    expect(p.traffic).toEqual([0, 0, 0, 1, 1]);
    expect(trafficToRoll({ ...withDice, ...p })).toBe(0);
    expect(endRound({ ...withDice, ...p }).trafficAdded).toBe(0);
    expect(trafficToRoll({ ...withDice, ...rollTraffic(withDice, [1]) })).toBe(1);
  });

  it('resizes the track keeping what is set', () => {
    const s = { ...newFlight({ spaces: 3 }), traffic: [0, 1, 0, 0] };
    expect(setTrackLength(s, 5).traffic).toEqual([0, 1, 0, 0, 0, 0]);
    expect(setTrackLength(s, 1).traffic).toEqual([0, 1]);
  });
});

describe('Turns', () => {
  // TGU red: space 2 permits -2/-1, space 3 permits -1/0.
  const tgu = (): FlightState => ({ ...newFlight({ spaces: 4 }), traffic: [0, 0, 0, 0, 0], turns: [null, [-2, -1], [-1, 0], [-2, -1], null] });

  it('blocks the advance when the Axis is not permitted on the Current Position screen', () => {
    const s = { ...tgu(), pos: 1, axis: 0, engB: 3, engO: 3, blue: 5, orange: 9 };
    expect(turnBreach(s, false)).toBe(1);
    expect(fly(s, false).msg).toBe('TURN · AXIS NOT PERMITTED');
    expect(annunciate(s, false).level).toBe('warning');
  });

  it('allows the advance in a permitted position', () => {
    const s = { ...tgu(), pos: 1, axis: -1, engB: 3, engO: 3, blue: 5, orange: 9 };
    expect(turnBreach(s, false)).toBe(-1);
    expect(fly(s, false).pos).toBe(2);
  });

  it('checks both screens flown through when advancing 2', () => {
    const s = { ...tgu(), pos: 1, axis: -2, engB: 6, engO: 6, blue: 5, orange: 9 };
    expect(turnBreach(s, false)).toBe(2);
  });

  it('ignores Turns when the plane does not move', () => {
    const s = { ...tgu(), pos: 1, axis: 2, engB: 1, engO: 1, blue: 5, orange: 9 };
    expect(turnBreach(s, false)).toBe(-1);
  });

  it('keeps flights saved without turns working', () => {
    const s = { ...newFlight(), turns: undefined };
    expect(turnBreach(s, false)).toBe(-1);
  });
});

describe('Advance the Approach Track (Collision / Overshoot)', () => {
  const base = (): FlightState => ({ ...newFlight({ spaces: 4 }), engB: 3, engO: 3, blue: 5, orange: 9 });

  it('planes on spaces ahead do not stop a move: they move into your Current Position', () => {
    const s = { ...base(), traffic: [0, 1, 0, 0, 0] };
    expect(fly(s, false).pos).toBe(1);
  });

  it('a plane on the Current Position screen is a collision when you advance', () => {
    const s = { ...base(), traffic: [1, 0, 0, 0, 0] };
    expect(fly(s, false).msg).toMatch(/COLLISION/);
    expect(annunciate(s, false).text).toMatch(/TRAFFIC · CLEAR/);
  });

  it('advancing 2 collides with a plane on the first screen flown through', () => {
    const s = { ...base(), engB: 6, engO: 6, traffic: [0, 1, 0, 0, 0] };
    expect(fly(s, false).msg).toMatch(/COLLISION/);
  });

  it('no move: planes on the Current Position are harmless', () => {
    const s = { ...base(), engB: 1, engO: 1, traffic: [2, 0, 0, 0, 0] };
    expect(fly(s, false).msg).toBe('HOLD · NO MOVE');
  });

  it('overshoots only from the Airport', () => {
    expect(fly({ ...base(), pos: 3 }, false).pos).toBe(4);
    expect(fly({ ...base(), pos: 4 }, false).msg).toBe('HOLDING · REDUCE SPEED');
    expect(fly({ ...base(), pos: 3, engB: 6, engO: 6 }, false).msg).toBe('OVERSHOOT');
  });
});

describe('Reroll tokens and first player (Altitude Track)', () => {
  it('green/yellow side: token at 6000 taken in round 1, the 2000 one in round 5', () => {
    let s = newFlight();
    expect(s.rerolls).toBe(1);
    expect(s.rerollAt).toEqual([2000]);
    for (let r = 0; r < 4; r++) s = { ...s, ...endRound(s) };
    expect(altitude(s)).toBe(2000);
    expect(s.rerolls).toBe(2);
    s = { ...s, ...spendReroll(s) };
    expect(s.rerolls).toBe(1);
  });
  it('red/black side has only the 6000 token; a 5000 start has none', () => {
    expect(newFlight({ rerollAt: REROLL_ALTS.redBlack }).rerollAt).toEqual([]);
    const f = newFlight({ startAlt: 5000 });
    expect(f.rerolls).toBe(0);
    expect(spendReroll(f).msg).toBe('NO REROLL TOKEN');
    // The 6000 space is above the start, so its token is not on the tape; 2000 still is.
    expect(f.rerollAt).toEqual([2000]);
    expect(newFlight({ startAlt: 5000, rerollAt: REROLL_ALTS.redBlack }).rerollAt).toEqual([]);
  });
  it('Pilot first at 6000, Co-Pilot at 5000', () => {
    const s = newFlight();
    expect(firstPlayer(s)).toBe('pilot');
    expect(firstPlayer({ ...s, ...endRound(s) })).toBe('copilot');
  });
});

describe('End of round and final round', () => {
  const at = (round: number, pos: number): FlightState => ({ ...newFlight({ spaces: 6 }), round, pos });
  it('reaching altitude 0 short of the Airport loses the game', () => {
    const p = endRound(at(6, 4));
    expect(p.outcome).toBe('crashed');
    expect(p.msg).toBe('CRASH · SHORT OF AIRPORT');
  });
  it('reaching altitude 0 at the Airport starts the final round; no advance in it', () => {
    const s = { ...at(6, 6), ...endRound(at(6, 6)) };
    expect(s.outcome).toBeUndefined();
    expect(profile(s)).toBe('final');
    expect(fly(s, false).msg).toBe('FINAL ROUND · NO ADVANCE');
    expect(annunciate({ ...s, msg: null, gear: 3, flaps: 4, brakes: 1 }, false).text).toBe('FINAL · OVERRUN RISK');
  });
  it('at the Airport too soon: holding, no advance', () => {
    expect(profile(at(3, 6))).toBe('holding');
    expect(fly(at(3, 6), false).msg).toBe('HOLDING · REDUCE SPEED');
    expect(annunciate(at(3, 6), false).text).toBe('HOLDING · REDUCE SPEED');
  });
  it('profile: behind when more spaces than rounds, unreachable past two per round', () => {
    expect(profile(at(5, 3))).toBe('behind');
    expect(profile(at(6, 3))).toBe('unreachable');
    expect(profile(at(1, 1))).toBe('on');
  });
  it('Gear and Flaps move the Aerodynamics markers; landing check A–D', () => {
    let s = at(7, 6);
    s = { ...s, ...setSwitches(s, 'gear', 3) };
    s = { ...s, ...setSwitches(s, 'flaps', 4) };
    expect([s.blue, s.orange]).toEqual([8, 13]);
    s = { ...s, ...setSwitches(s, 'gear', 1) };
    expect(s.blue).toBe(6);
    s = { ...s, ...setSwitches(s, 'gear', 3), brakes: 3, engB: 2, engO: 3 };
    expect(landingChecks(s, false).every((c) => c.ok)).toBe(true);
    expect(landingChecks({ ...s, brakes: 2 }, false).find((c) => c.id === 'D')?.ok).toBe(false);
  });
});

describe('Coffee tokens (Concentration)', () => {
  it('starts with none and stays within 0–3', () => {
    const s = newFlight();
    expect(s.coffee ?? 0).toBe(0);
    let t = { ...s, ...setCoffee(s, 1) };
    expect(t.coffee).toBe(1);
    t = { ...t, ...setCoffee(t, 5) };
    expect(t.coffee).toBe(3);
    t = { ...t, ...setCoffee(t, -9) };
    expect(t.coffee).toBe(0);
  });
});

describe('Ice Brakes landing', () => {
  // Flight Log p.5: the marker starts left of the 2; each pair of equal dice moves it one space: 2, 3, 4, 5.
  const ready = (brakes: number, engB = 2, engO = 2): FlightState => {
    let s = newFlight({ spaces: 1 });
    s = { ...s, pos: 1, round: 7, axis: 0, engB, engO, brakes };
    s = { ...s, ...setSwitches(s, 'gear', 3) };
    return { ...s, ...setSwitches(s, 'flaps', 4) };
  };
  it('the Ice Brakes track has its own values', () => {
    expect(ICE_BRAKE_VALUES).toEqual([0, 2, 3, 4, 5]);
    expect(brakeValue(ready(4), { ice: true })).toBe(5);
    expect(brakeValue(ready(3), { ice: true })).toBe(4);
    expect(brakeValue(ready(3))).toBe(6);
  });
  it('without Ice Brakes there is no end-of-track check', () => {
    expect(landingChecks(ready(3), false).map((c) => c.id)).toEqual(['A', 'B', 'C', 'D']);
  });
  it('with Ice Brakes the marker must reach the end of the track and speed must be below it', () => {
    const ok = landingChecks(ready(4), false, { ice: true });
    expect(ok.map((c) => c.id)).toEqual(['A', 'B', 'C', 'D', 'ICE']);
    expect(ok.every((c) => c.ok)).toBe(true);
    expect(landingChecks(ready(3), false, { ice: true }).find((c) => c.id === 'ICE')?.ok).toBe(false);
    // Past the 5: Speed 5 stops, Speed 6 doesn't.
    expect(landingChecks(ready(4, 3, 2), false, { ice: true }).find((c) => c.id === 'D')?.ok).toBe(true);
    expect(landingChecks(ready(4, 3, 3), false, { ice: true }).find((c) => c.id === 'D')?.ok).toBe(false);
  });
});

describe('Reroll tokens by hand', () => {
  it('+ adds a token, − spends one, never below 0', () => {
    const s = { ...newFlight(), rerolls: 0 };
    const t = { ...s, ...addReroll(s) };
    expect(t.rerolls).toBe(1);
    const u = { ...t, ...spendReroll(t) };
    expect(u.rerolls).toBe(0);
    expect(spendReroll(u).rerolls).toBeUndefined();
  });
});

describe('Brakes: the red marker sits just past the last Brake deployed (R1 p.7)', () => {
  const at = (brakes: number, total: number): FlightState => ({ ...newFlight(), brakes, engB: 1, engO: total - 1 });
  it('2nd Brake (4) puts the marker between 4 and 5: Speed 4 stops, 5 does not', () => {
    expect(stops(at(2, 4), false)).toBe(true);
    expect(stops(at(2, 5), false)).toBe(false);
  });
  it('no Brakes: nothing stops', () => {
    expect(stops(at(0, 2), false)).toBe(false);
  });
  it('all three (6): Speed 6 stops, 7 does not', () => {
    expect(stops(at(3, 6), false)).toBe(true);
    expect(stops(at(3, 7), false)).toBe(false);
  });
});

describe('Altitude Track side', () => {
  it('follows the track colour unless the card names a side (Ready to Play)', () => {
    expect(altitudeSide('base/KUL-yellow@1')).toBe('greenYellow');
    expect(altitudeSide('base/KEF-black@1')).toBe('redBlack');
    expect(altitudeSide('base/PRG-green@1', 'redBlack')).toBe('redBlack');
    expect(REROLL_ALTS[altitudeSide('base/ATL-green@1', 'redBlack')]).toEqual([6000]);
  });
});

describe('Glide (no engines, TER): 1 space at the end of every round', () => {
  const glider = (over: Partial<FlightState> = {}): FlightState => ({ ...newFlight({ spaces: 6 }), traffic: [0, 0, 0, 0, 0, 0, 0], glide: true, ...over });
  it('has no engine speed, always moves 1, and APPR does nothing by hand', () => {
    const s = glider({ engB: 6, engO: 6 });
    expect(speed(s, true)).toBe(0);
    expect(moves(s, true)).toBe(1);
    expect(fly(s, false)).toEqual({ msg: 'GLIDE · ADVANCES AT END OF ROUND' });
  });
  it('END ROUND advances 1 space and descends 1000 ft', () => {
    const s = glider();
    const p = endRound(s);
    expect(p.pos).toBe(1);
    expect(p.round).toBe(2);
    expect(altitude({ ...s, ...p })).toBe(5000);
    expect(p.outcome).toBeUndefined();
  });
  it('7 spaces in 7 rounds: reaches the Airport for the final round', () => {
    let s = glider();
    for (let r = 1; r < 7; r++) s = { ...s, ...endRound(s) };
    expect(s.round).toBe(7);
    expect(toGo(s)).toBe(0);
    expect(s.outcome).toBeUndefined();
    expect(s.msg).toBe('FINAL ROUND · LANDING');
  });
  it('an Airplane still on the Current Position at the end of the round is a collision', () => {
    const p = endRound(glider({ traffic: [1, 0, 0, 0, 0, 0, 0] }));
    expect(p.outcome).toBe('crashed');
    expect(p.msg).toBe('COLLISION · FLIGHT LOST');
  });
  it('the Axis must be on a permitted Turn position when the plane advances', () => {
    const turns = [[-2, -1], null, null, null, null, null, null];
    expect(endRound(glider({ turns, axis: 0 })).outcome).toBe('crashed');
    expect(endRound(glider({ turns, axis: 0 })).msg).toBe('TURN · FLIGHT LOST');
    expect(endRound(glider({ turns, axis: -1 })).outcome).toBeUndefined();
  });
  it('warns before the round ends', () => {
    expect(annunciate(glider({ traffic: [1, 0, 0, 0, 0, 0, 0] }), false).text).toBe('TRAFFIC · CLEAR BEFORE END OF ROUND');
    expect(annunciate(glider(), false).text).toBe('GLIDE · 1 SPACE AT END OF ROUND');
  });
  it('landing: no speed check D; with Ice Brakes every brake must be out', () => {
    const fin = glider({ round: 7, pos: 6, gear: 3, flaps: 4, brakes: 2 });
    const ids = landingChecks(fin, false, { ice: true }).map((c) => c.id);
    expect(ids).not.toContain('D');
    expect(ids).toContain('ICE');
    expect(landingChecks(fin, false, { ice: true }).every((c) => c.ok)).toBe(false);
    expect(landingChecks({ ...fin, brakes: ICE_LAST }, false, { ice: true }).every((c) => c.ok)).toBe(true);
  });
});
