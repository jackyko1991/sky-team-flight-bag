<script lang="ts">
  import type { Snippet } from 'svelte';
  import { tx } from '../i18n/i18n.svelte';
  /** dark: cockpit theme, for sheets opened from the flight panel. */
  let { open, onclose, label, children, dark = false }: { open: boolean; onclose: () => void; label: string; children: Snippet; dark?: boolean } = $props();

  function key(e: KeyboardEvent): void {
    if (open && e.key === 'Escape') onclose();
  }
</script>

<svelte:window onkeydown={key} />

<div class="scrim" class:open onclick={onclose} aria-hidden="true"></div>
<section class="sheet" class:open class:dark role="dialog" aria-modal="true" aria-label={label} aria-hidden={!open} inert={!open}>
  <button class="grab" onclick={onclose} aria-label={tx('Close', '關閉')}><span></span></button>
  {@render children()}
</section>

<style>
  .scrim { position: fixed; inset: 0; background: #0b1a3a66; opacity: 0; pointer-events: none; transition: opacity .25s; z-index: 40; }
  .scrim.open { opacity: 1; pointer-events: auto; }
  .sheet {
    position: fixed; left: 50%; bottom: 0; width: min(480px, 100%); z-index: 41;
    transform: translate(-50%, 105%); transition: transform .32s cubic-bezier(.2,.8,.2,1), visibility 0s .32s;
    visibility: hidden; /* closed: no shadow bleeding in from the edge (it waits off the left edge when the panel is turned) */
    background: var(--paper); border-radius: 22px 22px 0 0; box-shadow: 0 -8px 30px #0004;
    padding: 4px 16px calc(18px + var(--safe-b)); display: flex; flex-direction: column; gap: 10px;
    max-height: 88%; overflow: auto; pointer-events: auto;
  }
  .sheet.open { transform: translate(-50%, 0); visibility: visible; transition-delay: 0s; }
  .sheet.dark { background: #1d232a; color: #e8eef3; box-shadow: 0 -8px 30px #000a, inset 0 1px 0 #3a4450; }
  .sheet.dark .grab span { background: #56626e; }
  .sheet.dark :global(.title) { color: #e8eef3; }
  .sheet.dark :global(.muted) { color: #9fb0c0; }
  .grab { align-self: center; border: 0; background: none; padding: 8px 20px; cursor: pointer; }
  .grab span { display: block; width: 40px; height: 5px; border-radius: 3px; background: var(--line-2); }
</style>
