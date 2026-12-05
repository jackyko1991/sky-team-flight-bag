<script lang="ts">
  import { i18n, setLocale } from '../i18n/i18n.svelte';
  let { dark = false }: { dark?: boolean } = $props();
</script>

<div class="lang" class:dark role="group" aria-label="Language / 語言">
  <button aria-pressed={i18n.locale === 'en'} onclick={() => setLocale('en')}>EN</button>
  <button aria-pressed={i18n.locale === 'zh-Hant'} onclick={() => setLocale('zh-Hant')} lang="zh-Hant">繁中</button>
</div>

<style>
  .lang { display: flex; height: 32px; padding: 2px; border-radius: 16px; background: var(--paper-2); flex: none; }
  button { border: 0; border-radius: 14px; padding: 0 10px; background: transparent; color: var(--ink); font: 800 0.75rem var(--font); cursor: pointer; }
  button[aria-pressed='true'] { background: var(--accent-ink); color: #fff; }
  .dark { height: 26px; border-radius: 6px; background: #2b333c; }
  .dark button { border-radius: 4px; padding: 0 7px; color: #9fb0c0; font: 700 0.69rem var(--cockpit); }
  .dark button[aria-pressed='true'] { background: #56626e; color: #fff; }
</style>
