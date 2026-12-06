import { describe, expect, it } from 'vitest';
import { inversePatch } from '../src/engine/patch';
import { newFlight } from '../src/engine/flight';

describe('inverse patches (per-device undo)', () => {
  it('restores only the keys the patch changed', () => {
    const s = { ...newFlight(), axis: 1, fuel: 20 };
    const inv = inversePatch(s, { axis: 2 });
    expect(inv).toEqual({ axis: 1 });
    // Another device changes fuel meanwhile; undoing the axis leaves fuel alone.
    const later = { ...s, axis: 2, fuel: 14 };
    expect({ ...later, ...inv }).toMatchObject({ axis: 1, fuel: 14 });
  });
  it('copies arrays so later edits do not leak into the undo step', () => {
    const s = newFlight({ spaces: 3 });
    const inv = inversePatch(s, { traffic: [1, 0, 0, 0] });
    s.traffic[0] = 9;
    expect(inv.traffic).toEqual([0, 0, 0, 0]);
  });
  it('a key that was absent is restored as undefined', () => {
    const s = newFlight();
    delete s.coffee;
    expect(inversePatch(s, { coffee: 2 })).toEqual({ coffee: undefined });
  });
});
