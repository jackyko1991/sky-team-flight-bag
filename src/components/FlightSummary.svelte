<script lang="ts">
  import { airportOf, initialState, shareCode, type FlightSetup } from '../app/flight.svelte';
  import { getModule } from '../modules/registry';
  import { COMPASS_POINTS, bearingDegrees, runwayNumber, type HeadingState } from '../modules/heading/rules';
  import { lt, t } from '../i18n/i18n.svelte';
  import * as engine from '../engine/game';

  let { setup, large = false }: { setup: FlightSetup; large?: boolean } = $props();

  const airport = $derived(airportOf(setup));
  const start = $derived(initialState(setup));
  const heading = $derived(start.mods.heading as HeadingState | undefined);
</script>

<dl class="summary" class:large>
  <div><dt>{t('info.airport')}</dt><dd>{lt(airport.name)} <span class="mono muted">{airport.code}</span></dd></div>
  <div><dt>{t('console.code')}</dt><dd class="mono c-green">{shareCode(setup).length > 8 ? '—' : shareCode(setup)}</dd></div>
  <div><dt>{t('info.rounds')}</dt><dd class="mono">{engine.roundsOf(airport)}</dd></div>
  {#if engine.hasDigitalApproach(airport)}
    <div><dt>{t('info.spaces')}</dt><dd class="mono">{engine.lastSpace(airport)}</dd></div>
  {/if}
  <div><dt>{t('info.modules')}</dt><dd>{setup.modules.length ? setup.modules.map((m) => lt(getModule(m)?.name)).join(', ') : t('new.noModules')}</dd></div>
  {#if heading}
    <div><dt>{t('info.runway')}</dt><dd class="mono c-magenta">{runwayNumber(heading.runway)} ({COMPASS_POINTS[heading.runway]})</dd></div>
    <div><dt>{t('info.wind')}</dt><dd class="mono c-cyan">{COMPASS_POINTS[heading.windFrom]} · {t(`heading.strength${heading.windStrength}`)}</dd></div>
    <div><dt>{t('info.startHeading')}</dt><dd class="mono">{String(Math.round(bearingDegrees(heading.heading))).padStart(3, '0')}° {COMPASS_POINTS[heading.heading]}</dd></div>
  {/if}
</dl>

<style>
  .summary { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 10px 16px; margin: 0; }
  dt { font-size: 0.72rem; color: var(--muted); text-transform: uppercase; letter-spacing: 0.06em; }
  dd { margin: 0; font-weight: 700; }
  .large dd { font-size: 1.3rem; }
</style>
