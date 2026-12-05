<script lang="ts">
  import TopBar from '../components/TopBar.svelte';
  import DiceSlot from '../widgets/DiceSlot.svelte';
  import { settings } from '../app/settings.svelte';
  import { applyKeepAwakeSetting, wake } from '../app/wakeLock.svelte';
  import { detectDensity } from '../app/density';
  import { i18n, LOCALES, setLocale, t } from '../i18n/i18n.svelte';

  const density = detectDensity();
  let testValue = $state<number | null>(null);
  let confirmReset = $state(false);

  function reset() {
    if (!confirmReset) {
      confirmReset = true;
      return;
    }
    localStorage.clear();
    location.reload();
  }
</script>

<main class="page">
  <TopBar title={t('settings.title')} />

  <section class="card stack">
    <div class="field">
      <span>{t('settings.language')}</span>
      <div class="seg">
        {#each LOCALES as l}
          <button class:on={i18n.locale === l.id} onclick={() => setLocale(l.id)}>{l.label}</button>
        {/each}
      </div>
    </div>
    <label class="field">
      <span>{t('settings.sound')}</span>
      <input type="checkbox" bind:checked={settings.sound} />
    </label>
    <label class="field">
      <span>
        {t('settings.keepAwake')}
        {#if wake.status === 'unsupported'}<br /><span class="small c-amber">{t('wake.unsupported')}</span>{/if}
      </span>
      <input type="checkbox" bind:checked={settings.keepAwake} onchange={() => applyKeepAwakeSetting(settings.keepAwake)} />
    </label>
    <div class="field">
      <span>{t('settings.approachView')}</span>
      <div class="seg">
        <button class:on={settings.approachView === 'auto'} onclick={() => (settings.approachView = 'auto')}>{t('settings.viewAuto')}</button>
        <button class:on={settings.approachView === 'profile'} onclick={() => (settings.approachView = 'profile')}>{t('settings.viewProfile')}</button>
      </div>
    </div>
  </section>

  <h2>{t('settings.dice')}</h2>
  <section class="card stack">
    <label class="field">
      <span>{t('settings.dieSize')}</span>
      <span class="row">
        <input type="range" min="12" max="22" step="0.5" bind:value={settings.dieMm} />
        <span class="mono">{settings.dieMm} mm</span>
      </span>
    </label>
    <label class="field">
      <span>{t('settings.touchLock')}</span>
      <input type="checkbox" bind:checked={settings.touchLock} />
    </label>
    <p class="small muted">
      {t('settings.density')}: <span class="mono">{density.name}</span> ({density.pxPerMm.toFixed(2)} px/mm)<br />
      {t('settings.densityHint')}
    </p>
    <p class="small">{t('settings.diceCheck')}</p>
    <div class="dice"><DiceSlot bind:value={testValue} /></div>
  </section>

  <section class="danger">
    <button class="btn-warn" onclick={reset}>{confirmReset ? t('settings.resetConfirm') : t('settings.reset')}</button>
  </section>
</main>

<style>
  h2 { margin-top: 22px; }
  .field { display: flex; justify-content: space-between; align-items: center; gap: 12px; min-height: var(--tap); }
  .field input[type='checkbox'] { width: 26px; height: 26px; accent-color: var(--green); flex: none; }
  .seg { display: flex; gap: 4px; flex-wrap: wrap; justify-content: flex-end; }
  .seg button.on { border-color: var(--green); color: var(--green); }
  .dice { display: flex; justify-content: center; padding: 8px 0; }
  .danger { margin-top: 28px; }
</style>
