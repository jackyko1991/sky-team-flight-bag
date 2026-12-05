<script lang="ts">
  import type { Snippet } from 'svelte';

  let { open, tone = 'normal', onclose, children }: {
    open: boolean;
    tone?: 'normal' | 'warning';
    onclose?: () => void;
    children: Snippet;
  } = $props();

  let el: HTMLDialogElement | undefined = $state();

  $effect(() => {
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  });
</script>

<dialog bind:this={el} class:warning={tone === 'warning'} onclose={() => onclose?.()} oncancel={(e) => { e.preventDefault(); onclose?.(); }}>
  {@render children()}
</dialog>

<style>
  dialog {
    background: var(--panel);
    color: var(--text);
    border: 1px solid var(--line);
    border-radius: 14px;
    padding: 18px;
    width: min(520px, calc(100vw - 24px));
    max-height: calc(100dvh - 24px);
    overflow: auto;
  }
  dialog.warning { border-color: var(--red); box-shadow: 0 0 0 4px #ff5a5a33; }
  dialog::backdrop { background: #000c; }
</style>
