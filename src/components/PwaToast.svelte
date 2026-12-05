<script lang="ts">
  import { useRegisterSW } from 'virtual:pwa-register/svelte';
  import { t } from '../i18n/i18n.svelte';

  const { needRefresh, offlineReady, updateServiceWorker } = useRegisterSW();

  function close() {
    offlineReady.set(false);
    needRefresh.set(false);
  }

  $effect(() => {
    if ($offlineReady) {
      const id = setTimeout(close, 4000);
      return () => clearTimeout(id);
    }
  });
</script>

{#if $offlineReady || $needRefresh}
  <div class="toast" role="status">
    <span>{$needRefresh ? t('pwa.update') : t('pwa.offlineReady')}</span>
    {#if $needRefresh}
      <button class="btn-primary" onclick={() => updateServiceWorker(true)}>{t('pwa.reload')}</button>
    {/if}
    <button class="btn-ghost" onclick={close}>{t('pwa.dismiss')}</button>
  </div>
{/if}

<style>
  .toast {
    position: fixed;
    left: 50%;
    bottom: calc(16px + var(--safe-b));
    transform: translateX(-50%);
    display: flex;
    gap: 10px;
    align-items: center;
    background: var(--panel-2);
    border: 1px solid var(--cyan);
    border-radius: var(--radius);
    padding: 6px 6px 6px 14px;
    z-index: 100;
    box-shadow: 0 8px 30px #000a;
  }
</style>
