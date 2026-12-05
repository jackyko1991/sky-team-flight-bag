import { settings } from './settings.svelte';

type Status = 'idle' | 'on' | 'unsupported' | 'released';

export const wake = $state<{ status: Status }>({ status: 'idle' });

let sentinel: WakeLockSentinel | null = null;
let wanted = 0; // number of mounted screens that want the screen on

async function acquire(): Promise<void> {
  if (!('wakeLock' in navigator)) {
    wake.status = 'unsupported';
    return;
  }
  if (sentinel || document.visibilityState !== 'visible') return;
  try {
    sentinel = await navigator.wakeLock.request('screen');
    wake.status = 'on';
    sentinel.addEventListener('release', () => {
      sentinel = null;
      wake.status = 'released';
    });
  } catch {
    // Denied (low battery, not visible...). Try again on the next visibility change.
    wake.status = 'released';
  }
}

function release(): void {
  void sentinel?.release();
  sentinel = null;
  wake.status = 'idle';
}

document.addEventListener('visibilitychange', () => {
  // The browser drops the lock when the page is hidden; take it back on return.
  if (wanted > 0 && settings.keepAwake && document.visibilityState === 'visible') void acquire();
});

/** Call from a game screen's $effect; returns the cleanup. */
export function keepScreenOn(): () => void {
  wanted++;
  if (settings.keepAwake) void acquire();
  return () => {
    wanted = Math.max(0, wanted - 1);
    if (wanted === 0) release();
  };
}

export function applyKeepAwakeSetting(on: boolean): void {
  if (on && wanted > 0) void acquire();
  if (!on) release();
}
