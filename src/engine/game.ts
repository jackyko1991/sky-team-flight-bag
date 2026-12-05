import type { Airport } from '../content/schema';
import { getModule, MODULES } from '../modules/registry';
import { mulberry32 } from './rng';
import type { GameState, LandingCheck, ModuleContext, Reminder } from './types';

export const AXIS_CRASH = 3;

export function roundsOf(airport: Airport): number {
  return airport.altitudes.length;
}

export function altitudeOf(game: GameState, airport: Airport): number {
  return airport.altitudes[Math.min(game.round, roundsOf(airport)) - 1] ?? 0;
}

export function hasDigitalApproach(airport: Airport): boolean {
  return airport.source !== 'manual' && (airport.spaces?.length ?? 0) >= 2;
}

export function lastSpace(airport: Airport): number {
  return Math.max(0, (airport.spaces?.length ?? 1) - 1);
}

export function isFinalRound(game: GameState, airport: Airport): boolean {
  return game.round >= roundsOf(airport);
}

export interface NewGameInput {
  seed: number;
  presetNum?: number;
  airport: Airport;
  modules: string[];
}

export function createGame({ seed, presetNum, airport, modules }: NewGameInput): GameState {
  const rng = mulberry32(seed);
  const ctx: ModuleContext = { airport };
  const mods: Record<string, unknown> = {};
  // Registry order, not the order in the code, fixes the draw order.
  for (const m of MODULES) {
    if (modules.includes(m.id)) mods[m.id] = m.setup(rng, ctx);
  }
  const game: GameState = {
    v: 1,
    seed,
    presetNum,
    airportId: airport.id,
    modules: MODULES.filter((m) => modules.includes(m.id)).map((m) => m.id),
    round: 1,
    approach: 0,
    traffic: (airport.spaces ?? []).map((s) => s.traffic),
    axis: 0,
    status: 'flying',
    mods,
    reminders: [],
  };
  game.reminders = startRound(game, airport);
  return game;
}

function coreReminders(game: GameState, airport: Airport): Reminder[] {
  const out: Reminder[] = [];
  const roundsLeft = roundsOf(airport) - game.round + 1;
  if (roundsLeft === 1) out.push({ key: 'core.finalRound', severity: 'warning', source: 'core' });
  if (hasDigitalApproach(airport)) {
    const remaining = lastSpace(airport) - game.approach;
    if (remaining > 2 * roundsLeft) {
      out.push({ key: 'core.cannotReach', params: { n: remaining }, severity: 'warning', source: 'core' });
    } else if (remaining === 0 && roundsLeft > 1) {
      out.push({ key: 'core.atAirportEarly', severity: 'caution', source: 'core' });
    }
    if ((game.traffic[game.approach] ?? 0) > 0) {
      out.push({ key: 'core.trafficHere', params: { n: game.traffic[game.approach] ?? 0 }, severity: 'caution', source: 'core' });
    }
  }
  return out;
}

/** Runs round-start hooks (they may change the draft), returns this round's reminders. */
export function startRound(game: GameState, airport: Airport): Reminder[] {
  const ctx: ModuleContext = { airport };
  const out: Reminder[] = [];
  for (const id of game.modules) {
    const m = getModule(id);
    if (m?.onRoundStart) out.push(...m.onRoundStart(game, game.mods[id], ctx));
  }
  out.push(...coreReminders(game, airport));
  return out;
}

/** Ends the round and starts the next one. Does nothing in the final round (land instead). */
export function endRound(game: GameState, airport: Airport): void {
  if (game.status !== 'flying' || isFinalRound(game, airport)) return;
  const ctx: ModuleContext = { airport };
  const ended: Reminder[] = [];
  for (const id of game.modules) {
    const m = getModule(id);
    if (m?.onRoundEnd) ended.push(...m.onRoundEnd(game, game.mods[id], ctx));
  }
  game.round += 1;
  game.reminders = [...ended, ...startRound(game, airport)];
}

export type MoveHazard = 'traffic' | 'overshoot' | null;

/** What would go wrong moving n spaces forward (rules: you can't leave a space with planes, or pass the airport). */
export function moveHazard(game: GameState, airport: Airport, n: number): MoveHazard {
  if (n <= 0) return null;
  if ((game.traffic[game.approach] ?? 0) > 0) return 'traffic';
  for (let i = 1; i < n; i++) {
    if ((game.traffic[game.approach + i] ?? 0) > 0) return 'traffic';
  }
  if (game.approach + n > lastSpace(airport)) return 'overshoot';
  return null;
}

/** Moves forward; with a hazard the flight ends in a crash (the player confirmed it). */
export function moveApproach(game: GameState, airport: Airport, n: number): void {
  if (game.status !== 'flying') return;
  if (moveHazard(game, airport, n)) {
    game.status = 'crashed';
    return;
  }
  game.approach = Math.min(lastSpace(airport), game.approach + n);
  game.reminders = game.reminders.filter((r) => r.key !== 'core.trafficHere');
}

export function clearTraffic(game: GameState, space: number): boolean {
  if ((game.traffic[space] ?? 0) <= 0) return false;
  game.traffic[space] = (game.traffic[space] ?? 0) - 1;
  if (space === game.approach && game.traffic[space] === 0) {
    game.reminders = game.reminders.filter((r) => r.key !== 'core.trafficHere');
  }
  return true;
}

export function setAxis(game: GameState, axis: number): void {
  if (game.status !== 'flying') return;
  game.axis = Math.max(-AXIS_CRASH, Math.min(AXIS_CRASH, axis));
  if (Math.abs(game.axis) >= AXIS_CRASH) game.status = 'crashed';
}

/** Checks the app can work out. The physical-board checks (gear, flaps, brakes) are ticked by players. */
export function autoLandingChecks(game: GameState, airport: Airport): LandingCheck[] {
  const checks: LandingCheck[] = [{ key: 'land.axisLevel', ok: game.axis === 0 }];
  if (hasDigitalApproach(airport)) {
    checks.unshift(
      { key: 'land.atAirport', ok: game.approach === lastSpace(airport) },
      { key: 'land.trafficClear', ok: game.traffic.every((t) => t === 0) },
    );
  }
  const ctx: ModuleContext = { airport };
  for (const id of game.modules) {
    const m = getModule(id);
    if (m?.landingChecks) checks.push(...m.landingChecks(game, game.mods[id], ctx));
  }
  return checks;
}

export const MANUAL_LANDING_CHECKS = ['land.gear', 'land.flaps', 'land.brakes'] as const;
