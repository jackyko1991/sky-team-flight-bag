<script lang="ts">
  import TopBar from '../components/TopBar.svelte';
  import QrCode from '../components/QrCode.svelte';
  import { go } from '../app/router.svelte';
  import { flight, newPresetFlight, shareCode } from '../app/flight.svelte';
  import { PRESETS, getAirport } from '../content';
  import { getModule } from '../modules/registry';
  import { lt, t } from '../i18n/i18n.svelte';
  import { joinUrl } from '../app/links';

  let chosen = $state(PRESETS[0]?.num ?? 0);
  let started = $state(false);
  const hadFlight = flight.current !== null;

  function start() {
    newPresetFlight(chosen);
    started = true;
  }
  const code = $derived(started && flight.current ? shareCode(flight.current.setup) : '');
</script>

<main class="page">
  <TopBar title={t('new.title')} />

  {#if !started}
    <h2>{t('new.preset')}</h2>
    <div class="stack" role="radiogroup">
      {#each PRESETS as p (p.num)}
        {@const airport = getAirport(p.airportId)}
        <label class="card preset" class:on={chosen === p.num}>
          <input type="radio" name="preset" value={p.num} bind:group={chosen} />
          <span class="name">{lt(p.name)}</span>
          <span class="muted small">{lt(airport?.notes)}</span>
          <span class="small c-cyan">
            {t('new.modules')}: {p.modules.length ? p.modules.map((m) => lt(getModule(m)?.name)).join(', ') : t('new.noModules')}
          </span>
        </label>
      {/each}
    </div>
    {#if hadFlight}<p class="c-amber small">{t('new.replace')}</p>{/if}
    <button class="btn-primary wide" onclick={start}>{t('new.start')}</button>
  {:else}
    <section class="ready card">
      <h2 class="c-green">{t('new.ready')}</h2>
      <p class="muted small">{t('new.code')}</p>
      <p class="code mono">{code}</p>
      <QrCode text={joinUrl(code)} />
      <p class="muted small hint">{t('new.shareHint')}</p>
      <button class="btn-primary wide" onclick={() => go('console')}>{t('new.toConsole')}</button>
    </section>
  {/if}
</main>

<style>
  .preset { display: flex; flex-direction: column; gap: 4px; cursor: pointer; position: relative; }
  .preset input { position: absolute; opacity: 0; }
  .preset.on { border-color: var(--green); box-shadow: inset 0 0 0 1px var(--green); }
  .preset:has(input:focus-visible) { outline: 2px solid var(--cyan); }
  .name { font-weight: 700; }
  .wide { width: 100%; margin-top: 16px; }
  .ready { display: flex; flex-direction: column; align-items: center; text-align: center; }
  .code { font-size: 2.6rem; letter-spacing: 0.18em; color: var(--green); margin: 0 0 12px; }
  .hint { margin-top: 12px; max-width: 34ch; }
</style>
