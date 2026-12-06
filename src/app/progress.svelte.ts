/** Scenarios the players have accomplished (rulebook: "check off the circle"), ticked in the circle at the top left of each card. Stays on this device. */
const KEY = 'fb.done';

function load(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export const progress = $state<{ done: string[] }>({ done: load() });

$effect.root(() => {
  $effect(() => localStorage.setItem(KEY, JSON.stringify(progress.done)));
});

export const isDone = (id: string): boolean => progress.done.includes(id);
export function toggleDone(id: string): void {
  progress.done = isDone(id) ? progress.done.filter((x) => x !== id) : [...progress.done, id];
}
