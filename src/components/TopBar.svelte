<script lang="ts">
  import { href } from '../app/router.svelte';
  import { i18n, setLocale, t } from '../i18n/i18n.svelte';
  import type { Snippet } from 'svelte';

  let { title, back = '', children }: { title: string; back?: string; children?: Snippet } = $props();
</script>

<header class="topbar">
  <a class="btn btn-ghost back" href={href(back)} aria-label={t('nav.back')}>‹ <span class="label">{t('nav.back')}</span></a>
  <h1>{title}</h1>
  <div class="actions">
    {@render children?.()}
    <button class="btn-ghost lang" onclick={() => setLocale(i18n.locale === 'en' ? 'zh-Hant' : 'en')} aria-label={t('settings.language')}>
      {i18n.locale === 'en' ? '繁' : 'EN'}
    </button>
  </div>
</header>

<style>
  .topbar {
    display: grid;
    grid-template-columns: auto 1fr auto;
    align-items: center;
    gap: 8px;
    margin-bottom: 16px;
  }
  h1 { margin: 0; font-size: 1.2rem; text-align: center; }
  .actions { display: flex; gap: 6px; }
  .back { padding: 0 10px; }
  .lang { font-weight: 700; color: var(--cyan); }
  @media (max-width: 360px) { .label { display: none; } }
</style>
