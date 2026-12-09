import { altitudeSide, newFlight, REROLL_ALTS, type FlightState } from '../engine/flight';
import { approachByRef } from './approach';
import type { Card } from './scenarios';

/**
 * The starting flight state for a card and its active modules: start altitude (and the round-1 Reroll token),
 * Altitude Track side, the card's Approach Track (planes, Traffic icons, Turn tabs; space 1 = start),
 * then the card's ADDITIONAL SETUP steps on top; `solo` adds the solo-variant step tracker. Pure, so it can be tested.
 */
export function flightFromCard(card: Card | undefined, mods: readonly string[], opts: { solo?: boolean } = {}): FlightState {
  const track = approachByRef(card?.track);
  // Start altitude first: the round-1 Reroll token depends on it.
  let startAlt = mods.includes('alt5000') ? 5000 : 6000;
  for (const step of card?.setup ?? []) if (step.op === 'startAltitude') startAlt = step.feet;
  // Altitude Track side: red/black scenarios use the side with fewer Reroll tokens.
  const s = newFlight({ startAlt, spaces: track ? track.spaces.length - 1 : undefined, rerollAt: REROLL_ALTS[altitudeSide(card?.track, card?.altitudeSide)] });
  if (track) {
    s.traffic = track.spaces.map((sp) => sp.airplanes ?? 0);
    s.trafficDice = track.spaces.map((sp) => sp.trafficIcons ?? 0);
    s.turns = track.spaces.map((sp) => sp.turn ?? null);
  }
  for (const step of card?.setup ?? []) {
    if (step.op === 'windHeadOn') s.windHeadOn = true;
    if (step.op === 'noEngines') s.glide = true;
    if (step.op === 'traffic') for (const n of step.spaces) if (n - 1 < s.traffic.length) s.traffic[n - 1] = (s.traffic[n - 1] ?? 0) + 1;
  }
  if (opts.solo) s.soloPlaced = 0;
  return s;
}
