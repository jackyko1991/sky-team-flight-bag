import { alarm, click } from './sound';
import { buzz } from './settings.svelte';

/** Real-time module: one 60-second round timer per device. Lives outside pages so it keeps running. */
export const ROUND_MS = 60_000;

export const timer = $state<{ endAt: number | null; left: number; state: 'idle' | 'running' | 'stopped' | 'expired' }>({
  endAt: null, left: ROUND_MS, state: 'idle',
});

let tick: ReturnType<typeof setInterval> | null = null;
let lastBeep = -1;

function update(): void {
  if (timer.endAt === null) return;
  timer.left = Math.max(0, timer.endAt - Date.now());
  const s = Math.ceil(timer.left / 1000);
  if (s <= 5 && s > 0 && s !== lastBeep) { lastBeep = s; click(); buzz(20); }
  if (timer.left === 0) {
    stopTick();
    timer.state = 'expired';
    timer.endAt = null;
    alarm();
    buzz(400);
  }
}
function stopTick(): void { if (tick) clearInterval(tick); tick = null; }

/** Start right after rolling the dice. */
export function startTimer(): void {
  timer.endAt = Date.now() + ROUND_MS;
  timer.left = ROUND_MS;
  timer.state = 'running';
  lastBeep = -1;
  stopTick();
  tick = setInterval(update, 100);
}
/** All dice placed before time ran out. */
export function stopTimer(): void {
  if (timer.state !== 'running') return;
  update();
  stopTick();
  timer.endAt = null;
  timer.state = 'stopped';
}
export function resetTimer(): void {
  stopTick();
  timer.endAt = null;
  timer.left = ROUND_MS;
  timer.state = 'idle';
}
