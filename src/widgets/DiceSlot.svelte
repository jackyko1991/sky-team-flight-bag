<script lang="ts">
  import { settings } from '../app/settings.svelte';
  import { detectDensity } from '../app/density';
  import { t } from '../i18n/i18n.svelte';

  /**
   * A die-sized slot drawn at real millimetres. A physical die can rest on it:
   * with touch lock on, big or long, still contacts are ignored, and taps only
   * open the value keypad when the slot is unlocked.
   */
  let { value = $bindable<number | null>(null), label = '', marginMm = 3 }: {
    value?: number | null;
    label?: string;
    marginMm?: number;
  } = $props();

  const density = detectDensity();
  const sizePx = $derived(Math.round((settings.dieMm + marginMm) * density.pxPerMm));

  let locked = $state(true);
  let keypad = $state(false);
  let downAt = 0;
  let downX = 0;
  let downY = 0;
  let rejected = false;

  const FINGER_MAX_PX = 30; // contact wider than a fingertip → probably a die or a palm
  const TAP_MAX_MS = 450;

  function onDown(e: PointerEvent) {
    downAt = e.timeStamp;
    downX = e.clientX;
    downY = e.clientY;
    rejected = settings.touchLock && (e.width > FINGER_MAX_PX || e.height > FINGER_MAX_PX);
  }

  function onUp(e: PointerEvent) {
    if (rejected) return;
    if (settings.touchLock && e.timeStamp - downAt > TAP_MAX_MS) return; // resting, not tapping
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 12) return; // a die sliding or a swipe
    if (settings.touchLock && locked) return;
    keypad = !keypad;
  }

  function pick(v: number | null) {
    value = v;
    keypad = false;
  }
</script>

<div class="wrap">
  <div
    class="slot"
    class:locked={settings.touchLock && locked}
    class:filled={value !== null}
    style:width="{sizePx}px"
    style:height="{sizePx}px"
    onpointerdown={onDown}
    onpointerup={onUp}
    role="button"
    tabindex="0"
    aria-label={label || t('dice.enter')}
    onkeydown={(e) => { if (e.key === 'Enter' || e.key === ' ') keypad = !keypad; }}
  >
    <span class="pip mono">{value ?? ''}</span>
  </div>
  {#if settings.touchLock}
    <button class="lockbtn" onclick={() => { locked = !locked; keypad = false; }} aria-pressed={!locked}>
      {locked ? '🔒 ' + t('dice.unlock') : '🔓 ' + t('dice.lock')}
    </button>
  {/if}
  {#if keypad}
    <div class="keypad" role="group" aria-label={t('dice.enter')}>
      {#each [1, 2, 3, 4, 5, 6] as v}
        <button class="mono" onclick={() => pick(v)}>{v}</button>
      {/each}
      <button onclick={() => pick(null)}>{t('dice.clear')}</button>
    </div>
  {/if}
</div>

<style>
  .wrap { display: inline-flex; flex-direction: column; align-items: center; gap: 8px; }
  .slot {
    display: grid; place-items: center;
    border: 2px dashed var(--cyan); border-radius: 18%;
    background: #38d6f510; touch-action: none; user-select: none; cursor: pointer;
  }
  .slot.locked { border-style: solid; border-color: var(--line); }
  .slot.filled { border-color: var(--green); }
  .pip { font-size: 1.6rem; font-weight: 700; color: var(--green); }
  .lockbtn { min-height: 36px; font-size: 0.85rem; }
  .keypad { display: grid; grid-template-columns: repeat(3, var(--tap)); gap: 6px; }
  .keypad button:last-child { grid-column: span 3; }
</style>
