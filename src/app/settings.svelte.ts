const KEY = 'fb.settings';

export interface Settings {
  keepAwake: boolean;
  /** END RND needs a short hold so a stray tap doesn't count. */
  holdToEnd: boolean;
  sound: boolean;
  vibration: boolean;
  dice: 'buttons' | 'slots';
  /** Edge of the physical die in mm, for on-screen dice slots. */
  dieMm: number;
  touchLock: boolean;
  text: 's' | 'm' | 'l';
  /** Home install card dismissed. */
  installDismissed: boolean;
}

const defaults: Settings = {
  keepAwake: true, holdToEnd: true, sound: true, vibration: true,
  dice: 'buttons', dieMm: 16, touchLock: true, text: 'm', installDismissed: false,
};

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
    document.documentElement.dataset.text = settings.text;
  });
});

export function buzz(ms = 15): void {
  if (settings.vibration && 'vibrate' in navigator) navigator.vibrate(ms);
}
