<script lang="ts">
  import { flight, roomData } from '../app/flight.svelte';
  import { ui } from '../app/router.svelte';
  import { formatRoom, matchCode } from '../engine/room';
  import { tx } from '../i18n/i18n.svelte';

  /** Shown on module pages so players can see which flight (room) this device is on.
   *  Every module page puts it in the same place: centred, right under the page header. */
  /** inline: no page padding, for placing inside a card. */
  let { dark = false, inline = false }: { dark?: boolean; inline?: boolean } = $props();
</script>

{#if flight.code}
  <div class="bar" class:inline>
    <button class="tag" class:dark onclick={() => (ui.room = true)} aria-label={tx(`Room ${formatRoom(flight.code)}, match ${matchCode(flight.code, roomData)}`, `房間 ${formatRoom(flight.code)}，比對碼 ${matchCode(flight.code, roomData)}`)}>
      <span class="dot" aria-hidden="true"></span>
      <span class="lbl">{tx('ROOM', '房間')}</span>
      <span class="mono">{formatRoom(flight.code)}</span>
      <span class="mono m">{matchCode(flight.code, roomData)}</span>
    </button>
  </div>
{/if}

<style>
  .bar { display: flex; justify-content: center; padding: 0 16px 10px; }
  .bar.inline { padding: 0; justify-content: center; }
  .tag { display: inline-flex; align-items: center; gap: 7px; padding: 6px 10px; border-radius: 10px; background: #fff; box-shadow: inset 0 0 0 1.5px var(--line); color: var(--ink); text-decoration: none; font: 700 0.78rem var(--mono); border: 0; cursor: pointer; }
  .tag.dark { background: #0e2550; box-shadow: inset 0 0 0 1.5px #39c8f066; color: #e7f7fd; }
  .dot { width: 8px; height: 8px; border-radius: 4px; background: #49d17d; box-shadow: 0 0 0 3px #49d17d33; }
  .lbl { font: 800 0.62rem var(--font); letter-spacing: 0.12em; color: var(--muted); }
  .dark .lbl { color: #8fd9f2; }
  .m { padding: 1px 5px; border-radius: 5px; background: var(--accent); color: #fff; font-size: 0.7rem; }
</style>
