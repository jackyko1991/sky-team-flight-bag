<script lang="ts">
  import { href, ui } from '../app/router.svelte';
  import { activeModules, flight, flightTitle } from '../app/flight.svelte';
  import { install, installAvailable, promptInstall } from '../app/install.svelte';
  import { settings } from '../app/settings.svelte';
  import { altitude, rounds, toGo } from '../engine/flight';
  import { iconOf, moduleById } from '../data/modules';
  import { cardById, DIFF_COLOUR } from '../data/scenarios';
  import { lt, tx } from '../i18n/i18n.svelte';
  import LangToggle from '../components/LangToggle.svelte';

  const title = $derived(flightTitle());
  const card = $derived(flight.setup?.card ? cardById(flight.setup.card) : undefined);
  const chip = $derived(card ? DIFF_COLOUR[card.difficulty] : '#1d8fb8');
  const mods = $derived(activeModules().slice(0, 3));
  const art = `${import.meta.env.BASE_URL}art/hero.webp`;
</script>

<div class="page">
  <header>
    <button class="icon-btn" aria-label={tx('Open menu', '開啟選單')} onclick={() => (ui.menu = true)}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
    </button>
    <span class="grow"></span>
    <LangToggle />
  </header>

  <section class="hero" style="background-image: radial-gradient(ellipse at 50% 42%, #f7f4ecdd, #f7f4ec55 46%, transparent 70%), url({art})">
    <div class="lockup">
      <span class="rule top"></span>
      <span class="sky">SKY TEAM</span>
      <span class="fan">FAN COMPANION APP</span>
      <span class="rule"></span>
    </div>
    <h1>FLIGHT<br />BAG</h1>
  </section>

  <main class="page-body">
    {#if flight.setup}
      <a class="cont" href={href('panel')}>
        <div class="row">
          <span class="eyebrow light">{tx('Continue flight', '繼續航班')}</span>
          {#if flight.code}<span class="code mono">{flight.code.slice(0, 4)}…</span>{/if}
        </div>
        <div class="row start">
          <span class="ap" style="background: {chip}">{title.code}</span>
          <span class="nm">{title.name}</span>
        </div>
        <div class="stats">
          <span style="--c: #39c8f0"><b>{tx('ROUND', '回合')}</b><i class="mono">{flight.s.round}<small>/{rounds(flight.s)}</small></i></span>
          <span style="--c: #f6c343"><b>{tx('ALTITUDE', '高度')}</b><i class="mono">{altitude(flight.s)}</i></span>
          <span style="--c: #39c8f0"><b>{tx('TO GO', '剩餘')}</b><i class="mono">{toGo(flight.s)}</i></span>
        </div>
        {#if mods.length}
          <div class="chips">
            {#each mods as id (id)}<span class="chip"><img src={iconOf(id)} alt="" width="18" height="18" />{lt(moduleById(id)?.name)}</span>{/each}
          </div>
        {/if}
      </a>
    {/if}

    {#if installAvailable() && !settings.installDismissed}
      <div class="install card">
        <span class="ic"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="2.5" width="12" height="19" rx="2.5" /><path d="M12 7v7M9 11l3 3 3-3" /></svg></span>
        <span class="txt"><b>{tx('Install Flight Bag', '安裝 Flight Bag')}</b><span class="muted small">{tx('Full screen and works offline', '全螢幕，離線可用')}</span></span>
        <button class="btn btn-primary sm" onclick={promptInstall}>{tx('Install', '安裝')}</button>
        <button class="x" aria-label={tx('Not now', '稍後')} onclick={() => (settings.installDismissed = true)}>×</button>
      </div>
      {#if install.showIosHelp}
        <p class="ios small">{tx('In Safari, tap Share, then Add to Home Screen.', '在 Safari 按「分享」，再選「加入主畫面」。')}</p>
      {/if}
    {/if}

    <span class="grow"></span>
    <div class="actions">
      <a class="btn big join sub" href={href('scenarios')}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#2e5bd8" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="3" width="13" height="17" rx="2" /><path d="M8 3v17M20 7v14H9" /></svg>
        {tx('Scenarios', '情境')}
      </a>
      <a class="btn big join sub" href={href('modules')}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#2e5bd8" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="8" height="8" rx="2" /><rect x="13" y="3" width="8" height="8" rx="2" /><rect x="3" y="13" width="8" height="8" rx="2" /><rect x="13" y="13" width="8" height="8" rx="2" /></svg>
        {tx('Modules', '模組')}
      </a>
    </div>
    <div class="actions">
      <a class="btn btn-primary big" href={href('new')}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
        {tx('New flight', '新航班')}
      </a>
      <a class="btn big join" href={href('join')}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#f08a24" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12h12M12 6l6 6-6 6" /></svg>
        {tx('Join flight', '加入航班')}
      </a>
    </div>
    <p class="foot small muted">
      {tx('A fan-made companion for Sky Team (Luc Rémond · Le Scorpion Masqué).', 'Sky Team（Luc Rémond · Le Scorpion Masqué）的粉絲自製輔助 App。')}<br />
      {tx('Unofficial · You need the physical game to play.', '非官方 · 需要實體遊戲。')}
    </p>
  </main>
</div>

<style>
  header { display: flex; align-items: center; padding: calc(14px + var(--safe-t)) 16px 8px; }
  .grow { flex: 1; }
  .hero { margin: 0 16px; height: 228px; border-radius: 22px; background-size: cover; background-position: center; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; box-shadow: 0 4px 14px #0001; }
  .lockup { display: flex; flex-direction: column; align-items: center; gap: 2px; color: var(--title); }
  .rule { align-self: stretch; min-width: 128px; height: 2px; background: var(--title); }
  .rule.top { position: relative; margin-bottom: 4px; }
  .rule.top::after { content: ''; position: absolute; left: 50%; top: 0; transform: translateX(-50%); border: 5px solid transparent; border-top: 6px solid var(--title); border-bottom: 0; }
  .sky { font: 900 1.45rem/1 var(--font); letter-spacing: 0.02em; }
  .fan { font: 800 0.62rem var(--font); letter-spacing: 0.16em; }
  h1 { margin-top: 10px; font: italic 900 2.9rem/0.92 var(--font); color: var(--title); }

  .cont { display: flex; flex-direction: column; gap: 10px; padding: 16px; border-radius: 20px; background: #26313c; color: #fff; text-decoration: none; box-shadow: inset 0 0 0 1px #3a4652; }
  .row { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
  .row.start { justify-content: flex-start; }
  .light { color: #9fb0c0; }
  .code { font: 700 0.85rem var(--mono); color: #f6c343; letter-spacing: 0.1em; }
  .ap { padding: 5px 12px; border-radius: 8px; font: 900 1rem var(--font); color: #fff; }
  .nm { font: 800 1.15rem var(--font); }
  .stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
  .stats span { display: flex; flex-direction: column; align-items: center; padding: 8px 4px; border-radius: 12px; background: #0e2550; box-shadow: inset 0 0 0 1.5px var(--c); }
  .stats b { font: 800 0.62rem var(--font); letter-spacing: 0.1em; color: var(--c); }
  .stats i { font: 700 1.45rem/1.1 var(--mono); font-style: normal; }
  .stats small { font-size: 0.8rem; color: #39c8f0; }
  .chips { display: flex; flex-wrap: wrap; gap: 6px; }
  .chip { display: flex; align-items: center; gap: 6px; padding: 3px 10px 3px 3px; border-radius: 12px; background: #3a4652; font: 700 0.72rem var(--font); }
  .chip img { border-radius: 4px; }

  .actions { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .sub { min-height: 52px !important; }
  .big { min-height: 64px; border-radius: 16px; font-size: 1rem; }
  .join { background: #fff; color: var(--ink); box-shadow: inset 0 0 0 1.5px var(--line-2); }

  .install { display: flex; align-items: center; gap: 12px; padding: 10px 6px 10px 12px; }
  .ic { width: 40px; height: 40px; flex: none; border-radius: 10px; background: var(--accent); display: flex; align-items: center; justify-content: center; }
  .txt { flex: 1; min-width: 0; display: flex; flex-direction: column; font-size: 0.9rem; }
  .sm { min-height: 40px; padding: 0 14px; border-radius: 11px; font-size: 0.82rem; }
  .x { width: 32px; height: 40px; border: 0; background: none; color: var(--faint); font: 700 1.2rem var(--font); cursor: pointer; }
  .ios { padding: 10px 12px; border-radius: 14px; background: #26313c; color: #fff; }
  .foot { text-align: center; }
</style>
