const KEY = 'stc.settings';

export interface Settings {
  sound: boolean;
  keepAwake: boolean;
  approachView: 'auto' | 'profile';
  /** Edge length of the physical die in mm. */
  dieMm: number;
  touchLock: boolean;
}

const defaults: Settings = { sound: true, keepAwake: true, approachView: 'auto', dieMm: 16, touchLock: true };

function load(): Settings {
  try {
    return { ...defaults, ...(JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Settings>) };
  } catch {
    return { ...defaults };
  }
}

export const settings = $state<Settings>(load());

$effect.root(() => {
  $effect(() => {
    localStorage.setItem(KEY, JSON.stringify($state.snapshot(settings)));
  });
});
