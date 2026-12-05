import { getAirport, getPreset } from '../content';
import type { Airport } from '../content/schema';
import * as engine from '../engine/game';
import { decodeAnyCode, encodeLongCode, encodeShortCode, randomSeed } from '../engine/sync';
import type { GameState } from '../engine/types';

const KEY = 'stc.flight';
const UNDO_LIMIT = 50;

export interface FlightSetup {
  seed: number;
  presetNum?: number;
  airportId: string;
  modules: string[];
}

interface Stored {
  setup: FlightSetup;
  game: GameState;
  undo: GameState[];
}

function load(): Stored | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as Stored;
    return getAirport(data.setup.airportId) ? data : null;
  } catch {
    return null;
  }
}

/** The flight on this device. The console plays it; other roles only read its setup. */
export const flight = $state<{ current: Stored | null }>({ current: load() });

$effect.root(() => {
  $effect(() => {
    const snap = $state.snapshot(flight.current);
    if (snap) localStorage.setItem(KEY, JSON.stringify(snap));
    else localStorage.removeItem(KEY);
  });
});

export function airportOf(setup: FlightSetup): Airport {
  const a = getAirport(setup.airportId);
  if (!a) throw new Error(`unknown airport ${setup.airportId}`);
  return a;
}

export function shareCode(setup: FlightSetup): string {
  return setup.presetNum !== undefined ? encodeShortCode(setup.presetNum, setup.seed) : encodeLongCode(setup);
}

export function startFlight(setup: FlightSetup): void {
  const game = engine.createGame({ ...setup, airport: airportOf(setup) });
  flight.current = { setup, game, undo: [] };
}

export function newPresetFlight(presetNum: number): void {
  const p = getPreset(presetNum);
  if (!p) throw new Error(`unknown preset ${presetNum}`);
  startFlight({ seed: randomSeed(), presetNum, airportId: p.airportId, modules: p.modules });
}

export type JoinResult = 'ok' | 'invalid' | 'unknown';

/** Rebuilds the same setup from a short or long code. */
export function joinFlight(code: string): JoinResult {
  const d = decodeAnyCode(code);
  if (!d) return 'invalid';
  let setup: FlightSetup;
  if (d.preset !== undefined) {
    const p = getPreset(d.preset);
    if (!p) return 'unknown';
    setup = { seed: d.seed, presetNum: d.preset, airportId: p.airportId, modules: p.modules };
  } else {
    setup = { seed: d.seed, airportId: d.airportId ?? '', modules: d.modules ?? [] };
  }
  if (!getAirport(setup.airportId)) return 'unknown';
  startFlight(setup);
  return 'ok';
}

export function endFlight(): void {
  flight.current = null;
}

/** Applies a change to the game with an undo snapshot. */
export function act(change: (game: GameState, airport: Airport) => void): void {
  const cur = flight.current;
  if (!cur) return;
  const before = $state.snapshot(cur.game) as GameState;
  change(cur.game, airportOf(cur.setup));
  cur.undo = [...cur.undo, before].slice(-UNDO_LIMIT);
}

export function undo(): void {
  const cur = flight.current;
  if (!cur || cur.undo.length === 0) return;
  const prev = cur.undo[cur.undo.length - 1] as GameState;
  cur.undo = cur.undo.slice(0, -1);
  cur.game = prev;
}

/** Setup as first drawn (for pilot / info screens, which don't follow live play). */
export function initialState(setup: FlightSetup): GameState {
  return engine.createGame({ ...setup, airport: airportOf(setup) });
}
