<script lang="ts">
  import Dialog from '../components/Dialog.svelte';
  import { t } from '../i18n/i18n.svelte';
  import { MANUAL_LANDING_CHECKS } from '../engine/game';
  import type { LandingCheck } from '../engine/types';

  let { open, auto, onconfirm, oncancel }: {
    open: boolean;
    auto: LandingCheck[];
    onconfirm: (success: boolean) => void;
    oncancel: () => void;
  } = $props();

  let manual = $state<Record<string, boolean>>({});
  const allOk = $derived(auto.every((c) => c.ok) && MANUAL_LANDING_CHECKS.every((k) => manual[k]));
</script>

<Dialog {open} onclose={oncancel}>
  <h2>{t('land.title')}</h2>
  <h3 class="muted small">{t('land.auto')}</h3>
  <ul>
    {#each auto as c (c.key)}
      <li class:ok={c.ok} class:bad={!c.ok}><span class="mark">{c.ok ? '✓' : '✗'}</span>{t(c.key, c.params)}</li>
    {/each}
  </ul>
  <h3 class="muted small">{t('land.manual')}</h3>
  <ul>
    {#each MANUAL_LANDING_CHECKS as k}
      <li>
        <label><input type="checkbox" bind:checked={manual[k]} /> {t(k)}</label>
      </li>
    {/each}
  </ul>
  <div class="row actions">
    <button class="btn-ghost" onclick={oncancel}>{t('land.cancel')}</button>
    <button class={allOk ? 'btn-primary' : 'btn-warn'} onclick={() => onconfirm(allOk)}>{t('land.confirm')}</button>
  </div>
</Dialog>

<style>
  ul { list-style: none; padding: 0; margin: 0 0 12px; display: flex; flex-direction: column; gap: 4px; }
  li { min-height: 36px; display: flex; align-items: center; gap: 8px; }
  .mark { width: 1.2em; font-weight: 700; }
  .ok { color: var(--green); }
  .bad { color: var(--red); }
  label { display: flex; align-items: center; gap: 10px; min-height: var(--tap); cursor: pointer; }
  input { width: 24px; height: 24px; accent-color: var(--green); }
  h3 { margin-top: 10px; text-transform: uppercase; letter-spacing: 0.06em; }
  .actions { justify-content: flex-end; }
</style>
