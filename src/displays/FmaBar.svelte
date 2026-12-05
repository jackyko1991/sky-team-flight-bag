<script lang="ts">
  import { t } from '../i18n/i18n.svelte';
  import { COMPASS_POINTS, bearingDegrees, type HeadingState } from '../modules/heading/rules';
  import type { FlightStatus } from '../engine/types';
  import type { Snippet } from 'svelte';

  /**
   * Top panel in the style of an airliner's flight-mode bar: boxed columns, green = active,
   * cyan = armed (next), amber/red for status. A changed value flashes its box briefly.
   */
  let { round, rounds, altitude, status, finalRound, heading, code, menu }: {
    round: number;
    rounds: number;
    altitude: number;
    status: FlightStatus;
    finalRound: boolean;
    heading?: HeadingState;
    code: string;
    menu: Snippet;
  } = $props();

  const phase = $derived(
    status === 'crashed' ? 'phase.crashed' : status === 'landed' ? 'phase.landed' : finalRound ? 'phase.landing' : 'phase.approach',
  );
  const armed = $derived(status === 'flying' && !finalRound ? 'phase.landing' : '');
</script>

<header class="fma" class:crash={status === 'crashed'}>
  <div class="col phase">
    {#key phase}<span class="v flash" class:red={status === 'crashed'}>{t(phase)}</span>{/key}
    {#if armed}<span class="armed">{t(armed)}</span>{/if}
  </div>
  <div class="col">
    <span class="k">{t('fma.rnd')}</span>
    {#key round}<span class="v w flash">{round}<span class="of">/{rounds}</span></span>{/key}
  </div>
  <div class="col">
    <span class="k">{t('fma.alt')}</span>
    {#key altitude}<span class="v w flash">{altitude}</span>{/key}
  </div>
  {#if heading}
    <div class="col hdg">
      <span class="k">{t('fma.hdg')}</span>
      {#key heading.heading}<span class="v w flash">{String(Math.round(bearingDegrees(heading.heading))).padStart(3, '0')}°</span>{/key}
    </div>
    <div class="col wind">
      <span class="k">{t('fma.wind')}</span>
      <span class="v c">{COMPASS_POINTS[heading.windFrom]}<span class="of">·{heading.windStrength}</span></span>
    </div>
  {/if}
  <div class="col code">
    <span class="v c mono">{code}</span>
  </div>
  <div class="col menu">{@render menu()}</div>
</header>

<style>
  .fma {
    display: flex;
    align-items: stretch;
    background: #000;
    border-bottom: 1px solid var(--line);
    font-family: var(--mono);
    line-height: 1.1;
    min-height: 40px;
    padding-left: var(--safe-l);
    padding-right: var(--safe-r);
  }
  .fma.crash { background: #2a0606; }
  .col {
    display: flex; flex-direction: column; justify-content: center; align-items: center;
    padding: 2px 10px; border-right: 1px solid #1b2530; min-width: 0;
  }
  .phase { flex: 1.4; align-items: flex-start; }
  .code { margin-left: auto; }
  .menu { border-right: 0; padding: 2px 4px; }
  .k { font-size: 0.62rem; color: var(--muted); letter-spacing: 0.06em; }
  .v { font-size: 1rem; font-weight: 700; color: var(--green); white-space: nowrap; }
  .v.w { color: var(--white); }
  .v.c { color: var(--cyan); }
  .v.red { color: var(--red); }
  .of { font-size: 0.7em; color: var(--muted); }
  .armed { font-size: 0.68rem; color: var(--cyan); }
  .flash { animation: flash 1.4s ease-out; border-radius: 3px; }
  @keyframes flash {
    0%, 40% { box-shadow: 0 0 0 1px var(--white); }
    100% { box-shadow: 0 0 0 1px transparent; }
  }
  @media (max-height: 420px), (max-width: 560px) {
    .col { padding: 2px 6px; }
    .v { font-size: 0.9rem; }
    .code { display: none; }
  }
  @media (min-width: 900px) {
    .v { font-size: 1.2rem; }
    .k { font-size: 0.7rem; }
  }
</style>
