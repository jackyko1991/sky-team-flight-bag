import { newFlight, REROLL_ALTS, type FlightState, type Patch } from '../engine/flight';
import { inversePatch } from '../engine/patch';
import { encodeRoom, type Mode, type RoomData, type Setup } from '../engine/room';
import { MODULES } from '../data/modules';
import { AIRPORTS, CARDS, cardById, type Card } from '../data/scenarios';
import { approachByRef } from '../data/approach';

const KEY = 'fb.flight';
const MAX_UNDO = 100;

export const roomData: RoomData = {
  cards: CARDS.map((c) => c.id),
  airports: AIRPORTS.map(([code]) => code),
  modules: MODULES.map((m) => ({ id: m.id, version: m.version })),
};

interface Stored {
  setup: Setup | null;
  code: string | null;
  s: FlightState;
  /** Undo steps: inverse patches of this device's own actions (older saves hold whole snapshots, which work the same). */
  hist: Patch[];
}

function load(): Stored {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Stored | null;
    if (raw?.s) return { ...raw, s: { ...newFlight(), ...raw.s } };
  } catch { /* fall through */ }
  return { setup: null, code: null, s: newFlight(), hist: [] };
}

export const flight = $state<Stored>(load());

$effect.root(() => {
  $effect(() => {
    localStorage.setItem(KEY, JSON.stringify($state.snapshot(flight)));
  });
});

// Other tabs or windows of this browser (e.g. the panel in one window, Kerosene in another) follow each change at once.
// Separate devices share only the room code, not live state: there is no server.
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY || !e.newValue) return;
    Object.assign(flight, load());
  });
}

/** Room-code mode, from the card's box: no card means a Clear Skies custom route. */
export function modeOf(card: Card | null | undefined): Mode {
  if (!card || card.box === 'cs') return 'cs';
  return card.box === 'turbulence' ? 'turbulence' : 'base';
}

/** Modules a Custom game may add on top of the card, by mode. */
export const ADDABLE: Record<Mode, string[]> = {
  base: ['kerosene', 'intern', 'wind', 'leak', 'realtime', 'ice'],
  turbulence: ['realtime', 'alarms', 'heading'],
  cs: ['seatbelt', 'kerosene', 'wind', 'heading'],
  solo: ['kerosene', 'wind', 'heading'],
};

/**
 * The one way to build a flight: a scenario card (or a Clear Skies custom route, card = null)
 * plus the pre-flight choices. "Fly this", an imported card and the scenario designer all use it.
 */
export function buildSetup(o: { card: string | null; route?: { dep: string; arr: string }; extras?: string[]; printed?: string[]; devices?: number }): Setup {
  const card = o.card ? cardById(o.card) : null;
  return {
    mode: modeOf(card),
    card: card?.id ?? null,
    route: card ? undefined : o.route,
    extras: o.extras ?? [],
    printed: o.printed ?? [],
    devices: o.devices ?? 2,
  };
}

export function cardOf(setup: Setup | null): Card | undefined {
  return setup?.card ? cardById(setup.card) : undefined;
}

/** Modules the scenario locks on (Clear Skies custom routes use planes + pilots). */
export function lockedModules(setup: Setup | null): string[] {
  if (!setup) return [];
  if (setup.card === null) return ['planes', 'pilots'];
  return cardOf(setup)?.modules ?? [];
}

export function activeModules(setup: Setup | null = flight.setup): string[] {
  if (!setup) return [];
  return [...new Set([...lockedModules(setup), ...setup.extras])];
}

export function hasModule(id: string): boolean {
  return activeModules().includes(id);
}

/** "NZIR · Ice Runway" or "YUL → KEF". */
export function flightTitle(setup: Setup | null = flight.setup): { code: string; name: string } {
  if (!setup) return { code: '—', name: 'No flight' };
  if (setup.card === null && setup.route) return { code: `${setup.route.dep} → ${setup.route.arr}`, name: 'Custom route' };
  const c = cardOf(setup);
  if (!c) return { code: '—', name: '' };
  return c.dep ? { code: `${c.dep} → ${c.arr}`, name: c.name } : { code: c.code, name: c.name };
}

export function startFlight(setup: Setup): string {
  const code = encodeRoom(setup, roomData);
  const mods = activeModules(setup);
  flight.setup = setup;
  flight.code = code;
  const card = cardOf(setup);
  const track = approachByRef(card?.track);
  // Start altitude first: the round-1 Reroll token depends on it.
  let startAlt = mods.includes('alt5000') ? 5000 : 6000;
  for (const step of card?.setup ?? []) if (step.op === 'startAltitude') startAlt = step.feet;
  // Altitude Track side: red/black scenarios use the side with fewer Reroll tokens.
  const dark = /-(red|black)(@|$)/.test(card?.track ?? '');
  const s = newFlight({ startAlt, spaces: track ? track.spaces.length - 1 : undefined, rerollAt: dark ? REROLL_ALTS.redBlack : REROLL_ALTS.greenYellow });
  // The card's Approach Track: Airplane tokens, Traffic icons and Turn tabs, space 1 = start.
  if (track) {
    s.traffic = track.spaces.map((sp) => sp.airplanes ?? 0);
    s.trafficDice = track.spaces.map((sp) => sp.trafficIcons ?? 0);
    s.turns = track.spaces.map((sp) => sp.turn ?? null);
  }
  // The card's ADDITIONAL SETUP: planes on given spaces (space 1 = start), lower start altitude.
  for (const step of card?.setup ?? []) {
    if (step.op === 'traffic') for (const n of step.spaces) if (n - 1 < s.traffic.length) s.traffic[n - 1] = (s.traffic[n - 1] ?? 0) + 1;
  }
  flight.s = s;
  flight.hist = [];
  return code;
}

/** Join a flight decoded from a room code (keeps local progress if it's the same flight). */
export function joinFlight(setup: Setup, code: string): void {
  if (flight.code === code) return;
  startFlight(setup);
}

/** Listeners for each change made on this device (live sync pushes them). */
const changeListeners = new Set<(patch: Patch) => void>();
export function onChange(fn: (patch: Patch) => void): () => void {
  changeListeners.add(fn);
  return () => changeListeners.delete(fn);
}
function changed(patch: Patch): void {
  for (const fn of changeListeners) fn(patch);
}

export function apply(patch: Patch): void {
  if (Object.keys(patch).length === 0) return;
  flight.hist = [...flight.hist.slice(-MAX_UNDO + 1), inversePatch($state.snapshot(flight.s) as FlightState, patch)];
  Object.assign(flight.s, patch);
  changed(patch);
}

/**
 * A change that came from another device (live sync): no undo step, and not echoed back to listeners.
 * `null` values (JSON Merge Patch deletions) clear the key.
 */
export function applyRemote(patch: Record<string, unknown>): void {
  for (const [k, v] of Object.entries(patch)) {
    (flight.s as unknown as Record<string, unknown>)[k] = v === null ? undefined : v;
  }
}

/** Change without an undo step (view settings such as radar range). */
export function setView(patch: Patch): void {
  Object.assign(flight.s, patch);
  changed(patch);
}

export function undo(): boolean {
  const prev = flight.hist.at(-1);
  if (!prev) return false;
  flight.hist = flight.hist.slice(0, -1);
  Object.assign(flight.s, prev);
  changed(prev);
  return true;
}

/** Toggle an optional module during a flight. The room code changes, so other devices must re-join. */
export function toggleExtra(id: string): void {
  if (!flight.setup || lockedModules(flight.setup).includes(id)) return;
  const extras = flight.setup.extras.includes(id) ? flight.setup.extras.filter((x) => x !== id) : [...flight.setup.extras, id];
  flight.setup = { ...flight.setup, extras };
  flight.code = encodeRoom(flight.setup, roomData);
}
