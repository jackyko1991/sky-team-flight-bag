import type { FlightState, Patch } from './flight';

/**
 * The patch that undoes `patch` on state `s`: the old value of every key it changes, and nothing else.
 * Undo keeps these instead of whole snapshots, so undoing on one device never overwrites
 * what another device changed meanwhile (live sync).
 */
export function inversePatch(s: FlightState, patch: Patch): Patch {
  const inv: Record<string, unknown> = {};
  for (const k of Object.keys(patch)) {
    const v = (s as unknown as Record<string, unknown>)[k];
    inv[k] = v === undefined ? undefined : structuredClone(v);
  }
  return inv as Patch;
}
