<script lang="ts">
  /** The current room as a centred modal: QR to scan, code to type, share link. Opened from Home and the menu. */
  import { flight, flightTitle, roomData } from '../app/flight.svelte';
  import { ui } from '../app/router.svelte';
  import { joinUrl } from '../app/links';
  import { formatRoom, matchCode } from '../engine/room';
  import { tx } from '../i18n/i18n.svelte';
  import QrCode from './QrCode.svelte';

  const code = $derived(flight.code ?? '');
  const url = $derived(code ? joinUrl(code) : '');
  const title = $derived(flightTitle());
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
    <span class="small muted">{tx('Match code', '比對碼')} <b class="mono match">{matchCode(code, roomData)}</b> · {tx('same on every device', '每台裝置應相同')}</span>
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
  @media (max-height: 520px) {
    .modal { width: min(560px, calc(100vw - 32px)); display: grid; grid-template-columns: auto 1fr; column-gap: 18px; align-items: center; justify-items: start; }
    .qr { grid-row: 1 / span 7; grid-column: 1; }
  }
</style>
