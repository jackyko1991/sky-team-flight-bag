/**
 * Flight rules the panel needs, as pure functions over a plain state object.
 * Only what is fiddly on paper; the physical board stays the source of truth.
 */
/** Version of the FlightState shape, for saved flights and live sync. Bump when a field changes meaning. */
export const FLIGHT_SCHEMA = 1;

export interface FlightState {
  /** FLIGHT_SCHEMA when the state was made. Optional for flights saved before versioning. */
  v?: number;
  round: number;
  /** Starting altitude in feet (6000, or 5000 with the Altitude 5000 module). */
  startAlt: number;
  /** Axis position, -3 (crash left) … +3 (crash right). Negative = toward the pilot (left). */
  axis: number;
  engB: number;
  engO: number;
  /** Aerodynamics markers: speed below blue = no move, up to orange = 1 space, above = 2. Match your board. */
  blue: number;
  orange: number;
  /** Position on the approach track: index into traffic[]; the last index is the airport. */
  pos: number;
  traffic: number[];
  /** Traffic die icons printed on each approach space (an approach track effect, not a module). */
  trafficDice: number[];
  /** Turn tab on each space: permitted Axis positions (-2 … +2), or null for no tab. Optional for flights saved before Turns. */
  turns?: (number[] | null)[];
  /** Traffic planes added from the current space this round. */
  trafficAdded: number;
  fuel: number;
  /** Wind ring: spaces turned clockwise from the white centre space (unbounded). */
  windTurn: number;
  /** Wind already turned this round. */
  windDone: boolean;
  /** Head-on wind (the card puts the Wind Ring on upside down): every wind value is reversed. */
  windHeadOn?: boolean;
  /** Glide (no engines, e.g. TER): no engine speed; the plane advances exactly 1 space at the end of every round. */
  glide?: boolean;
  belt: boolean;
  /** Reroll tokens in the supply (top left of the Control Panel). Optional for flights saved before rerolls. */
  rerolls?: number;
  /** Altitudes (feet) whose Reroll token is still on the Altitude Track. */
  rerollAt?: number[];
  /** Landing Gear switches showing green (0–3). Each one moved the blue Aerodynamics marker. */
  gear?: number;
  /** Flaps switches showing green (0–4). Each one moved the orange Aerodynamics marker. */
  flaps?: number;
  /** Brakes deployed: 0 off, 1 LO (2), 2 MED (4), 3 MAX (6). With Ice Brakes: 0 start, then 1–4 = 2, 3, 4, 5. */
  brakes?: number;
  /** Solo variant (S. Couture): dice placed this round, 0–8. Undefined on a two-pilot flight. */
  soloPlaced?: number;
  /** Coffee tokens in reserve from Concentration spaces (0–3). Optional for flights saved before Coffee. */
  coffee?: number;
  /** Tracks view: where the plane (Axis) is kept. 'board' (default): the app shows the tracks only. 'app': the app also tracks the Axis and checks Turns. */
  plane?: 'board' | 'app';
  /** Set once the flight ends: lost short of the airport, or after the landing check. */
  outcome?: 'landed' | 'crashed' | null;
  /** Radar range in spaces. */
  range: number;
  msg: string | null;
}

export const RANGES = [2, 4, 6, 8];
export const WIND_SPACES = 20;
/** Wind ring values by distance from the top (white) space, read from the physical ring: +3 at top, -3 at bottom. */
export const WIND_VALUES = [3, 3, 2, 2, 1, 0, -1, -2, -2, -3, -3];

/** Reroll icons on each side of the Altitude Track. */
export const REROLL_ALTS = { greenYellow: [6000, 2000], redBlack: [6000] } as const;
export type AltitudeSide = keyof typeof REROLL_ALTS;

/** Altitude Track side: the card's own choice (Ready to Play names it), else red/black tracks use the red/black side. */
export function altitudeSide(track?: string, side?: AltitudeSide): AltitudeSide {
  return side ?? (/-(red|black)(@|$)/.test(track ?? '') ? 'redBlack' : 'greenYellow');
}

export function newFlight(opts: { startAlt?: number; spaces?: number; rerollAt?: readonly number[] } = {}): FlightState {
  const spaces = opts.spaces ?? 7;
  const s: FlightState = {
    v: FLIGHT_SCHEMA, round: 1, startAlt: opts.startAlt ?? 6000, axis: 0, engB: 3, engO: 3, blue: 5, orange: 9,
    pos: 0, traffic: Array.from({ length: spaces + 1 }, () => 0), trafficDice: Array.from({ length: spaces + 1 }, () => 0), trafficAdded: 0, fuel: 20,
    windTurn: 0, windDone: false, belt: false, coffee: 0, range: 4, msg: null,
    // Spaces above the start altitude are never reached, so their tokens stay off the tape.
    rerolls: 0, rerollAt: (opts.rerollAt ?? REROLL_ALTS.greenYellow).filter((ft) => ft <= (opts.startAlt ?? 6000)),
  };
  // Round 1: take the token on the starting altitude, if there is one.
  return { ...s, ...collectReroll(s) };
}

/** Start of a round: a Reroll token on the Current Altitude goes to the supply. */
export function collectReroll(s: FlightState): Patch {
  const a = altitude(s);
  if (!s.rerollAt?.includes(a)) return {};
  return { rerolls: (s.rerolls ?? 0) + 1, rerollAt: s.rerollAt.filter((x) => x !== a) };
}

/** Add a Reroll token by hand (to match the board, e.g. one taken without the app). */
export function addReroll(s: FlightState): Patch {
  return { rerolls: (s.rerolls ?? 0) + 1, msg: null };
}

/** Spend one Reroll token: both players may reroll any of the dice still behind their screens. */
export function spendReroll(s: FlightState): Patch {
  if (!s.rerolls) return { msg: 'NO REROLL TOKEN' };
  return { rerolls: s.rerolls - 1, msg: 'REROLL · BOTH PLAYERS' };
}

/** Who plays first this round, from the arrow on the Current Altitude: Pilot at 6000, 4000, 2000 and 0. */
export const firstPlayer = (s: FlightState): 'pilot' | 'copilot' => ((altitude(s) / 1000) % 2 === 0 ? 'pilot' : 'copilot');

export const rounds = (s: FlightState): number => s.startAlt / 1000 + 1;
export const altitude = (s: FlightState): number => Math.max(0, s.startAlt - (s.round - 1) * 1000);
export const lastRound = (s: FlightState): boolean => s.round >= rounds(s);
export const toGo = (s: FlightState): number => s.traffic.length - 1 - s.pos;

export function windIndex(turn: number): number {
  return ((turn % WIND_SPACES) + WIND_SPACES) % WIND_SPACES;
}
export function windValue(turn: number): number {
  const i = windIndex(turn);
  return WIND_VALUES[Math.min(i, WIND_SPACES - i)] as number;
}

/** The wind value now in play: the ring's value, reversed when the ring is upside down (head-on wind). */
export function windNow(s: Pick<FlightState, 'windTurn' | 'windHeadOn'>): number {
  const v = windValue(s.windTurn);
  return s.windHeadOn ? -v : v;
}

export function speed(s: FlightState, windOn: boolean): number {
  if (s.glide) return 0;
  return s.engB + s.engO + (windOn ? windNow(s) : 0);
}

export function moves(s: FlightState, windOn: boolean): 0 | 1 | 2 {
  if (s.glide) return 1;
  const v = speed(s, windOn);
  return v < s.blue ? 0 : v <= s.orange ? 1 : 2;
}

/** Ideal altitude for the profile: a straight descent to 0 at the last round. */
export function idealAltitude(s: FlightState): number {
  const n = rounds(s);
  return Math.round((s.startAlt * (1 - (s.round - 1) / (n - 1))) / 100) * 100;
}

export type Patch = Partial<FlightState>;

/** What would go wrong if you advanced now: the first screen you leave that has traffic, or the Airport. */
export function advanceBreach(s: FlightState, windOn: boolean): 'collision' | 'overshoot' | null {
  const n = moves(s, windOn), last = s.traffic.length - 1;
  for (let k = 0; k < n; k++) {
    if (s.pos + k >= last) return 'overshoot';
    if (s.traffic[s.pos + k]) return 'collision';
  }
  return null;
}

/**
 * Advance the Approach Track one space at a time (Rulebook p.6). Before each step the
 * Current Position screen must be clear of Airplane tokens (else Collision) and must not
 * be the Airport (else Overshoot). Planes on the spaces ahead are fine: they only matter
 * once they are on your Current Position. Returns the patch, or a message if blocked.
 */
/** Brake marker value by level. The Ice Brakes track ends past the 5, which reads as 6. */
export const BRAKE_VALUES = [0, 2, 4, 6] as const;
export const BRAKE_NAMES = ['OFF', 'LO', 'MED', 'MAX'] as const;
/** Ice Brakes track (Flight Log p.5): the marker starts left of the 2; each pair of equal dice moves it one space. */
export const ICE_BRAKE_VALUES = [0, 2, 3, 4, 5] as const;
export const ICE_LAST = ICE_BRAKE_VALUES.length - 1;
/** The number of the last Brake space deployed (0 = none). The red marker sits just past it. */
export const brakeValue = (s: FlightState, o: { ice?: boolean } = {}): number =>
  (o.ice ? ICE_BRAKE_VALUES[s.brakes ?? 0] : BRAKE_VALUES[s.brakes ?? 0]) ?? 0;
/**
 * Speed must be less than the red Brake marker's position (R1 p.7, p.11). The marker sits between
 * the last deployed number and the next one (2nd Brake = between 4 and 5), so Speed up to that number stops.
 */
export const stops = (s: FlightState, windOn: boolean, o: { ice?: boolean } = {}): boolean => {
  const b = brakeValue(s, o);
  return b > 0 && speed(s, windOn) <= b;
};

/** Rounds in which the plane can still advance, this one included (none in the final round). */
export const roundsLeft = (s: FlightState): number => Math.max(0, rounds(s) - s.round);

/** Where the plane is against the landing: at the airport early, short of it, or fine. */
export function profile(s: FlightState): 'final' | 'holding' | 'unreachable' | 'behind' | 'on' {
  if (lastRound(s)) return 'final';
  const g = toGo(s), left = roundsLeft(s);
  if (g === 0) return 'holding';
  if (g > 2 * left) return 'unreachable';
  if (g > left) return 'behind';
  return 'on';
}

export function fly(s: FlightState, windOn: boolean): Patch {
  if (s.outcome) return { msg: s.outcome === 'landed' ? 'LANDED' : 'FLIGHT LOST' };
  if (lastRound(s)) return { msg: 'FINAL ROUND · NO ADVANCE' };
  if (s.glide) return { msg: 'GLIDE · ADVANCES AT END OF ROUND' };
  if (toGo(s) === 0) return { msg: 'HOLDING · REDUCE SPEED' };
  const n = moves(s, windOn);
  if (n === 0) return { msg: 'HOLD · NO MOVE' };
  const b = advanceBreach(s, windOn);
  if (b === 'overshoot') return { msg: 'OVERSHOOT' };
  if (b === 'collision') return { msg: 'COLLISION · CLEAR TRAFFIC FIRST' };
  if (turnBreach(s, windOn) >= 0) return { msg: 'TURN · AXIS NOT PERMITTED' };
  return { pos: s.pos + n, msg: null };
}

export function endRound(s: FlightState): Patch {
  if (s.outcome) return {};
  if (lastRound(s)) return { msg: 'FINAL · LANDING CHECKS' };
  if (s.glide) {
    // Gliding: the plane advances 1 space now, under the same Collision, Overshoot and Turn rules as a normal advance.
    const b = advanceBreach(s, false);
    if (b === 'collision') return { outcome: 'crashed', msg: 'COLLISION · FLIGHT LOST' };
    if (b === 'overshoot') return { outcome: 'crashed', msg: 'OVERSHOOT · FLIGHT LOST' };
    if (turnBreach(s, false) >= 0) return { outcome: 'crashed', msg: 'TURN · FLIGHT LOST' };
    s = { ...s, pos: s.pos + 1 };
  }
  const next = { ...s, round: s.round + 1 };
  const base: Patch = { round: next.round, windDone: false, trafficAdded: 0, msg: null, ...(s.glide ? { pos: s.pos } : {}), ...(s.soloPlaced !== undefined ? { soloPlaced: 0 } : {}), ...collectReroll(next) };
  // The Airplane image reaches the Current Altitude screen: the final round needs the Airport in the Current Position.
  if (lastRound(next)) return toGo(s) > 0 ? { ...base, outcome: 'crashed', msg: 'CRASH · SHORT OF AIRPORT' } : { ...base, msg: 'FINAL ROUND · LANDING' };
  return base;
}

export interface LandingCheck { id: 'A' | 'B' | 'C' | 'D' | 'ICE'; ok: boolean }
/**
 * End of the final round: you win when every check passes (R1 p.11, A–D).
 * Ice Brakes (Flight Log p.5) adds one more: the Brake marker must reach the end of the track (all four spaces).
 */
export function landingChecks(s: FlightState, windOn: boolean, o: { ice?: boolean } = {}): LandingCheck[] {
  const checks: LandingCheck[] = [
    { id: 'A', ok: s.traffic.every((n) => n === 0) },
    { id: 'B', ok: (s.gear ?? 0) >= 3 && (s.flaps ?? 0) >= 4 },
    { id: 'C', ok: s.axis === 0 },
    { id: 'D', ok: stops(s, windOn, o) },
  ];
  // Gliding: no engine speed, so check D does not apply; the brakes still have to be out (Ice Brakes: all of them).
  if (s.glide) checks.pop();
  if (o.ice) checks.push({ id: 'ICE', ok: (s.brakes ?? 0) >= ICE_LAST });
  return checks;
}

export const COFFEE_MAX = 3;
/** Coffee tokens: a die on a Concentration space adds one (never more than 3); each one spent changes a die by 1. */
export function setCoffee(s: FlightState, delta: number): Patch {
  return { coffee: Math.max(0, Math.min(COFFEE_MAX, (s.coffee ?? 0) + delta)), msg: null };
}

/** Gear and Flaps switches: each one moves its Aerodynamics marker one space (blue for Gear, orange for Flaps). */
export function setSwitches(s: FlightState, kind: 'gear' | 'flaps', n: number): Patch {
  const max = kind === 'gear' ? 3 : 4;
  const v = Math.max(0, Math.min(max, n)), d = v - (s[kind] ?? 0);
  if (kind === 'gear') return { gear: v, blue: Math.max(2, Math.min(s.orange, s.blue + d)), msg: null };
  return { flaps: v, orange: Math.max(s.blue, Math.min(18, s.orange + d)), msg: null };
}

export function setAxis(s: FlightState, delta: number): Patch {
  return { axis: Math.max(-3, Math.min(3, s.axis + delta)), msg: null };
}

export function clearTraffic(s: FlightState, index: number): Patch {
  if (!s.traffic[index]) return {};
  const traffic = s.traffic.slice();
  traffic[index] = (traffic[index] as number) - 1;
  return { traffic, msg: 'RADIO · TRAFFIC CLEARED' };
}

/** Wind module: after the Axis phase, turn one space per Axis step toward that side. */
export function turnWind(s: FlightState): Patch {
  if (s.windDone) return {};
  return { windTurn: s.windTurn + s.axis, windDone: true };
}

/** Kerosene: spend the die placed on kerosene, or 6 with no die. */
export function spendKerosene(s: FlightState, die: number | null): Patch {
  return { fuel: Math.max(0, s.fuel - (die ?? 6)) };
}

/** Kerosene leak: lose the gap between the engine dice, plus 1. */
export function leakLoss(s: FlightState): number {
  return Math.abs(s.engB - s.engO) + 1;
}

/** Turn tab on a space (null if none). */
export const turnAt = (s: FlightState, index: number): number[] | null => s.turns?.[index] ?? null;

/**
 * Turns: when you Advance the Approach Track, the Axis must be in a permitted position on the
 * Current Position screen, and on both screens you fly through when advancing 2. Moving 0 is exempt.
 * Returns the index of the first screen that would be broken, or -1.
 */
export function turnBreach(s: FlightState, windOn: boolean): number {
  const n = moves(s, windOn);
  for (let k = 0; k < n; k++) {
    const t = turnAt(s, s.pos + k);
    if (t && !t.includes(s.axis)) return s.pos + k;
  }
  return -1;
}

export type Annunciation = { text: string; level: 'normal' | 'caution' | 'warning' };

export function annunciate(s: FlightState, windOn: boolean, o: { ice?: boolean } = {}): Annunciation {
  const p = profile(s);
  const text = s.msg ?? (
    s.outcome === 'crashed' ? 'FLIGHT LOST'
    : s.outcome === 'landed' ? 'LANDED'
    : Math.abs(s.axis) >= 3 ? 'AXIS LIMIT · CRASH'
    : s.fuel === 0 ? 'OUT OF FUEL'
    : turnBreach(s, windOn) >= 0 ? 'TURN · AXIS NOT PERMITTED'
    : Math.abs(s.axis) === 2 ? 'BANK ANGLE'
    : p === 'final' && s.glide ? ((s.brakes ?? 0) >= (o.ice ? ICE_LAST : 1) ? 'FINAL · BRAKES OK' : 'FINAL · MORE BRAKES')
    : p === 'final' ? (stops(s, windOn, o) ? 'FINAL · BRAKES OK' : 'FINAL · OVERRUN RISK')
    : s.glide ? (advanceBreach(s, windOn) === 'collision' ? 'TRAFFIC · CLEAR BEFORE END OF ROUND' : advanceBreach(s, windOn) === 'overshoot' ? 'OVERSHOOT RISK' : 'GLIDE · 1 SPACE AT END OF ROUND')
    : p === 'holding' ? (moves(s, windOn) > 0 ? 'HOLDING · REDUCE SPEED' : 'HOLDING')
    : p === 'unreachable' ? 'CANNOT REACH AIRPORT'
    : advanceBreach(s, windOn) === 'collision' ? 'TRAFFIC · CLEAR BEFORE ADVANCING'
    : advanceBreach(s, windOn) === 'overshoot' ? 'OVERSHOOT RISK · SLOW DOWN'
    : (s.traffic[s.pos + 1] ?? 0) > 0 && moves(s, windOn) > 0 ? 'TRAFFIC NEXT SPACE'
    : p === 'behind' ? 'BEHIND PROFILE · SPEED UP'
    : 'APPROACH NORMAL');
  const level = /CRASH|COLLISION|OVERSHOOT|OUT OF FUEL|NOT PERMITTED|LOST|CANNOT|OVERRUN/.test(text) ? 'warning'
    : /BANK|TRAFFIC|BEHIND|HOLD|SEATBELT|LOW FUEL|RISK|NO ADVANCE|LANDING CHECKS|MORE BRAKES/.test(text) ? 'caution' : 'normal';
  return { text, level };
}

/** Traffic icons on the current space: roll that many traffic dice at the start of the round. */
export const trafficToRoll = (s: FlightState): number => Math.max(0, (s.trafficDice[s.pos] ?? 0) - s.trafficAdded);

/**
 * Traffic die: each roll adds a plane on the space the die shows, counting the current
 * position as 1. Past the end of the track, the plane goes on the last space (the airport).
 */
export function rollTraffic(s: FlightState, rolls: number[]): Patch {
  const traffic = s.traffic.slice();
  const last = traffic.length - 1;
  for (const r of rolls) {
    const i = Math.min(last, s.pos + r - 1);
    traffic[i] = (traffic[i] ?? 0) + 1;
  }
  return { traffic, trafficAdded: s.trafficAdded + rolls.length, msg: `TRAFFIC ${rolls.join(' · ')} · PLANE ADDED` };
}

/** Track editing (match your physical approach track). */
export function setTrackLength(s: FlightState, spacesToGo: number): Patch {
  const len = Math.max(1, Math.min(14, spacesToGo)) + s.pos + 1;
  const fit = (a: number[]): number[] => Array.from({ length: len }, (_, i) => a[i] ?? 0);
  return { traffic: fit(s.traffic), trafficDice: fit(s.trafficDice), turns: Array.from({ length: len }, (_, i) => s.turns?.[i] ?? null) };
}

export function setSpace(s: FlightState, index: number, key: 'traffic' | 'trafficDice', delta: number): Patch {
  const a = s[key].slice();
  a[index] = Math.max(0, Math.min(key === 'traffic' ? 4 : 3, (a[index] ?? 0) + delta));
  return { [key]: a };
}
