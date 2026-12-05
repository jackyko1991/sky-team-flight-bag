<script lang="ts">
  import { useRegisterSW } from 'virtual:pwa-register/svelte';
  import { tx } from '../i18n/i18n.svelte';

  const { offlineReady, needRefresh, updateServiceWorker } = useRegisterSW();
  const close = (): void => { offlineReady.set(false); needRefresh.set(false); };
</script>

{#if $offlineReady || $needRefresh}
  <div class="toast" role="status">
    <span>{$needRefresh ? tx('A new version is ready.', '有新版本可用。') : tx('Ready to work offline.', '已可離線使用。')}</span>
    {#if $needRefresh}<button class="go" onclick={() => updateServiceWorker(true)}>{tx('Update', '更新')}</button>{/if}
    <button onclick={close}>{tx('OK', '好')}</button>
  </div>
{/if}

<style>
  .toast { position: fixed; left: 50%; bottom: calc(16px + var(--safe-b)); transform: translateX(-50%); z-index: 50; display: flex; align-items: center; gap: 10px; padding: 10px 12px 10px 16px; border-radius: 14px; background: #26313c; color: #fff; font: 600 0.85rem var(--font); box-shadow: 0 6px 20px #0005; max-width: calc(100% - 24px); }
  button { border: 0; border-radius: 10px; padding: 8px 12px; background: #3a4652; color: #fff; font: 800 0.8rem var(--font); cursor: pointer; }
  .go { background: var(--accent); }
</style>
