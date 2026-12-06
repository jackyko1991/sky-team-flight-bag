<script lang="ts">
  /** The current room as a centred modal: QR to scan, code to type, share link. Opened from Home and the menu. */
  import { activeModules, flight, flightTitle, roomData } from '../app/flight.svelte';
  import { ui } from '../app/router.svelte';
  import { joinUrl } from '../app/links';
  import { restartRoom, serverLabel, sync } from '../app/sync.svelte';
  import { formatPin } from '../app/sync-core';
  import { formatRoom, matchCode } from '../engine/room';
  import { tx } from '../i18n/i18n.svelte';
  import QrCode from './QrCode.svelte';

  const code = $derived(flight.code ?? '');
  const url = $derived(code ? joinUrl(code) : '');
  const title = $derived(flightTitle());
  /** Live sync is on for this flight (off, or joined with a plain code: the modal looks as it always did). */
  const synced = $derived(sync.status !== 'off');
  const statusText = $derived(
    sync.status === 'live' ? tx('Live', '即時同步')
    : sync.status === 'polling' ? tx('Live · slow connection', '即時同步 · 連線較慢')
    : sync.status === 'connecting' ? tx('Connecting…', '連線中…')
    : sync.reason === 'ended' ? tx('Room closed', '房間已關閉')
    : sync.reason === 'rejected' ? tx('Server refused the room', '伺服器拒絕建立房間')
    : tx('Can’t reach the sync server', '無法連線同步伺服器'),
  );
  let copied = $state(false);
  let box = $state<HTMLElement>();

  const close = (): void => { ui.room = false; };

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

  $effect(() => { if (ui.room) box?.focus(); });
</script>

<svelte:window onkeydown={(e) => { if (ui.room && e.key === 'Escape') close(); }} />

{#if ui.room && code}
  <div class="scrim" onclick={close} aria-hidden="true"></div>
  <div class="modal" role="dialog" aria-modal="true" aria-label={tx('Room', '房間')} tabindex="-1" bind:this={box}>
    <button class="x" onclick={close} aria-label={tx('Close', '關閉')}>×</button>
    <span class="eyebrow">{tx('Scan to join', '掃描加入')}</span>
    <span class="fl"><b>{title.code}</b> {title.name}</span>
    <div class="qr"><QrCode text={url} size={220} label={tx('QR code to join this flight', '加入航班的 QR 碼')} /></div>
    <span class="eyebrow">{tx('Room code', '房間代碼')}</span>
    <span class="room mono">{formatRoom(code)}</span>
    {#if synced}
      <div class="sync">
        <span class="pin"><span class="eyebrow">PIN</span><b class="mono">{sync.pin && sync.reason !== 'ended' ? formatPin(sync.pin) : '———'}</b></span>
        <span class="st" data-s={sync.status} role="status"><i aria-hidden="true"></i>{statusText}</span>
        <span class="small muted">{tx('Sync server', '同步伺服器')}: {serverLabel(sync.server)}</span>
        {#if sync.reason === 'ended'}<button class="act" onclick={restartRoom}>{tx('New room', '開新房間')}</button>{/if}
      </div>
    {/if}
    <span class="small muted">{tx('Match code', '比對碼')} <b class="mono match">{matchCode(code, roomData)}</b> · {tx('same on every device', '每台裝置應相同')}</span>
    <span class="small muted">{tx(`${activeModules().length} modules · ${flight.setup?.devices ?? 1} devices`, `${activeModules().length} 個模組 · ${flight.setup?.devices ?? 1} 台裝置`)}</span>
    <button class="btn btn-primary share" onclick={share}>{copied ? tx('Link copied', '已複製連結') : tx('Share link', '分享連結')}</button>
  </div>
{/if}

<style>
  .scrim { position: fixed; inset: 0; z-index: 50; background: #0b1426aa; }
  .modal {
    position: fixed; z-index: 51; left: 50%; top: 50%; transform: translate(-50%, -50%);
    width: min(360px, calc(100vw - 32px)); max-height: calc(100dvh - 32px); overflow: auto;
    display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 18px 18px 16px;
    border-radius: 22px; background: var(--paper); box-shadow: 0 20px 50px #0006; outline: none;
  }
  .x { position: absolute; top: 8px; right: 8px; width: 40px; height: 40px; border: 0; border-radius: 12px; background: none; color: var(--muted); font: 700 1.5rem var(--font); cursor: pointer; }
  .fl { font: 700 0.9rem var(--font); color: var(--ink); }
  .fl b { font-weight: 900; }
  .qr { margin: 6px 0; padding: 8px; border-radius: 16px; background: #fff; box-shadow: inset 0 0 0 1.5px var(--line); }
  .room { font: 700 1.4rem/1.1 var(--mono); letter-spacing: 0.06em; color: var(--ink); }
  .match { color: var(--accent); }
  .share { align-self: stretch; margin-top: 8px; }
  .sync { align-self: stretch; display: grid; grid-template-columns: auto 1fr; align-items: center; gap: 2px 12px; margin: 4px 0; padding: 8px 12px; border-radius: 14px; background: #fff; box-shadow: inset 0 0 0 1.5px var(--line); }
  .pin { grid-row: span 2; display: flex; flex-direction: column; align-items: center; }
  .pin b { font: 700 1.3rem/1.1 var(--mono); letter-spacing: 0.08em; color: var(--ink); }
  .st { display: flex; align-items: center; gap: 6px; font: 700 0.8rem var(--font); color: var(--ink); }
  .st i { width: 9px; height: 9px; border-radius: 50%; background: #b9b2a0; }
  .st[data-s='live'] i { background: #2c8a3a; }
  .st[data-s='polling'] i { background: #c99a1a; }
  .st[data-s='connecting'] i { background: #c99a1a; animation: blink 1s infinite; }
  .st[data-s='error'] i { background: var(--red); }
  .sync .act { grid-column: 1 / -1; justify-self: stretch; height: 34px; margin-top: 6px; border-radius: 10px; border: 1.5px solid var(--accent); background: transparent; color: var(--accent); font: 800 0.75rem var(--font); cursor: pointer; }
  @keyframes blink { 50% { opacity: 0.3; } }
  @media (prefers-reduced-motion: reduce) { .st i { animation: none !important; } }
  @media (max-height: 520px) {
    .modal { width: min(560px, calc(100vw - 32px)); display: grid; grid-template-columns: auto 1fr; column-gap: 18px; align-items: center; justify-items: start; }
    .qr { grid-row: 1 / span 8; grid-column: 1; }
    .sync { justify-self: stretch; }
  }
</style>
