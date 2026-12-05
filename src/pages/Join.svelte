<script lang="ts">
  import { activeModules, flightTitle, joinFlight, roomData } from '../app/flight.svelte';
  import { go } from '../app/router.svelte';
  import { decodeRoom, formatRoom, matchCode } from '../engine/room';
  import { iconOf, moduleById } from '../data/modules';
  import { lt, tx } from '../i18n/i18n.svelte';
  import PageHeader from '../components/PageHeader.svelte';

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

  function join(): void {
    if (!res?.ok) return;
    joinFlight(res.setup, clean);
    go('panel');
  }
</script>

<div class="page">
  <PageHeader title={tx('JOIN FLIGHT', '加入航班')} back="" />
  <main class="page-body">
    <label class="lbl" for="room">{tx('Room code from the host’s Boarding screen', '主機登機畫面上的房間代碼')}</label>
    <input id="room" class="mono" bind:value={typed} placeholder="XXXX-XXXX-XXXXX" autocomplete="off" autocapitalize="characters" spellcheck="false" inputmode="text" maxlength="18" />
    <p class="small muted">{tx('Or scan the host’s QR code with your camera: it opens this screen with the code filled in.', '或用相機掃主機的 QR 碼，會自動填入代碼。')}</p>

    {#if res && !res.ok}
      <div class="check bad" role="alert"><b>{tx('Can’t join', '無法加入')}</b><span>{reason}</span></div>
    {:else if res?.ok && title}
      <div class="check ok" role="status">
        <span class="row"><b class="code">{title.code}</b><span>{title.name}</span><span class="mono match">{matchCode(clean, roomData)} ✓</span></span>
        <span class="mods">{#each mods as k (k)}<span class="m"><img src={iconOf(k)} alt="" width="18" height="18" />{lt(moduleById(k)?.name)}</span>{/each}</span>
        <span class="small">{tx('This device has every module at the right version. Check the match code is the same as the host’s.', '此裝置擁有所有模組且版本正確。請確認比對碼與主機相同。')}</span>
      </div>
    {/if}
  </main>
  <footer>
    <button class="btn btn-primary grow" aria-disabled={!res?.ok} onclick={join}>{tx('Join and open panel', '加入並開啟儀表')}</button>
  </footer>
</div>

<style>
  .lbl { font: 700 0.85rem var(--font); }
  input { height: 56px; border-radius: 14px; border: 1.5px solid var(--line-2); background: #fff; padding: 0 14px; font: 700 1.3rem var(--mono); letter-spacing: 0.08em; color: var(--ink); text-transform: uppercase; }
  input:focus { outline: 3px solid var(--amber); }
  .check { border-radius: 14px; padding: 12px; display: flex; flex-direction: column; gap: 6px; font: 600 0.82rem/1.4 var(--font); }
  .bad { background: #3b3520; color: #f6c343; }
  .ok { background: #26313c; color: #fff; }
  .row { display: flex; align-items: center; gap: 8px; }
  .row span:nth-child(2) { flex: 1; }
  .code { font: 900 1.1rem var(--font); }
  .match { color: #49d17d; font-weight: 700; }
  .mods { display: flex; flex-wrap: wrap; gap: 6px; }
  .m { display: flex; align-items: center; gap: 4px; padding: 2px 8px 2px 3px; border-radius: 8px; background: #3a4652; font-size: 0.72rem; }
  footer { position: sticky; bottom: 0; display: flex; padding: 10px 16px calc(14px + var(--safe-b)); background: var(--paper); border-top: 1px solid var(--line); }
  .grow { flex: 1; }
</style>
