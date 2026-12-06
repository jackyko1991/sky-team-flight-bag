import type { Box, Difficulty } from '../data/scenarios';

/**
 * The scenario catalogue's view (filters, open card), kept while you step into Pre-flight and back.
 * The box filter is also remembered between visits.
 */
const KEY = 'fb.catalog.box';
const saved = (): 'all' | Box => {
  try { return (localStorage.getItem(KEY) as 'all' | Box | null) ?? 'all'; } catch { return 'all'; }
};

export const catalog = $state<{ box: 'all' | Box; diff: 'all' | Difficulty; status: 'all' | 'todo' | 'done'; q: string; openId: string | null }>({
  box: saved(), diff: 'all', status: 'all', q: '', openId: null,
});

$effect.root(() => {
  $effect(() => localStorage.setItem(KEY, catalog.box));
});
