<script lang="ts">
  import FmaBar from '../displays/FmaBar.svelte';
  import Annunciator from '../displays/Annunciator.svelte';
  import ApproachProfile from '../displays/ApproachProfile.svelte';
  import Compass from '../displays/Compass.svelte';
  import LandingDialog from '../displays/LandingDialog.svelte';
  import Dialog from '../components/Dialog.svelte';
  import QrCode from '../components/QrCode.svelte';
  import { href } from '../app/router.svelte';
  import { act, airportOf, flight, shareCode, undo } from '../app/flight.svelte';
  import { keepScreenOn, wake } from '../app/wakeLock.svelte';
  import { settings } from '../app/settings.svelte';
  import { joinUrl } from '../app/links';
  import { alarm, chime, click, radioCleared } from '../app/sound';
  import * as engine from '../engine/game';
  import { runwayNumber, type HeadingState } from '../modules/heading/rules';
  import { i18n, lt, setLocale, t } from '../i18n/i18n.svelte';

  $effect(() => keepScreenOn());

  const cur = $derived(flight.current);
  const airport = $derived(cur ? airportOf(cur.setup) : null);
  const game = $derived(cur?.game);
  const heading = $derived(game?.modules.includes('heading') ? (game.mods.heading as HeadingState) : undefined);
  const digital = $derived(airport ? engine.hasDigitalApproach(airport) : false);
  const finalRound = $derived(game && airport ? engine.isFinalRound(game, airport) : false);
  const flying = $derived(game?.status === 'flying');

  let hazard = $state<{ n: number; kind: engine.MoveHazard } | null>(null);
  let landing = $state(false);
  let menuOpen = $state(false);
  let landingKey = $state(0);

  function crashCheck(before: string | undefined) {
    if (before === 'flying' && flight.current?.game.status === 'crashed') alarm();
  }

  function move(n: number) {
    if (!game || !airport) return;
    const kind = engine.moveHazard(game, airport, n);
    if (kind) {
      hazard = { n, kind };
      return;
    }
    click();
    act((g, a) => engine.moveApproach(g, a, n));
  }

  function confirmHazard() {
    if (!hazard) return;
    const n = hazard.n;
    hazard = null;
    act((g, a) => engine.moveApproach(g, a, n));
    alarm();
  }

  function setAxis(v: number) {
    const before = game?.status;
    click();
    act((g) => engine.setAxis(g, v));
    crashCheck(before);
  }

  function clear(space: number) {
    act((g) => engine.clearTraffic(g, space));
    radioCleared();
  }

  function endRound() {
    act((g, a) => engine.endRound(g, a));
    chime();
  }

  function land(success: boolean) {
    landing = false;
    act((g) => (g.status = success ? 'landed' : 'crashed'));
    if (success) chime();
    else alarm();
  }
</script>

{#if !cur || !game || !airport}
  <main class="page empty">
    <p>{t('console.noFlight')}</p>
    <div class="row">
      <a class="btn btn-primary" href={href('new')}>{t('console.newFlight')}</a>
      <a class="btn" href={href('join')}>{t('home.join')}</a>
      <a class="btn" href={href('')}>{t('nav.home')}</a>
    </div>
  </main>
{:else}
  <div class="console" class:no-heading={!heading}>
    <FmaBar
      round={game.round}
      rounds={engine.roundsOf(airport)}
      altitude={engine.altitudeOf(game, airport)}
      status={game.status}
      {finalRound}
      {heading}
      code={airport.code}
    >
      {#snippet menu()}
        <button class="btn-ghost menubtn" onclick={() => (menuOpen = true)} aria-label={t('console.menu')}>≡</button>
      {/snippet}
    </FmaBar>
    <Annunciator reminders={game.reminders} />

    <section class="main">
      <div class="approach panel">
        {#if digital}
          <ApproachProfile
            approach={game.approach}
            traffic={game.traffic}
            altitude={engine.altitudeOf(game, airport)}
            startAltitude={airport.altitudes[0] ?? 6000}
            runwayLabel={heading ? runwayNumber(heading.runway) : airport.code}
            crashed={game.status === 'crashed'}
            onclear={clear}
          />
        {:else}
          <div class="physical">
            <span class="big mono">{engine.altitudeOf(game, airport)}<small> ft</small></span>
            <span class="muted">{t('profile.physical')}</span>
          </div>
        {/if}
      </div>
      {#if heading}
        <div class="compass panel"><Compass state={heading} axis={game.axis} /></div>
      {/if}
    </section>

    <footer class="controls">
      <button onclick={undo} disabled={cur.undo.length === 0} aria-label={t('console.undo')}>↶ <span class="lbl">{t('console.undo')}</span></button>

      <div class="group axis" role="group" aria-label={t('console.axis')}>
        <span class="k">{t('console.axis')}</span>
        <button onclick={() => setAxis(game.axis - 1)} disabled={!flying} aria-label="{t('console.axis')} {t('console.left')}">◀</button>
        <output class="mono val" class:warn={Math.abs(game.axis) === 2} class:bad={Math.abs(game.axis) >= 3}>{game.axis > 0 ? '+' : ''}{game.axis}</output>
        <button onclick={() => setAxis(game.axis + 1)} disabled={!flying} aria-label="{t('console.axis')} {t('console.right')}">▶</button>
      </div>

      {#if digital}
        <div class="group" role="group" aria-label={t('console.move')}>
          <span class="k">{t('console.move')}</span>
          <button onclick={() => move(1)} disabled={!flying || finalRound}>+1</button>
          <button onclick={() => move(2)} disabled={!flying || finalRound}>+2</button>
        </div>
      {/if}

      <span class="spacer"></span>
      {#if !flying}
        <a class="btn {game.status === 'landed' ? 'btn-primary' : 'btn-warn'}" href={href('new')}>
          {game.status === 'landed' ? t('console.landed') : t('console.crashed')} · {t('console.newFlight')}
        </a>
      {:else if finalRound}
        <button class="btn-primary go" onclick={() => { landingKey++; landing = true; }}>{t('console.land')} ▼</button>
      {:else}
        <button class="btn-primary go" onclick={endRound}>{t('console.endRound')} ▶</button>
      {/if}
    </footer>
  </div>

  <Dialog open={hazard !== null} tone="warning" onclose={() => (hazard = null)}>
    <p class="c-red">{hazard?.kind === 'overshoot' ? t('hazard.overshoot') : t('hazard.traffic')}</p>
    <p>{t('hazard.question')}</p>
    <div class="row end">
      <button class="btn-primary" onclick={() => (hazard = null)}>{t('hazard.cancel')}</button>
      <button class="btn-warn" onclick={confirmHazard}>{t('hazard.confirm')}</button>
    </div>
  </Dialog>

  {#key landingKey}
    <LandingDialog open={landing} auto={engine.autoLandingChecks(game, airport)} onconfirm={land} oncancel={() => (landing = false)} />
  {/key}

  <Dialog open={menuOpen} onclose={() => (menuOpen = false)}>
    <div class="menu">
      <div class="share">
        <QrCode text={joinUrl(shareCode(cur.setup))} size={150} />
        <div>
          <p class="muted small">{t('console.code')}</p>
          <p class="code mono">{shareCode(cur.setup).length > 8 ? '—' : shareCode(cur.setup)}</p>
          <p class="small">{lt(airport.name)}</p>
          <p class="small {wake.status === 'on' ? 'c-green' : 'c-amber'}">{wake.status === 'on' ? t('wake.on') : t('wake.off')}</p>
        </div>
      </div>
      <label class="field"><span>{t('settings.sound')}</span><input type="checkbox" bind:checked={settings.sound} /></label>
      <div class="row">
        <button onclick={() => setLocale(i18n.locale === 'en' ? 'zh-Hant' : 'en')}>{i18n.locale === 'en' ? '繁體中文' : 'English'}</button>
        <a class="btn" href={href('guide/round')}>{t('home.round')}</a>
        <a class="btn" href={href('new')}>{t('console.restart')}</a>
        <a class="btn" href={href('')}>{t('nav.home')}</a>
      </div>
      <button class="btn-ghost close" onclick={() => (menuOpen = false)}>✕</button>
    </div>
  </Dialog>
{/if}

<style>
  .empty { display: flex; flex-direction: column; gap: 12px; align-items: flex-start; }
  .console {
    height: 100dvh;
    display: grid;
    grid-template-rows: auto auto minmax(0, 1fr) auto;
    overflow: hidden;
  }
  .main {
    display: grid;
    grid-template-columns: minmax(0, 1fr) auto;
    gap: 8px;
    padding: 8px calc(8px + var(--safe-r)) 8px calc(8px + var(--safe-l));
    min-height: 0;
  }
  .no-heading .main { grid-template-columns: minmax(0, 1fr); }
  .panel { background: var(--panel); border: 1px solid var(--line); border-radius: var(--radius); min-height: 0; overflow: hidden; }
  .compass { aspect-ratio: 1; height: 100%; max-width: 46vw; padding: 4px; }
  .physical { height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; }
  .big { font-size: clamp(2rem, 8vh, 4rem); color: var(--white); }
  .big small { font-size: 0.4em; color: var(--muted); }

  .controls {
    display: flex; align-items: center; gap: 8px; flex-wrap: nowrap; overflow-x: auto;
    padding: 6px calc(8px + var(--safe-r)) calc(6px + var(--safe-b)) calc(8px + var(--safe-l));
    background: #000; border-top: 1px solid var(--line);
  }
  .group { display: flex; align-items: center; gap: 4px; padding-left: 8px; border-left: 1px solid var(--line); }
  .k { font-size: 0.7rem; color: var(--muted); font-family: var(--mono); margin-right: 2px; }
  .val { min-width: 2.2em; text-align: center; font-size: 1.15rem; font-weight: 700; color: var(--green); }
  .val.warn { color: var(--amber); }
  .val.bad { color: var(--red); }
  .spacer { flex: 1; }
  .go { min-width: 140px; }
  .menubtn { font-size: 1.4rem; min-height: 36px; padding: 0 10px; }

  .menu { display: flex; flex-direction: column; gap: 12px; position: relative; }
  .share { display: flex; gap: 14px; align-items: center; }
  .share p { margin: 0; }
  .code { font-size: 1.8rem; color: var(--green); letter-spacing: 0.15em; }
  .field { display: flex; justify-content: space-between; align-items: center; min-height: var(--tap); }
  .field input { width: 26px; height: 26px; accent-color: var(--green); }
  .close { position: absolute; top: -8px; right: -8px; }
  .end { justify-content: flex-end; }

  /* Portrait: stack the displays. */
  @media (orientation: portrait) {
    .main { grid-template-columns: 1fr; grid-template-rows: minmax(140px, 1fr) auto; }
    .compass { height: auto; width: min(100%, 52vh); max-width: none; justify-self: center; }
  }
  @media (max-height: 420px) {
    .lbl { display: none; }
    .go { min-width: 110px; }
    .main { padding-top: 6px; padding-bottom: 6px; }
  }
  /* Tablet and up: larger controls. */
  @media (min-width: 900px) and (min-height: 600px) {
    .controls { padding-top: 10px; padding-bottom: calc(10px + var(--safe-b)); gap: 12px; }
    .controls button, .controls .btn { min-height: 56px; min-width: 56px; font-size: 1.1rem; }
    .main { gap: 12px; padding: 12px calc(12px + var(--safe-r)) 12px calc(12px + var(--safe-l)); }
  }
</style>
