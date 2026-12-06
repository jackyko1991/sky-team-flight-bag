<script lang="ts">
  import type { Snippet } from 'svelte';
  import { href, ui } from '../app/router.svelte';
  import { tx } from '../i18n/i18n.svelte';
  import LangToggle from './LangToggle.svelte';

  let { title, sub, back, icon, onback, children }: {
    title: string;
    sub?: string;
    /** Route for the back button; without it the header shows the menu button. */
    back?: string;
    icon?: string;
    onback?: () => void;
    children?: Snippet;
  } = $props();
</script>

<header>
  {#if onback}
    <button class="icon-btn" aria-label={tx('Back', '返回')} onclick={onback}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
    </button>
  {:else if back !== undefined}
    <a class="icon-btn" href={href(back)} aria-label={tx('Back', '返回')}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
    </a>
  {:else}
    <button class="icon-btn" aria-label={tx('Open menu', '開啟選單')} onclick={() => (ui.menu = true)}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
    </button>
  {/if}
  {#if icon}<img src={icon} alt="" width="32" height="32" />{/if}
  <div class="t">
    <h1 class="title">{title}</h1>
    {#if sub}<span class="muted small">{sub}</span>{/if}
  </div>
  {@render children?.()}
  <LangToggle />
</header>

<style>
  /* Sticky, so the menu or back button stays in reach on long pages. */
  header { position: sticky; top: 0; z-index: 20; background: var(--paper); display: flex; align-items: center; gap: 10px; padding: calc(14px + var(--safe-t)) 16px 8px; box-shadow: 0 6px 10px -8px #0003; }
  .t { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  h1 { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
</style>
