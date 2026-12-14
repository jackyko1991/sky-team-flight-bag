<script lang="ts">
  import { href, route, ui } from '../app/router.svelte';
  import { activeModules, flight } from '../app/flight.svelte';
  import { install, installAvailable, promptInstall } from '../app/install.svelte';
  import { moduleById, iconOf } from '../data/modules';
  import { BOXES } from '../data/boxes';
  import { formatRoom } from '../engine/room';
  import { settings } from '../app/settings.svelte';
  import { lt, tx } from '../i18n/i18n.svelte';

  const here = $derived(route.parts[0] ?? '');
  const mods = $derived(activeModules());
  const panels = $derived(mods.map((id) => moduleById(id)).filter((m) => m?.page).filter((m, i, a) => a.findIndex((x) => x?.page === m?.page) === i));

  function key(e: KeyboardEvent): void {
    if (ui.menu && e.key === 'Escape') ui.menu = false;
  }
</script>

<svelte:window onkeydown={key} />

<div class="scrim" class:open={ui.menu} onclick={() => (ui.menu = false)} aria-hidden="true"></div>
<nav class="drawer" class:open={ui.menu} aria-label={tx('Main menu', '主選單')} inert={!ui.menu}>
  <a class="brand" href={href('')} aria-label={tx('Flight Bag home', 'Flight Bag 首頁')} onclick={() => (ui.menu = false)}>
    <span class="lock">SKY TEAM · {tx('FAN COMPANION APP', '粉絲輔助 App')}</span>
    <span class="name">{tx('FLIGHT BAG', '電子飛行包')}<span class="efb">EFB</span></span>
  </a>
  <div class="items">
    <span class="eyebrow">{tx('Fly', '飛行')}</span>
    <a href={href('new')} class="item" class:on={here === 'new' || here === 'scenarios'}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
      <span>{tx('New flight', '新航班')}</span>
    </a>
    {#if flight.code}
      <!-- The current room: tap for the QR code so others can join. -->
      <button class="item roomitem" onclick={() => { ui.menu = false; ui.room = true; }} aria-label={tx(`Room code ${formatRoom(flight.code)}, show QR to join`, `房間代碼 ${formatRoom(flight.code)}，顯示加入 QR 碼`)}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /><path d="M14 14h3v3h-3zM18 18h3v3h-3zM14 20h2M20 14v2" /></svg>
        <span class="rc mono">{formatRoom(flight.code)}</span>
        <span class="tag">{tx('ROOM', '房間')}</span>
      </button>
    {/if}
    <a href={href('panel')} class="item" class:sub={!!flight.code} class:on={here === 'panel' || here === 'tracks' || here === 'cockpit'}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M5 13h3l2-4 3 7 2-3h4" /></svg>
      <span>{tx('Flight panel', '飛行儀表')}</span>
      {#if flight.setup}<span class="tag mono">RND {flight.s.round}</span>{/if}
    </a>
    <!-- Which view the flight panel opens on this device: the cards (default) or the full cockpit. -->
    <div class="view" class:sub={!!flight.code} role="group" aria-label={tx('Flight panel view', '飛行儀表檢視')}>
      <a href={href('tracks')} aria-current={settings.panelView === 'tracks' ? 'true' : undefined}>{tx('Tracks', '航道')}</a>
      <a href={href('cockpit')} aria-current={settings.panelView === 'cockpit' ? 'true' : undefined}>{tx('Cockpit', '駕駛艙')}</a>
    </div>
    {#each panels as m (m!.id)}
      <a href={href(m!.page!)} class="item sub" class:on={here === m!.page}>
        <img src={iconOf(m!.id)} alt="" width="22" height="22" />
        <span>{lt(m!.name)}</span>
      </a>
    {/each}
    <span class="eyebrow">{tx('Boxes', '盒裝與變體')}</span>
    <a href={href('box')} class="item" class:on={here === 'box' && !route.parts[1]}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" /><path d="M4 7.5l8 4.5 8-4.5M12 12v9" /></svg>
      <span>{tx('All boxes', '全部盒裝與變體')}</span>
    </a>
    {#each BOXES as b (b.key)}
      <a href={href(`box/${b.key}`)} class="item sub" class:soon={!b.ready} class:on={here === 'box' && route.parts[1] === b.key}>
        <img class="bx" src={iconOf(b.icon)} alt="" width="22" height="22" style="box-shadow: 0 0 0 2px {b.art.match(/#[0-9a-f]{6}/g)?.[1]}" />
        <span>{lt(b.name)}</span>
        {#if !b.ready}<span class="soonb">{tx('SOON', '即將')}</span>{/if}
        <span class="kind {b.kind}">{b.kind === 'official' ? tx('OFFICIAL', '官方') : b.kind === 'fan' ? tx('FAN', '粉絲') : tx('HOMEBREW', '自製')}</span>
      </a>
    {/each}
    <span class="eyebrow">{tx('Developers', '開發者')}</span>
    <a href={href('api')} class="item" class:on={here === 'api'}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 7l-5 5 5 5M16 7l5 5-5 5M13.5 4l-3 16" /></svg>
      <span>{tx('Sync API standard', '同步 API 標準')}</span>
    </a>
  </div>
  <div class="foot">
    {#if installAvailable()}
      <button class="install" onclick={promptInstall}>
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="2.5" width="12" height="19" rx="2.5" /><path d="M12 7v7M9 11l3 3 3-3" /></svg>
        <span>{tx('Install app', '安裝 App')}</span>
        <span class="small">{tx('Works offline', '離線可用')}</span>
      </button>
      {#if install.showIosHelp}
        <p class="ios small">{tx('In Safari, tap Share, then Add to Home Screen.', '在 Safari 按「分享」，再選「加入主畫面」。')}</p>
      {/if}
    {/if}
    <div class="row">
      <a href={href('settings')}>{tx('Settings', '設定')}</a>
      <a href={href('settings/about')}>{tx('About', '關於')}</a>
    </div>
    <a class="coffee" href="https://buymeacoffee.com/jackyko1991" target="_blank" rel="noreferrer">☕ {tx('Buy me a coffee', '請我喝杯咖啡')}</a>
  </div>
</nav>

<style>
  .scrim { position: fixed; inset: 0; background: #0b1426cc; opacity: 0; pointer-events: none; transition: opacity .25s; z-index: 30; }
  .scrim.open { opacity: 1; pointer-events: auto; }
  .drawer {
    position: fixed; top: 0; bottom: 0; left: 0; width: min(318px, 86vw); z-index: 31;
    transform: translateX(-102%); transition: transform .3s cubic-bezier(.2,.8,.2,1);
    background: var(--paper); display: flex; flex-direction: column; box-shadow: 8px 0 30px #0004;
  }
  .drawer.open { transform: none; }
  .brand { text-decoration: none; color: inherit; display: flex; flex-direction: column; padding: calc(18px + var(--safe-t)) 20px 14px; background: linear-gradient(180deg, #8cc0ee, #cfe6f7); }
  .lock { margin-bottom: 4px; font: 800 0.72rem var(--font); letter-spacing: 0.12em; color: var(--title); }
  :global(:root[lang='zh-Hant']) .lock { letter-spacing: 0.05em; }
  .name { font: italic 900 1.9rem/1 var(--font); color: var(--title); }
  .efb { display: inline-block; margin-left: 0.3em; padding: 0.15em 0.35em; border: 2px solid var(--title); border-radius: 5px; font: 800 0.36em/1 var(--font); font-style: normal; letter-spacing: 0.08em; vertical-align: top; }
  .items { flex: 1; overflow: auto; padding: 12px 10px; display: flex; flex-direction: column; gap: 2px; }
  .items .eyebrow { padding: 8px 12px 4px; }
  .item { display: flex; align-items: center; gap: 12px; min-height: 48px; padding: 0 12px; border-radius: 12px; color: var(--ink); text-decoration: none; font: 700 0.95rem var(--font); }
  .item span:first-of-type { flex: 1; }
  .item.sub { min-height: 40px; padding-left: 26px; font-size: 0.85rem; }
  /* Current page: a light tint and an accent bar, not a heavy dark fill. */
  .item.on { background: var(--paper-2); box-shadow: inset 3px 0 0 var(--accent); }
  .view { display: flex; gap: 4px; margin: 0 12px 4px 46px; padding: 3px; border-radius: 10px; background: var(--paper-2); }
  .view.sub { margin-left: 60px; }
  .view a { flex: 1; min-height: 32px; display: flex; align-items: center; justify-content: center; border-radius: 8px; color: var(--muted); text-decoration: none; font: 700 0.8rem var(--font); }
  .view a[aria-current='true'] { background: var(--card); color: var(--ink); box-shadow: 0 1px 3px #0002; }
  .tag { font: 700 0.69rem var(--mono); color: var(--muted); }

  .bx { flex: none; border-radius: 6px; }
  .roomitem { width: 100%; border: 0; background: none; cursor: pointer; text-align: left; }
  .rc { white-space: nowrap; font-family: var(--mono); font-size: 0.95rem; letter-spacing: 0.04em; }
  /* Boxes not playable yet: greyed, still openable for their rules and files. */
  .item.soon { color: var(--muted); }
  .item.soon .bx { filter: grayscale(1); opacity: 0.55; }
  .item.soon .kind { color: var(--faint); }
  .kind { flex: none; min-width: 3.4em; text-align: right; font: 800 0.6rem var(--font); letter-spacing: 0.08em; }
  .kind.official { color: var(--accent); }
  .kind.fan { color: #1a8ab0; }
  .kind.homebrew { color: #7a5cd0; }
  .soonb { flex: none; padding: 2px 6px; border-radius: 6px; background: var(--paper-2); color: var(--muted); font: 800 0.6rem var(--font); letter-spacing: 0.08em; }
  .foot { border-top: 1px solid var(--line); padding: 10px 10px calc(14px + var(--safe-b)); display: flex; flex-direction: column; gap: 6px; }
  .install { width: 100%; min-height: 46px; display: flex; align-items: center; gap: 10px; padding: 0 12px; border-radius: 12px; border: 0; background: var(--accent); color: #fff; font: 800 0.9rem var(--font); cursor: pointer; text-align: left; }
  .install span:first-of-type { flex: 1; }
  .ios { padding: 8px 10px; border-radius: 10px; background: #26313c; color: #fff; }
  .coffee { align-self: center; margin-top: 2px; padding: 6px 14px; border-radius: 999px; background: #fde047; color: #1f2937; text-decoration: none; font: 700 0.82rem var(--font); }
  .coffee:hover { background: #facc15; }
  .row { display: flex; }
  .row a { flex: 1; min-height: 44px; display: flex; align-items: center; justify-content: center; color: var(--ink); text-decoration: none; font: 700 0.82rem var(--font); }
</style>
