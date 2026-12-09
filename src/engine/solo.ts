/**
 * Solo variant v1.0 by Sylvain Couture (Nov 2023), a fan variant: one player flies both seats.
 * The arrow on the Current Altitude picks the lead colour. Roll its 4 dice; then, until all 8 dice are placed:
 * place 1 lead die, roll 1 die of the other colour and place it. A Reroll only affects dice already rolled.
 * The app only tracks the steps; the dice stay on the board.
 */
import { firstPlayer, type FlightState } from './flight';

export const SOLO_DICE = 8;
export type DieColour = 'blue' | 'orange';

export interface SoloStep {
  lead: DieColour;
  other: DieColour;
  /** Dice placed this round (0–8). */
  placed: number;
  /** placeLead: place 1 of the rolled lead dice. rollOther: roll 1 die of the other colour and place it. */
  action: 'placeLead' | 'rollOther' | 'done';
  /** Lead dice rolled but not placed yet. */
  leadLeft: number;
  /** Other-colour dice still to roll (counting the one this step rolls). */
  otherLeft: number;
  /** Dice a Reroll token may affect right now: the unplaced lead dice, plus the other-colour die just rolled. */
  reroll: { lead: number; other: number };
}

export function soloStep(s: Pick<FlightState, 'soloPlaced' | 'round' | 'startAlt'>): SoloStep {
  const lead: DieColour = firstPlayer(s as FlightState) === 'pilot' ? 'blue' : 'orange';
  const other: DieColour = lead === 'blue' ? 'orange' : 'blue';
  const placed = Math.min(SOLO_DICE, Math.max(0, s.soloPlaced ?? 0));
  const half = SOLO_DICE / 2;
  if (placed >= SOLO_DICE) return { lead, other, placed, action: 'done', leadLeft: 0, otherLeft: 0, reroll: { lead: 0, other: 0 } };
  if (placed % 2 === 0) {
    const leadLeft = half - placed / 2;
    return { lead, other, placed, action: 'placeLead', leadLeft, otherLeft: half - placed / 2, reroll: { lead: leadLeft, other: 0 } };
  }
  const leadLeft = half - (placed + 1) / 2;
  return { lead, other, placed, action: 'rollOther', leadLeft, otherLeft: half - (placed - 1) / 2, reroll: { lead: leadLeft, other: 1 } };
}

/** One die placed: the tracker moves to the next step (nothing once all 8 are placed). */
export function soloPlace(s: Pick<FlightState, 'soloPlaced'>): Partial<FlightState> {
  const n = s.soloPlaced ?? 0;
  return n >= SOLO_DICE ? {} : { soloPlaced: n + 1 };
}
