import type { Airport, LocalText } from '../content/schema';
import type { Rng } from './rng';

export type Severity = 'info' | 'caution' | 'warning';

/** A line in the annunciator strip: text is an i18n key plus params. */
export interface Reminder {
  key: string;
  params?: Record<string, string | number>;
  severity: Severity;
  /** Module that produced it (for grouping and colour). */
  source: string;
}

export type FlightStatus = 'flying' | 'landed' | 'crashed';

export interface GameState {
  v: 1;
  seed: number;
  presetNum?: number;
  airportId: string;
  modules: string[];
  /** 1-based round number. */
  round: number;
  /** Index on the approach track (0 = start, last = airport). */
  approach: number;
  /** Planes per approach space, copied from the airport and edited during play. */
  traffic: number[];
  /** Axis (tilt) position: negative = banked left. A crash happens at ±3. */
  axis: number;
  status: FlightStatus;
  /** Per-module state, keyed by module id. */
  mods: Record<string, unknown>;
  /** Reminders for the current round. */
  reminders: Reminder[];
}

export interface LandingCheck {
  key: string;
  params?: Record<string, string | number>;
  ok: boolean;
}

export interface ModuleContext {
  airport: Airport;
}

/** Mechanics are TypeScript; content is JSON. Hooks mutate a draft copy of the state. */
export interface ModulePlugin<S = unknown> {
  id: string;
  source: 'official' | 'clearSkies' | 'community' | 'homebrew';
  name: LocalText;
  summary: LocalText;
  setup(rng: Rng, ctx: ModuleContext): S;
  onRoundStart?(game: GameState, state: S, ctx: ModuleContext): Reminder[];
  onRoundEnd?(game: GameState, state: S, ctx: ModuleContext): Reminder[];
  /** Extra checks that must pass for a safe landing. */
  landingChecks?(game: GameState, state: S, ctx: ModuleContext): LandingCheck[];
}
