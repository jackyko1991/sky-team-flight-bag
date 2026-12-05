<script lang="ts">
  import { activeModules, cardOf, flight, flightTitle, roomData } from '../app/flight.svelte';
  import { href } from '../app/router.svelte';
  import { joinUrl } from '../app/links';
  import { formatRoom, matchCode } from '../engine/room';
  import { iconOf, moduleById } from '../data/modules';
  import { DIFF_COLOUR, DIFF_NAME } from '../data/scenarios';
  import { lt, tx } from '../i18n/i18n.svelte';
  import PageHeader from '../components/PageHeader.svelte';
  import QrCode from '../components/QrCode.svelte';

  const code = $derived(flight.code ?? '');
  const title = $derived(flightTitle());
  const card = $derived(cardOf(flight.setup));
  const mods = $derived(activeModules());
  const url = $derived(code ? joinUrl(code) : '');
  let copied = $state(false);

  async function share(): Promise<void> {
    const data = { title: 'Flight Bag', text: tx(`Join my Sky Team flight: ${formatRoom(code)}`, `加入我的 Sky Team 航班：${formatRoom(code)}`), url };
    if (navigator.share) {
      try { await navigator.share(data); } catch { /* cancelled */ }
    } else {
      await navigator.clipboard.writeText(url);
      copied = true;
      setTimeout(() => (copied = false), 1800);
    }
  }
</script>

<div class="page">
  <PageHeader title={tx('BOARDING', '登機')} back="new" />
  <main class="page-body">
    {#if !code}
      <p>{tx('No flight yet.', '尚無航班。')} <a href={href('new')}>{tx('Start a new flight', '開始新航班')}</a></p>
    {:else}
      <section class="pass">
        <div class="head" style="background: {card ? DIFF_COLOUR[card.difficulty] : '#1d8fb8'}">
          <span class="dot"></span>
          <span class="code">{title.code}</span>
          <span class="nm">{title.name}{card ? ' · ' + tx(...DIFF_NAME[card.difficulty]) : ''}</span>
          {#each mods.slice(0, 4) as k (k)}<img src={iconOf(k)} alt={lt(moduleById(k)?.name)} width="24" height="24" />{/each}
        </div>
        <div class="qr">
          <QrCode text={url} label={tx('QR code to join this flight', '加入航班的 QR 碼')} />
          <span class="eyebrow">{tx('Room code', '房間代碼')}</span>
          <span class="room mono">{formatRoom(code)}</span>
        </div>
        <div class="foot">
          <span><b>{tx('MODULES', '模組')}</b><i class="mono">{mods.length}</i></span>
          <span><b>{tx('DEVICES', '裝置')}</b><i class="mono">{flight.setup?.devices}</i></span>
          <span><b>{tx('MATCH', '比對碼')}</b><i class="mono match">{matchCode(code, roomData)}</i></span>
        </div>
      </section>

      <section class="how">
        <span class="eyebrow light">{tx('Each device checks itself', '每台裝置自行檢查')}</span>
        <p>{tx('No server: the room code carries the whole setup. Any number of devices can join by scanning the QR code or typing the code. A device with different modules or rules data refuses and says why. Same match code = same flight.',
          '不需伺服器：房間代碼包含整個設定。任意數量的裝置都可掃 QR 或輸入代碼加入。模組或規則資料不同的裝置會拒絕並說明原因。比對碼相同 = 同一航班。')}</p>
      </section>
    {/if}
  </main>
  {#if code}
    <footer>
      <button class="btn btn-ghost" onclick={share}>{copied ? tx('Link copied', '已複製連結') : tx('Share link', '分享連結')}</button>
      <a class="btn btn-primary grow" href={href('panel')}>{tx('Take off', '起飛')}</a>
    </footer>
  {/if}
</div>

<style>
  .pass { background: #fff; border-radius: 18px; box-shadow: 0 4px 14px #0002; overflow: hidden; }
  .head { display: flex; align-items: center; gap: 8px; padding: 10px 14px; color: #fff; }
  .head img { box-shadow: 0 0 0 1.5px #fff; border-radius: 6px; }
  .dot { width: 22px; height: 22px; border-radius: 11px; background: #fff; flex: none; }
  .code { font: 900 1.3rem/1 var(--font); white-space: nowrap; }
  .nm { flex: 1; min-width: 0; font: 800 0.8rem var(--font); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .qr { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 16px 14px 12px; }
  .room { font: 700 1.6rem/1 var(--mono); letter-spacing: 0.08em; }
  .foot { border-top: 2px dashed var(--line); display: grid; grid-template-columns: repeat(3, 1fr); text-align: center; padding: 10px 6px; }
  .foot span { display: flex; flex-direction: column; }
  .foot b { font: 700 0.6rem var(--font); letter-spacing: 0.12em; color: var(--muted); }
  .foot i { font: 700 1rem var(--mono); font-style: normal; }
  .match { color: var(--accent); }
  .how { background: #26313c; color: #cfd8e0; border-radius: 16px; padding: 12px; display: flex; flex-direction: column; gap: 6px; font: 500 0.75rem/1.45 var(--font); }
  .light { color: #9fb0c0; }
  footer { position: sticky; bottom: 0; display: flex; gap: 10px; padding: 10px 16px calc(14px + var(--safe-b)); background: var(--paper); border-top: 1px solid var(--line); }
  .grow { flex: 1.4; }
</style>
