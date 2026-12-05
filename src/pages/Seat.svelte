<script lang="ts">
  import TopBar from '../components/TopBar.svelte';
  import FlightSummary from '../components/FlightSummary.svelte';
  import { href } from '../app/router.svelte';
  import { flight } from '../app/flight.svelte';
  import { keepScreenOn } from '../app/wakeLock.svelte';
  import { getModule } from '../modules/registry';
  import { lt, t } from '../i18n/i18n.svelte';

  let { seat }: { seat: 'pilot' | 'copilot' } = $props();

  $effect(() => keepScreenOn());

  const own = $derived(
    seat === 'pilot'
      ? ['pilot.axis', 'pilot.engines', 'pilot.radio', 'pilot.gear', 'pilot.brakes']
      : ['copilot.axis', 'copilot.engines', 'copilot.radio', 'copilot.flaps'],
  );
  const cur = $derived(flight.current);
</script>

<main class="page seat {seat}">
  <TopBar title={t(`${seat}.title`)} />

  <section class="card stack band">
    <p class="first">{seat === 'pilot' ? t('pilot.firstPlace') : t('pilot.secondPlace')}</p>
    <p class="c-amber">{t('pilot.noTalking')}</p>
  </section>

  <h2>{t('pilot.controls')}</h2>
  <ul class="controls">
    {#each own as key}
      <li class="card">{t(key)}</li>
    {/each}
  </ul>
  <h2>{t('pilot.shared')}</h2>
  <ul class="controls">
    <li class="card">{t('pilot.coffee')}</li>
  </ul>

  <h2>{t('pilot.flight')}</h2>
  {#if cur}
    <section class="card">
      <FlightSummary setup={cur.setup} />
      {#each cur.setup.modules as m}
        <p class="small muted mod">{lt(getModule(m)?.summary)}</p>
      {/each}
    </section>
  {:else}
    <p class="muted">{t('home.noFlight')}</p>
    <a class="btn" href={href('join')}>{t('home.join')}</a>
  {/if}

  <p class="small muted soon">{t('pilot.cardSoon')}</p>
</main>

<style>
  .seat { --seat: var(--pilot); }
  .seat.copilot { --seat: var(--copilot); }
  .band { border-left: 6px solid var(--seat); }
  .band p { margin: 0; }
  .first { font-weight: 700; color: var(--seat); font-size: 1.1rem; }
  h2 { margin-top: 20px; color: var(--muted); font-size: 0.85rem; text-transform: uppercase; letter-spacing: 0.08em; }
  .controls { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 8px; }
  .controls li { border-left: 4px solid var(--seat); font-size: 1.05rem; }
  .mod { margin: 10px 0 0; }
  .soon { margin-top: 24px; }
</style>
