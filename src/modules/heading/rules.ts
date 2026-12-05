/**
 * Heading / Bearing module, rules v0.1 (homebrew, to be play-tested).
 * Bearings are 0–15 (0 = N, 4 = E, 8 = S, 12 = W), 22.5° each.
 * Wind direction is where the wind blows FROM (aviation convention).
 */
export const BEARINGS = 16;
export const AXIS_LIMIT = 2; // drift never pushes the Axis past this
export const LANDING_TOLERANCE = 1; // bearings either side of the runway

export const COMPASS_POINTS = [
  'N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE',
  'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW',
] as const;

export type WindKind = 'head' | 'tail' | 'cross';

export interface HeadingState {
  heading: number;
  windFrom: number;
  /** 1 = breeze (speed effect only), 2 = strong (speed effect + crosswind drift). */
  windStrength: 1 | 2;
  runway: number;
}

/** 0..15 */
export function norm16(n: number): number {
  return ((n % BEARINGS) + BEARINGS) % BEARINGS;
}

/** Signed difference a − b in −7..8. */
export function signedDiff(a: number, b: number): number {
  const d = norm16(a - b);
  return d > 8 ? d - BEARINGS : d;
}

/** Where the wind comes from relative to the nose: >0 from the right, <0 from the left, 0 dead ahead, 8 from behind. */
export function relativeWind(heading: number, windFrom: number): number {
  return signedDiff(windFrom, heading);
}

export function windKind(heading: number, windFrom: number): WindKind {
  const rel = Math.abs(relativeWind(heading, windFrom));
  if (rel <= 2) return 'head';
  if (rel >= 6) return 'tail';
  return 'cross';
}

/** Change to the engine total this round: tailwind speeds you up, headwind slows you down. */
export function speedModifier(kind: WindKind): number {
  return kind === 'tail' ? 1 : kind === 'head' ? -1 : 0;
}

export interface DriftResult {
  /** Requested drift direction (−1 left, +1 right, 0 none). */
  drift: number;
  /** Axis after drift. */
  axis: number;
  /** True when drift was stopped at the ±2 limit. */
  blocked: boolean;
}

/**
 * Start of round. A strong crosswind lifts the wing it hits, so the plane banks away from it:
 * wind from the right → Axis drifts 1 to the left. Drift stops at ±2 and never causes a crash.
 */
export function crosswindDrift(state: HeadingState, axis: number): DriftResult {
  if (state.windStrength < 2 || windKind(state.heading, state.windFrom) !== 'cross') {
    return { drift: 0, axis, blocked: false };
  }
  const drift = relativeWind(state.heading, state.windFrom) > 0 ? -1 : 1;
  const target = axis + drift;
  if (Math.abs(target) > AXIS_LIMIT) return { drift, axis, blocked: true };
  return { drift, axis: target, blocked: false };
}

/** End of round: the bank angle sets the turn rate. Axis +2 turns 2 bearings clockwise. */
export function turn(heading: number, axis: number): number {
  return norm16(heading + axis);
}

export function isAligned(heading: number, runway: number): boolean {
  return Math.abs(signedDiff(heading, runway)) <= LANDING_TOLERANCE;
}

export function bearingDegrees(b: number): number {
  return norm16(b) * 22.5;
}

/** Runway designator style label, e.g. bearing 12 (270°) → "27". */
export function runwayNumber(b: number): string {
  const n = Math.round(bearingDegrees(b) / 10) || 36;
  return String(n).padStart(2, '0');
}
