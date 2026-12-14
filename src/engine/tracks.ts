/**
 * Tracks view: the Approach and Altitude cards as the players see them on the board.
 * The board works out the speed; the app moves the plane by the number of spaces the players call.
 * With the plane in the app (`axis: true`) it also checks the Axis against Turn tabs.
 */
import {
  altitude, lastRound, profile, REROLL_ALTS, toGo, trafficToRoll, turnAt,
  type AltitudeSide, type FlightState, type Patch,
} from './flight';

export interface TracksOpts {
  /** The plane (Axis) is tracked in the app, not on the board. */
  axis: boolean;
}

/** Where a space sits against the plane: behind it (slid under the board), under it, or ahead. */
export type At = 'past' | 'current' | 'ahead';

export interface ApproachSpace {
  i: number;
  /** Spaces ahead of the Current Position (0 = on it, negative = behind). */
  ahead: number;
  at: At;
  airplanes: number;
  /** Traffic icons printed on the space. */
  icons: number;
  /** Traffic dice still to roll: on the Current Position, the icons not rolled this round; ahead, all of them; behind, none. */
  iconsLeft: number;
  turn: number[] | null;
  airport: boolean;
  /** Plane in the app: the Axis is not allowed by this space's Turn tab (checked on the Current Position only). */
  turnBad: boolean;
}

const at = (d: number): At => (d < 0 ? 'past' : d === 0 ? 'current' : 'ahead');

/** One row per Approach Track space, from the start (index 0) to the Airport. */
export function approachView(s: FlightState, o: TracksOpts): ApproachSpace[] {
  const last = s.traffic.length - 1;
  return s.traffic.map((airplanes, i) => {
    const ahead = i - s.pos, turn = turnAt(s, i);
    return {
      i, ahead, at: at(ahead), airplanes,
      icons: s.trafficDice[i] ?? 0,
      iconsLeft: ahead < 0 ? 0 : ahead === 0 ? trafficToRoll(s) : (s.trafficDice[i] ?? 0),
      turn, airport: i === last,
      turnBad: o.axis && ahead === 0 && !!turn && !turn.includes(s.axis),
    };
  });
}

export interface AltitudeSpace {
  ft: number;
  at: At;
  /** Arrow on the space: who plays first that round. */
  first: 'pilot' | 'copilot';
  /** Reroll icon on this side of the card: its token still there, or taken. */
  reroll: 'token' | 'taken' | null;
  /** The last space: the plane lands. */
  landing: boolean;
  /** False above the start altitude (Altitude 5000): the plane never flies it. */
  used: boolean;
}

/** The whole Altitude card, 6000 (bottom) to 0 (top), on the given side. */
export function altitudeView(s: FlightState, side: AltitudeSide): AltitudeSpace[] {
  const now = altitude(s), printed: readonly number[] = REROLL_ALTS[side];
  return [6000, 5000, 4000, 3000, 2000, 1000, 0].map((ft) => ({
    ft,
    at: at((now - ft) / 1000),
    first: (ft / 1000) % 2 === 0 ? 'pilot' : 'copilot',
    reroll: !printed.includes(ft) ? null : s.rerollAt?.includes(ft) ? 'token' : 'taken',
    landing: ft === 0,
    used: ft <= s.startAlt,
  }));
}

/**
 * Move the plane n spaces (1 or 2), as the players call it from the board (Rulebook p.6):
 * each screen it leaves must be clear of Airplane tokens (Collision) and must not be the Airport (Overshoot).
 * With the plane in the app, each screen it leaves must also allow the Axis (Turns).
 */
export function advance(s: FlightState, n: number, o: TracksOpts): Patch {
  if (s.outcome) return { msg: s.outcome === 'landed' ? 'LANDED' : 'FLIGHT LOST' };
  if (lastRound(s)) return { msg: 'FINAL ROUND · NO ADVANCE' };
  if (s.glide) return { msg: 'GLIDE · ADVANCES AT END OF ROUND' };
  const last = s.traffic.length - 1;
  for (let k = 0; k < n; k++) {
    const i = s.pos + k;
    if (i >= last) return { msg: 'OVERSHOOT' };
    if (s.traffic[i]) return { msg: 'COLLISION · CLEAR TRAFFIC FIRST' };
    const t = turnAt(s, i);
    if (o.axis && t && !t.includes(s.axis)) return { msg: 'TURN · AXIS NOT PERMITTED' };
  }
  return n > 0 ? { pos: s.pos + n, msg: null } : {};
}

export type Status = { text: string; level: 'normal' | 'caution' | 'warning' };

/** One line under the cards: what needs doing next, most urgent first. */
export function tracksStatus(s: FlightState, o: TracksOpts): Status {
  const roll = trafficToRoll(s);
  const turn = turnAt(s, s.pos);
  const p = profile(s);
  const text = s.msg ?? (
    s.outcome === 'crashed' ? 'FLIGHT LOST'
    : s.outcome === 'landed' ? 'LANDED'
    : o.axis && Math.abs(s.axis) >= 3 ? 'AXIS LIMIT · CRASH'
    : lastRound(s) ? 'FINAL ROUND · LANDING CHECK'
    : roll > 0 ? `ROLL ${roll} TRAFFIC ${roll === 1 ? 'DIE' : 'DICE'}`
    : s.glide ? 'GLIDE · 1 SPACE AT END OF ROUND'
    : toGo(s) === 0 ? 'AT THE AIRPORT · DO NOT ADVANCE'
    : s.traffic[s.pos] ? 'TRAFFIC · CLEAR BEFORE ADVANCING'
    : o.axis && turn && !turn.includes(s.axis) ? 'TURN · AXIS NOT PERMITTED'
    : p === 'unreachable' ? 'CANNOT REACH AIRPORT'
    : p === 'behind' ? 'BEHIND PROFILE'
    : 'APPROACH NORMAL');
  const level = /CRASH|COLLISION|OVERSHOOT|NOT PERMITTED|LOST|CANNOT/.test(text) ? 'warning'
    : /TRAFFIC|BEHIND|AIRPORT|LANDING CHECK|NO ADVANCE|GLIDE/.test(text) ? 'caution' : 'normal';
  return { text, level };
}
