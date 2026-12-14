/**
 * Tracks view: the Approach and Altitude cards, as printed. Players scroll them by hand like the real cards;
 * the app keeps only what changes on them: Airplane tokens on the Approach card, Reroll tokens on the Altitude card.
 */
import { REROLL_ALTS, type AltitudeSide, type FlightState, type Patch } from './flight';

export interface ApproachSpace {
  i: number;
  airplanes: number;
  /** Traffic icons printed on the space. */
  icons: number;
  /** Turn tab: permitted Axis positions (−2 … +2), or null. */
  turn: number[] | null;
  airport: boolean;
}

/** One row per Approach Track space, from the start (index 0) to the Airport. */
export function approachSpaces(s: FlightState): ApproachSpace[] {
  const last = s.traffic.length - 1;
  return s.traffic.map((airplanes, i) => ({
    i, airplanes, icons: s.trafficDice[i] ?? 0, turn: s.turns?.[i] ?? null, airport: i === last,
  }));
}

/** Most Airplane tokens one space can hold in the app. */
export const MAX_PLANES = 4;

/** Tap a space: add an Airplane token (a Traffic die result). Past the limit it starts again from none. */
export function addPlane(s: FlightState, i: number): Patch {
  const traffic = s.traffic.slice();
  const n = traffic[i] ?? 0;
  traffic[i] = n >= MAX_PLANES ? 0 : n + 1;
  return { traffic, msg: null };
}

/** Tap a token: take it off (Radio). */
export function removePlane(s: FlightState, i: number): Patch {
  if (!s.traffic[i]) return {};
  const traffic = s.traffic.slice();
  traffic[i] = (traffic[i] as number) - 1;
  return { traffic, msg: null };
}

export interface AltitudeSpace {
  ft: number;
  /** Arrow on the space: who plays first that round. */
  first: 'pilot' | 'copilot';
  /** Reroll icon on this side of the card: its token still there, or taken. */
  reroll: 'token' | 'taken' | null;
  /** The last space: the plane lands. */
  landing: boolean;
}

/** The whole Altitude card, 6000 (bottom) to 0 (top), on the given side. */
export function altitudeSpaces(s: FlightState, side: AltitudeSide): AltitudeSpace[] {
  const printed: readonly number[] = REROLL_ALTS[side];
  return [6000, 5000, 4000, 3000, 2000, 1000, 0].map((ft) => ({
    ft,
    first: (ft / 1000) % 2 === 0 ? 'pilot' : 'copilot',
    reroll: !printed.includes(ft) ? null : s.rerollAt?.includes(ft) ? 'token' : 'taken',
    landing: ft === 0,
  }));
}

/** Tap a Reroll icon: take its token into the supply, or put it back (a mis-tap). */
export function toggleReroll(s: FlightState, ft: number): Patch {
  const at = s.rerollAt ?? [];
  if (at.includes(ft)) return { rerollAt: at.filter((x) => x !== ft), rerolls: (s.rerolls ?? 0) + 1, msg: null };
  return { rerollAt: [...at, ft], rerolls: Math.max(0, (s.rerolls ?? 0) - 1), msg: null };
}
