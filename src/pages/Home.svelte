<script lang="ts">
  import { href } from '../app/router.svelte';
  import { flight, shareCode, airportOf } from '../app/flight.svelte';
  import { i18n, lt, setLocale, t } from '../i18n/i18n.svelte';

  const cur = $derived(flight.current);
</script>

<main class="page">
  <header class="hero">
    <div class="brand">
      <img src="icon.svg" alt="" width="44" height="44" />
      <div>
        <h1>{t('app.title')}</h1>
        <p class="muted small">{t('app.tagline')}</p>
      </div>
    </div>
    <button class="btn-ghost lang" onclick={() => setLocale(i18n.locale === 'en' ? 'zh-Hant' : 'en')}>
      {i18n.locale === 'en' ? '繁中' : 'EN'}
    </button>
  </header>

  {#if cur}
    <a class="card current" href={href('console')}>
      <span class="muted small">{t('home.current')}</span>
      <span class="mono c-green">{shareCode(cur.setup)}</span>
      <span>{lt(airportOf(cur.setup).name)} · {t('fma.rnd')} {cur.game.round}</span>
    </a>
  {/if}

  <h2>{t('home.flight')}</h2>
  <div class="roles">
    <a class="role console" href={href(cur ? 'console' : 'new')}>
      <span class="name">{t('home.console')}</span>
      <span class="desc">{t('home.consoleDesc')}</span>
    </a>
    <a class="role pilot" href={href('pilot')}>
      <span class="name">{t('home.pilot')}</span>
      <span class="desc">{t('home.pilotDesc')}</span>
    </a>
    <a class="role copilot" href={href('copilot')}>
      <span class="name">{t('home.copilot')}</span>
      <span class="desc">{t('home.copilotDesc')}</span>
    </a>
    <a class="role info" href={href('info')}>
      <span class="name">{t('home.info')}</span>
      <span class="desc">{t('home.infoDesc')}</span>
    </a>
  </div>
  <div class="row actions">
    <a class="btn btn-primary" href={href('new')}>{t('console.newFlight')}</a>
    <a class="btn" href={href('join')}>{t('home.join')}</a>
  </div>

  <h2>{t('home.guides')}</h2>
  <div class="row guides">
    <a class="btn" href={href('guide/setup')}>{t('home.setup')}</a>
    <a class="btn" href={href('guide/round')}>{t('home.round')}</a>
    <a class="btn" href={href('guide/printing')}>{t('home.printing')}</a>
  </div>

  <h2>{t('home.more')}</h2>
  <div class="row">
    <a class="btn" href={href('settings')}>{t('home.settings')}</a>
    <a class="btn" href={href('about')}>{t('home.about')}</a>
  </div>

  <p class="muted small disclaimer">{t('app.disclaimer')}</p>
</main>

<style>
  .hero { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; margin-bottom: 18px; }
  .brand { display: flex; gap: 12px; align-items: center; }
  .brand h1 { margin: 0; }
  .brand p { margin: 0; }
  .lang { color: var(--cyan); font-weight: 700; }
  h2 { margin-top: 22px; color: var(--muted); font-size: 0.85rem; text-transform: uppercase; letter-spacing: 0.08em; }
  .current { display: flex; flex-direction: column; gap: 2px; text-decoration: none; color: var(--text); border-color: var(--green); }
  .roles { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .role {
    display: flex; flex-direction: column; justify-content: flex-end; gap: 2px;
    min-height: 96px; padding: 14px; border-radius: 14px; text-decoration: none; color: var(--text);
    background: var(--panel); border: 1px solid var(--line); border-left-width: 5px;
  }
  .role .name { font-size: 1.15rem; font-weight: 700; }
  .role .desc { color: var(--muted); font-size: 0.85rem; }
  .console { border-left-color: var(--green); }
  .pilot { border-left-color: var(--pilot); }
  .copilot { border-left-color: var(--copilot); }
  .info { border-left-color: var(--cyan); }
  .actions { margin-top: 12px; }
  .actions .btn { flex: 1; }
  .guides .btn { flex: 1; }
  .disclaimer { margin-top: 28px; }
  @media (min-width: 700px) { .roles { grid-template-columns: repeat(4, 1fr); } }
</style>
