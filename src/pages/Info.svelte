<script lang="ts">
  import TopBar from '../components/TopBar.svelte';
  import FlightSummary from '../components/FlightSummary.svelte';
  import Compass from '../displays/Compass.svelte';
  import { href } from '../app/router.svelte';
  import { flight, initialState } from '../app/flight.svelte';
  import { keepScreenOn } from '../app/wakeLock.svelte';
  import { getModule } from '../modules/registry';
  import type { HeadingState } from '../modules/heading/rules';
  import { lt, t } from '../i18n/i18n.svelte';

  $effect(() => keepScreenOn());

  const cur = $derived(flight.current);
  const start = $derived(cur ? initialState(cur.setup) : null);
  const heading = $derived(start?.mods.heading as HeadingState | undefined);
</script>

<main class="page info">
  <TopBar title={t('info.title')} />
  {#if cur}
    <div class="layout">
      <section class="card"><FlightSummary setup={cur.setup} large /></section>
      {#if heading}
        <section class="card compass"><Compass state={heading} showPrediction={false} /></section>
      {/if}
    </div>
    {#each cur.setup.modules as m}
      {@const mod = getModule(m)}
      {#if mod}
        <section class="card mod">
          <h2>{lt(mod.name)}</h2>
          <p>{lt(mod.summary)}</p>
        </section>
      {/if}
    {/each}
  {:else}
    <p class="muted">{t('home.noFlight')}</p>
    <a class="btn" href={href('join')}>{t('home.join')}</a>
  {/if}
</main>

<style>
  .info { max-width: 1100px; }
  .layout { display: grid; gap: 12px; grid-template-columns: 1fr; }
  .compass { max-width: 360px; width: 100%; justify-self: center; aspect-ratio: 1; }
  .mod { margin-top: 12px; }
  @media (min-width: 700px) { .layout { grid-template-columns: 1fr minmax(260px, 360px); } }
</style>
