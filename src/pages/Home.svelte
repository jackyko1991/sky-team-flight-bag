<script lang="ts">
  import { href, ui } from '../app/router.svelte';
  import { activeModules, flight, flightTitle } from '../app/flight.svelte';
  import { install, installAvailable, promptInstall } from '../app/install.svelte';
  import { settings } from '../app/settings.svelte';
  import { altitude, rounds, toGo } from '../engine/flight';
  import { iconOf, moduleById } from '../data/modules';
  import { CARDS, cardById, DIFF_COLOUR, isReady } from '../data/scenarios';
  import { formatRoom } from '../engine/room';
  import { progress } from '../app/progress.svelte';
  import { i18n, lt, tx } from '../i18n/i18n.svelte';
  import LangToggle from '../components/LangToggle.svelte';
  import QrCode from '../components/QrCode.svelte';
  import { joinUrl } from '../app/links';

  const title = $derived(flightTitle());
  const card = $derived(flight.setup?.card ? cardById(flight.setup.card) : undefined);
  const chip = $derived(card ? DIFF_COLOUR[card.difficulty] : '#1d8fb8');
  const mods = $derived(activeModules().slice(0, 3));
  const art = `${import.meta.env.BASE_URL}art/hero.webp`;
  /** Flight Log progress: playable scenarios ticked Accomplished. */
  const ready = CARDS.filter(isReady);
  const done = $derived(ready.filter((c) => progress.done.includes(c.id)).length);
  const TOOLS: { to: string; en: string; zh: string; d: string }[] = [
    { to: 'scenarios', en: 'Scenarios', zh: '情境', d: 'M5 3h11a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5zM9 3v18M20 7v14' },
    { to: 'box', en: 'Boxes', zh: '盒裝', d: 'M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8' },
    { to: 'box/base', en: 'Rulebook', zh: '規則書', d: 'M4 4h6a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H4zM20 4h-6a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h7z' },
    { to: 'box/pnp', en: 'Print & Play', zh: 'Print & Play', d: 'M7 9V3h10v6M7 17H4v-7h16v7h-3M7 14h10v7H7z' },
  ];
</script>

<div class="page home">
  <header>
    <button class="icon-btn" aria-label={tx('Open menu', '開啟選單')} onclick={() => (ui.menu = true)}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
    </button>
    <span class="grow"></span>
    <LangToggle />
  </header>

  <section class="hero" style="background-image: radial-gradient(ellipse at 50% 42%, #f7f4ecdd, #f7f4ec55 46%, transparent 70%), url({art})">
    <div class="lockup">
      <!-- Tapered rules: the top one broken by a notch, the lower ones flanking the subtitle. -->
      <span class="rtop" aria-hidden="true"><i></i><b></b><i></i></span>
      <span class="sky">SKY TEAM</span>
      <span class="fanrow"><i aria-hidden="true"></i><span class="fan">{tx('FAN COMPANION APP', '粉絲輔助 App')}</span><i aria-hidden="true"></i></span>
    </div>
    <h1>{#if i18n.locale === 'zh-Hant'}電子飛行包{:else}FLIGHT<br />BAG{/if}<span class="efb" aria-label="Electronic Flight Bag">EFB</span></h1>
  </section>

  <main class="page-body">
    {#if flight.setup}
      <!-- The whole card opens this device's flight panel view; TRACKS and COCKPIT open one of them; the QR opens the room on top. -->
      <div class="cont">
        <a class="stretch" href={href('panel')} aria-label={tx('Continue flight: open the flight panel', '繼續航班：開啟飛行儀表')}></a>
        <div class="row">
          <span class="eyebrow">{tx('Continue flight', '繼續航班')}</span>
          {#if flight.code}<span class="code mono" aria-label={tx('Room code', '房間碼')}>{formatRoom(flight.code)}</span>{/if}
        </div>
        <div class="body">
          <div class="left">
        <div class="row start">
          <span class="ap" style="background: {chip}">{title.code}</span>
          <span class="nm">{title.name}</span>
        </div>
        <div class="stats">
          <span style="--c: #2e5bd8"><b>{tx('ROUND', '回合')}</b><i class="mono">{flight.s.round}<small>/{rounds(flight.s)}</small></i></span>
          <span style="--c: #d98a00"><b>{tx('ALTITUDE', '高度')}</b><i class="mono">{altitude(flight.s)}</i></span>
          <span style="--c: #2e5bd8"><b>{tx('TO GO', '剩餘')}</b><i class="mono">{toGo(flight.s)}</i></span>
        </div>
        <div class="row foot2">
          <div class="chips">
            {#each mods as id (id)}<span class="chip"><img src={iconOf(id)} alt="" width="18" height="18" />{lt(moduleById(id)?.name)}</span>{/each}
          </div>
          <span class="gos">
            <a class="go" href={href('tracks')}>{tx('TRACKS', '航道')} <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg></a>
            <a class="go alt" href={href('cockpit')}>{tx('COCKPIT', '駕駛艙')} <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg></a>
          </span>
        </div>
        </div>
        {#if flight.code}
          <!-- Others scan this to join the same flight. -->
          <button class="qr" onclick={() => (ui.room = true)} aria-label={tx('Show the room QR code', '顯示房間 QR 碼')}><QrCode text={joinUrl(flight.code)} size={92} label={tx('QR code to join this flight', '加入航班的 QR 碼')} /><small>{tx('Scan to join', '掃描加入')}</small></button>
        {/if}
        </div>
      </div>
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

    <!-- Flight Log: progress and the reference pages, one tap from home. -->
    <section class="log card">
      <a class="logrow" href={href('scenarios')}>
        <span class="eyebrow">{tx('Flight Log', '飛行日誌')}</span>
        <span class="lognum"><b class="mono">{done}</b> / {ready.length} {tx('Accomplished', '已達成')} ›</span>
      </a>
      <div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax={ready.length} aria-valuenow={done} aria-label={tx('Scenarios accomplished', '已達成情境')}><span style="width: {(100 * done) / ready.length}%"></span></div>
      <nav class="tools">
        {#each TOOLS as t (t.to)}
          <a href={href(t.to)}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#2e5bd8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d={t.d} /></svg>{tx(t.en, t.zh)}</a>
        {/each}
      </nav>
    </section>

    <span class="grow"></span>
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
  .hero { margin: 0 16px; height: 188px; border-radius: 22px; background-size: cover; background-position: center; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; box-shadow: 0 4px 14px #0001; }
  .lockup { display: flex; flex-direction: column; align-items: center; gap: 2px; color: var(--title); }
  .rtop, .fanrow { align-self: stretch; margin: 0 -30px; display: flex; align-items: center; }
  .rtop { gap: 4px; margin-bottom: 4px; align-items: flex-start; }
  /* Each rule tapers to a point at its outer end. */
  .rtop i, .fanrow i { flex: 1; height: 4px; background: var(--title); }
  .rtop i:first-child, .fanrow i:first-child { clip-path: polygon(0 45%, 100% 0, 100% 100%, 0 55%); }
  .rtop i:last-child, .fanrow i:last-child { clip-path: polygon(0 0, 100% 45%, 100% 55%, 0 100%); }
  .rtop b { width: 0; height: 0; border-left: 7px solid transparent; border-right: 7px solid transparent; border-top: 8px solid var(--title); }
  .fanrow { gap: 8px; margin-top: 2px; }
  .fanrow i { height: 3px; }
  :global(:root[lang='zh-Hant']) .fan { letter-spacing: 0.06em; }
  :global(:root[lang='zh-Hant']) h1 { font-size: 2.6rem; }
  .sky { font: 900 1.45rem/1 var(--font); letter-spacing: 0.02em; }
  .fan { font: 800 0.62rem var(--font); letter-spacing: 0.16em; }
  h1 { position: relative; margin-top: 10px; font: italic 900 2.9rem/0.92 var(--font); color: var(--title); }
  /* EFB: electronic flight bag, the tablet pilots carry; set right after the last word. */
  .efb { position: absolute; left: 100%; top: 0.1em; margin-left: 0.4em; padding: 0.12em 0.32em; border: 2px solid var(--title); border-radius: 6px; font: 800 0.3em/1 var(--font); font-style: normal; letter-spacing: 0.08em; }

  .cont { position: relative; display: flex; flex-direction: column; gap: 8px; padding: 14px; border-radius: 20px; background: var(--card); color: var(--ink); text-decoration: none; box-shadow: inset 0 0 0 1.5px var(--line), 0 4px 14px #0001; }
  .row { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
  .row.start { justify-content: flex-start; }
  .body { display: flex; gap: 10px; align-items: stretch; }
  .left { flex: 1; min-width: 0; display: flex; flex-direction: column; justify-content: space-between; gap: 8px; }
  .stretch { position: absolute; inset: 0; z-index: 1; border-radius: inherit; }
  .qr { position: relative; z-index: 2; border: 0; cursor: pointer; font: inherit; flex: none; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; padding: 6px 6px 4px; border-radius: 12px; background: #fff; box-shadow: inset 0 0 0 1.5px var(--line); }
  .qr small { font: 700 0.62rem/1.2 var(--font); color: var(--muted); letter-spacing: 0.04em; }
  .code { font: 700 0.85rem var(--mono); color: var(--title); letter-spacing: 0.1em; }
  .ap { padding: 5px 12px; border-radius: 8px; font: 900 1rem var(--font); color: #fff; }
  .nm { font: 800 1.15rem var(--font); color: var(--ink); }
  .stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
  .stats span { display: flex; flex-direction: column; align-items: center; padding: 6px 2px; border-radius: 12px; background: color-mix(in srgb, var(--c) 7%, #fff); box-shadow: inset 0 0 0 1.5px color-mix(in srgb, var(--c) 55%, #fff); }
  .stats b { font: 800 0.62rem/1.3 var(--font); letter-spacing: 0.1em; color: var(--c); }
  .stats i { font: 700 1.45rem/1.1 var(--mono); font-style: normal; }
  .stats small { font-size: 0.8rem; color: var(--muted); }
  .chips { display: flex; flex-wrap: wrap; gap: 6px; min-width: 0; }
  .foot2 { align-items: flex-end; }
  .gos { position: relative; z-index: 2; display: flex; flex-direction: column; align-items: stretch; gap: 6px; flex: none; }
  .go { justify-content: space-between; text-decoration: none; }
  .go.alt { background: none; color: var(--accent); box-shadow: inset 0 0 0 1.5px var(--accent); }
  .go { display: flex; align-items: center; gap: 3px; flex: none; padding: 6px 10px 6px 12px; border-radius: 10px; background: var(--accent); color: #fff; font: 800 0.72rem/1.3 var(--font); letter-spacing: 0.1em; }
  .log { display: flex; flex-direction: column; gap: 8px; padding: 12px; }
  .logrow { display: flex; align-items: baseline; justify-content: space-between; text-decoration: none; color: inherit; }
  .lognum { font: 700 0.8rem/1.3 var(--font); color: var(--muted); }
  .lognum b { font-size: 1.05rem; color: var(--ink); }
  .bar { height: 8px; border-radius: 4px; background: #efe9da; overflow: hidden; }
  .bar span { display: block; height: 100%; border-radius: 4px; background: linear-gradient(90deg, #4fa83a, #9bc53d); }
  .tools { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin-top: 2px; }
  .tools a { display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 8px 2px; border-radius: 12px; background: #f6f2e7; color: var(--ink); text-decoration: none; font: 700 0.74rem/1.3 var(--font); }
  .chip { display: flex; align-items: center; gap: 6px; padding: 3px 10px 3px 3px; border-radius: 12px; background: #f6f2e7; color: var(--ink); font: 700 0.72rem/1.3 var(--font); }
  .chip img { border-radius: 4px; }

  .actions { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .big { min-height: 64px; border-radius: 16px; font-size: 1rem; }
  .join { background: #fff; color: var(--ink); box-shadow: inset 0 0 0 1.5px var(--line-2); }

  .install { display: flex; align-items: center; gap: 12px; padding: 10px 6px 10px 12px; }
  .ic { width: 40px; height: 40px; flex: none; border-radius: 10px; background: var(--accent); display: flex; align-items: center; justify-content: center; }
  .txt { flex: 1; min-width: 0; display: flex; flex-direction: column; font-size: 0.9rem; }
  .sm { min-height: 40px; padding: 0 14px; border-radius: 11px; font-size: 0.82rem; }
  .x { width: 32px; height: 40px; border: 0; background: none; color: var(--faint); font: 700 1.2rem var(--font); cursor: pointer; }
  .ios { padding: 10px 12px; border-radius: 14px; background: #26313c; color: #fff; }
  .foot { text-align: center; }

  /* Wide landscape (tablet, desktop, phone on its side): hero on the left, the rest on the right, one screen with no scroll. */
  @media (min-width: 720px) and (orientation: landscape) {
    /* Exactly one screen tall; on tall screens the 800 px layout is centred with padding (margins would add to the height and scroll). */
    .home { max-width: 1040px; box-sizing: border-box; height: 100dvh; min-height: 0; overflow: hidden; padding-block: max(0px, calc((100dvh - 800px) / 2)) max(var(--safe-b), calc((100dvh - 800px) / 2)); display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr); column-gap: 4px; }
    .home > header { grid-column: 1 / -1; padding-bottom: 4px; }
    .hero { height: auto; margin: 0 0 16px 16px; }
    .hero h1 { font-size: clamp(2.9rem, 7vh, 4.4rem); }
    .home > .page-body { min-height: 0; overflow-y: auto; padding-top: 0; gap: 10px; }
    .home .foot { font-size: 0.7rem; }
  }
  /* Short landscape phones: tighter cards so everything still fits. */
  @media (min-width: 720px) and (orientation: landscape) and (max-height: 520px) {
    .cont { gap: 7px; padding: 12px; }
    .stats span { padding: 4px; }
    .stats i { font-size: 1.2rem; }
    .tools a { padding: 6px 2px; }
    .big { min-height: 46px; }
    .home > header { padding-top: calc(8px + var(--safe-t)); }
    .home > .page-body { gap: 8px; padding-bottom: 10px; }
    .hero { margin-bottom: 10px; }
    .log { gap: 6px; padding: 10px; }
    .tools a { flex-direction: row; justify-content: center; gap: 5px; }
    .home .foot { display: none; }
  }
</style>
