import type { SyncMode } from './sync-core';

const KEY = 'fb.settings';

export interface Settings {
  keepAwake: boolean;
  /** END RND asks "End round?" first, so a stray tap doesn't count. */
  confirmEnd: boolean;
  sound: boolean;
  vibration: boolean;
  dice: 'buttons' | 'slots';
  /** Edge of the physical die in mm, for on-screen dice slots. */
  dieMm: number;
  touchLock: boolean;
  text: 's' | 'm' | 'l';
  /** Home install card dismissed. */
  installDismissed: boolean;
  /** Live room sync: the official server (VITE_SYNC_URL; acts as off when the build has none), a custom one, or off. */
  syncMode: SyncMode;
  /** Custom sync server URL. */
  syncUrl: string;
  /** Flight panel view on this device: the Approach and Altitude cards (default), or the full cockpit. */
  panelView: 'tracks' | 'cockpit';
}

const defaults: Settings = {
  keepAwake: true, confirmEnd: true, sound: true, vibration: true,
  dice: 'buttons', dieMm: 16, touchLock: true, text: 'm', installDismissed: false,
  syncMode: 'official', syncUrl: '', panelView: 'tracks',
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
