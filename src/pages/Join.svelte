<script lang="ts">
  import { activeModules, flightTitle, joinFlight, roomData } from '../app/flight.svelte';
  import { go } from '../app/router.svelte';
  import { decodeRoom, formatRoom, matchCode } from '../engine/room';
  import { iconOf, moduleById } from '../data/modules';
  import { lt, tx } from '../i18n/i18n.svelte';
  import PageHeader from '../components/PageHeader.svelte';
  import QrScan from '../components/QrScan.svelte';

  let { code = '' }: { code?: string } = $props();
  let typed = $state('');
  $effect(() => { typed = code ? formatRoom(code) : ''; });

  const clean = $derived(typed.replace(/[\s-]/g, '').toUpperCase());
  const res = $derived(clean.length >= 13 ? decodeRoom(clean, roomData) : null);
  const reason = $derived(
    !res || res.ok ? '' :
    res.reason === 'data' ? tx('This device has different cards, modules or rules versions. Update the app on both devices (reload while online) and try again.', '此裝置的卡片、模組或規則版本不同。請兩台裝置都更新 App（連線時重新載入）再試。')
    : res.reason === 'version' ? tx('This code is from a different app version. Update the app.', '此代碼來自不同版本。請更新 App。')
    : tx('That isn’t a room code. Check the 13 characters.', '這不是房間代碼。請檢查 13 個字元。'),
  );
  const mods = $derived(res?.ok ? activeModules(res.setup) : []);
  const title = $derived(res?.ok ? flightTitle(res.setup) : null);

  /** Dashes appear as you type: XXXX-XXXX-XXXXX, with none trailing while a group is unfinished. */
  function dashed(v: string): string {
    const c = v.replace(/[^0-9A-Za-z]/g, '').toUpperCase().slice(0, 13);
    return [c.slice(0, 4), c.slice(4, 8), c.slice(8)].filter(Boolean).join('-');
  }
  function onType(e: Event): void {
    const el = e.currentTarget as HTMLInputElement;
    const atEnd = el.selectionStart === el.value.length;
    typed = dashed(el.value);
    el.value = typed;
    if (atEnd) el.setSelectionRange(typed.length, typed.length);
  }

  let scanning = $state(false);
  /** A scanned QR holds the join link (…#/join/CODE); a bare code works too. */
  function scanned(text: string): void {
    scanning = false;
    const m = text.match(/#\/join\/([^/?#]+)/);
    typed = formatRoom(decodeURIComponent(m?.[1] ?? text).replace(/[\s-]/g, '').toUpperCase());
  }

  /** The host runs the flight panel; a joining device shows one of the flight's module panels. */
  const screens = $derived(
    mods.map((k) => moduleById(k)).filter((m) => m?.page).filter((m, i, a) => a.findIndex((x) => x?.page === m?.page) === i)
      .map((m) => ({ to: m!.page!, name: lt(m!.name), icon: iconOf(m!.id) })),
  );
  let screen = $state('');
  $effect(() => { if (!screens.some((x) => x.to === screen)) screen = screens[0]?.to ?? ''; });

  function join(): void {
    if (!res?.ok || !screen) return;
    joinFlight(res.setup, clean);
    go(screen);
  }
</script>

<div class="page">
  <PageHeader title={tx('JOIN FLIGHT', '加入航班')} back="" />
  <main class="page-body">
    <label class="lbl" for="room">{tx('Room code from the host’s Boarding screen', '主機登機畫面上的房間代碼')}</label>
    <input id="room" class="mono" value={typed} oninput={onType} placeholder="XXXX-XXXX-XXXXX" autocomplete="off" autocapitalize="characters" spellcheck="false" inputmode="text" maxlength="18" />
    <button class="btn scanbtn" onclick={() => (scanning = true)}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M7 12h10" /></svg>
      {tx('Scan QR code', '掃描 QR 碼')}
    </button>
    <p class="small muted">{tx('Scanning fills in the code.', '掃描後自動填入代碼。')}</p>

    {#if res && !res.ok}
      <div class="check bad" role="alert"><b>{tx('Can’t join', '無法加入')}</b><span>{reason}</span></div>
    {:else if res?.ok && title}
      <div class="check ok" role="status">
        <span class="row"><b class="code">{title.code}</b><span>{title.name}</span><span class="mono match">{matchCode(clean, roomData)} ✓</span></span>
        <span class="mods">{#each mods as k (k)}<span class="m"><img src={iconOf(k)} alt="" width="18" height="18" />{lt(moduleById(k)?.name)}</span>{/each}</span>
        <span class="small muted">{tx('This device has every module at the right version. Check the match code is the same as the host’s.', '此裝置擁有所有模組且版本正確。請確認比對碼與主機相同。')}</span>
      </div>
      {#if screens.length === 0}
        <p class="check none">{tx('This flight has no module panels: the host’s device runs everything. Nothing to join.', '此航班沒有模組儀表，主機一台就夠了，不需加入。')}</p>
      {:else}
        <span class="lbl">{tx('Use this device for', '此裝置顯示')}</span>
        <div class="screens" role="radiogroup" aria-label={tx('Use this device for', '此裝置顯示')}>
          {#each screens as x (x.to)}
            <button role="radio" aria-checked={screen === x.to} onclick={() => (screen = x.to)}>
              <img src={x.icon} alt="" width="22" height="22" />
              {x.name}
            </button>
          {/each}
        </div>
      {/if}
    {/if}
  </main>
  <footer>
    <button class="btn btn-primary grow" aria-disabled={!res?.ok || !screen} onclick={join}>{screen ? tx(`Join · open ${screens.find((x) => x.to === screen)?.name ?? ''}`, `加入 · 開啟${screens.find((x) => x.to === screen)?.name ?? ''}`) : tx('Join', '加入')}</button>
  </footer>
</div>
{#if scanning}<QrScan onresult={scanned} onclose={() => (scanning = false)} />{/if}

<style>
  .lbl { font: 700 0.85rem var(--font); }
  input { height: 56px; border-radius: 14px; border: 1.5px solid var(--line-2); background: #fff; padding: 0 14px; font: 700 1.3rem var(--mono); letter-spacing: 0.08em; color: var(--ink); text-transform: uppercase; }
  input:focus { outline: 3px solid var(--amber); }
  .check { border-radius: 14px; padding: 12px; display: flex; flex-direction: column; gap: 6px; font: 600 0.82rem/1.4 var(--font); }
  .bad { background: #fdf1d2; color: #8a5a00; box-shadow: inset 0 0 0 1.5px #f0d48a; }
  .ok { background: var(--card); color: var(--ink); box-shadow: inset 0 0 0 1.5px var(--line); }
  .row { display: flex; align-items: center; gap: 8px; }
  .row span:nth-child(2) { flex: 1; }
  .code { font: 900 1.1rem var(--font); }
  .none { background: #f6f2e7; color: var(--muted); }
  .match { color: #2c8a3a; font-weight: 700; }
  .mods { display: flex; flex-wrap: wrap; gap: 6px; }
  .m { display: flex; align-items: center; gap: 4px; padding: 2px 8px 2px 3px; border-radius: 8px; background: #f6f2e7; font-size: 0.72rem; }
  footer { position: sticky; bottom: 0; display: flex; padding: 10px 16px calc(14px + var(--safe-b)); background: var(--paper); border-top: 1px solid var(--line); }
  .grow { flex: 1; }
  .screens { display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); gap: 8px; }
  .screens button { display: flex; align-items: center; gap: 8px; min-height: 52px; padding: 0 12px; border: 0; border-radius: 14px; background: #fff; color: var(--ink); box-shadow: inset 0 0 0 1.5px var(--line-2); font: 700 0.9rem var(--font); cursor: pointer; text-align: left; }
  .screens button img { border-radius: 6px; }
  .screens button[aria-checked='true'] { background: #eef3fd; color: var(--accent-ink); box-shadow: inset 0 0 0 2px var(--accent); }
  .scanbtn { min-height: 52px; gap: 10px; background: #fff; color: var(--accent); box-shadow: inset 0 0 0 1.5px var(--line-2); }
</style>
