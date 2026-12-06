import { describe, expect, it } from 'vitest';
import { boardSetup } from '../src/data/boardSetup';
import { cardById } from '../src/data/scenarios';

const en = (id: string) => boardSetup(cardById(id)!).map((l) => l[0]);

describe('Set up your board (Pre-flight)', () => {
  it('Ready to Play LHR: green tile, red/black side, plane on space 1, start at 5000', () => {
    expect(en('rtp/LHR-red')).toEqual([
      'Approach Track: LHR, green side',
      'Altitude Track: red/black side (Reroll token at 6000)',
      'Add an Airplane token on space 1',
      'Start at 5000 ft: no Reroll token',
    ]);
  });
  it('base cards follow their own colour', () => {
    expect(en('base/KUL-yellow')).toEqual([
      'Approach Track: KUL, yellow side',
      'Altitude Track: green/yellow side (Reroll tokens at 6000 and 2000)',
    ]);
  });
  it('PRG Ready to Play: planes on spaces 1 and 2', () => {
    expect(en('rtp/PRG-red')).toContain('Add an Airplane token on spaces 1 and 2');
  });
});
