<script lang="ts">
  import { flight, hasModule } from '../app/flight.svelte';
  import { go, href, route } from '../app/router.svelte';
  import { ROUND_MS, resetTimer, startTimer, stopTimer, timer } from '../app/timer.svelte';
  import { keepScreenOn } from '../app/wakeLock.svelte';
  import { iconOf } from '../data/modules';
  import { rounds } from '../engine/flight';
  import { tx } from '../i18n/i18n.svelte';
  import PageHeader from '../components/PageHeader.svelte';
  import RoomTag from '../components/RoomTag.svelte';

  $effect(() => keepScreenOn());

  const s = $derived(flight.s);
  const secs = $derived(Math.ceil(timer.left / 1000));
  const frac = $derived(timer.left / ROUND_MS);
  const urgent = $derived(timer.state === 'running' && secs <= 10);
  // Ring: r = 100, circumference ≈ 628.3
  const C = 2 * Math.PI * 100;
</script>

<div class="page dark">
  <PageHeader title={tx('REAL-TIME', '即時')} icon={iconOf('realtime')}
    sub={flight.setup ? tx(`Official module · round ${s.round}/${rounds(s)}`, `官方模組 · 第 ${s.round}/${rounds(s)} 回合`) : tx('Official module', '官方模組')}
    onback={() => go(route.prev ?? (flight.setup ? 'panel' : ''))} />

  <main class="page-body">
    {#if flight.setup && !hasModule('realtime')}<p class="note">{tx('Real-time is not in this flight. You can still use the timer.', '此航班未啟用即時模組，仍可使用計時器。')}</p>{/if}

    <button class="dial" class:urgent class:expired={timer.state === 'expired'} onclick={() => (timer.state === 'running' ? stopTimer() : timer.state === 'idle' ? startTimer() : undefined)}
      aria-label={timer.state === 'running' ? tx(`${secs} seconds left. Tap when all dice are placed.`, `剩 ${secs} 秒。全部放好時點一下。`) : timer.state === 'idle' ? tx('Start the 60-second timer', '開始 60 秒計時') : tx('Round over', '回合結束')}>
      <svg viewBox="0 0 240 240" aria-hidden="true">
        <circle cx="120" cy="120" r="100" fill="none" stroke="#2b333c" stroke-width="18" />
        <circle cx="120" cy="120" r="100" fill="none" stroke={timer.state === 'expired' ? '#d8262c' : urgent ? '#ff5a4f' : '#f6a623'} stroke-width="18" stroke-linecap="round"
          stroke-dasharray={C} stroke-dashoffset={C * (1 - frac)} transform="rotate(-90 120 120)" />
      </svg>
      <span class="num mono" aria-live="off">{timer.state === 'expired' ? '0' : secs}<small>″</small></span>
      <span class="state">
        {timer.state === 'idle' ? tx('TAP TO START', '點一下開始')
        : timer.state === 'running' ? tx('TAP WHEN ALL DICE ARE PLACED', '全部放好時點一下')
        : timer.state === 'stopped' ? tx('ALL DICE PLACED IN TIME', '準時放好所有骰子')
        : tx('TIME UP', '時間到')}
      </span>
    </button>

    {#if timer.state === 'expired'}
      <div class="alert" role="alert">
        <b>{tx('Stop: no more dice this round.', '停止：本回合不能再放骰子。')}</b>
        <span>{tx('Dice not yet placed are ignored. If the Axis or an Engine space is empty, the flight is lost.', '尚未放置的骰子作廢。若 Axis 或引擎格是空的，即失敗。')}</span>
      </div>
    {/if}

    <div class="row">
      {#if timer.state === 'idle'}
        <button class="btn btn-primary grow" onclick={startTimer}>{tx('Start 60 s (dice rolled)', '開始 60 秒（已擲骰）')}</button>
      {:else if timer.state === 'running'}
        <button class="btn btn-primary grow" onclick={stopTimer}>{tx('All dice placed', '全部骰子已放好')}</button>
      {:else}
        <button class="btn btn-primary grow" onclick={resetTimer}>{tx('Next round: reset', '下一回合：重設')}</button>
      {/if}
    </div>
    {#if timer.state === 'running'}<button class="btn btn-ghost" onclick={resetTimer}>{tx('Cancel (misstart)', '取消（誤按）')}</button>{/if}

    <section class="how">
      <span class="eyebrow light">{tx('How it works', '玩法')}</span>
      <p>{tx('Start the timer the moment you have rolled your dice. When it runs out the round ends at once: you cannot place any more dice.', '擲完骰子後立刻開始計時。時間一到回合立即結束，不能再放骰子。')}</p>
      <p class="small muted">{tx('The last 5 seconds beep (if sounds are on). The screen stays on.', '最後 5 秒會嗶聲（若開啟音效）。螢幕保持開啟。')} <a href={href('rules/official')}>{tx('Flight log p.5', '飛行日誌 p.5')}</a></p>
    </section>
  </main>
  <RoomTag dark />
</div>

<style>
  .dark { background: #16202b; color: #e8eef3; }
  .dark :global(.muted) { color: #9fb0c0; }
  .note { padding: 8px 10px; border-radius: 10px; background: #3b3520; color: #f6c343; font: 700 0.78rem var(--font); }
  .dial { position: relative; align-self: center; width: min(78vw, 320px); aspect-ratio: 1; border: 0; border-radius: 32px; background: #0b0f14; box-shadow: inset 0 0 0 2px #2b333c, 0 8px 24px #0006; color: #fff; cursor: pointer; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 0; }
  .dial svg { position: absolute; inset: 8%; width: 84%; height: 84%; }
  .dial svg circle:last-child { transition: stroke-dashoffset 0.1s linear, stroke 0.3s; }
  .num { position: relative; font: 700 5.2rem/1 var(--mono); color: #f6a623; }
  .num small { font-size: 0.45em; }
  .urgent .num { color: #ff5a4f; animation: pulse 1s steps(2) infinite; }
  .expired .num { color: #d8262c; }
  .state { position: relative; margin-top: 8px; max-width: 60%; text-align: center; font: 800 0.68rem var(--font); letter-spacing: 0.12em; color: #9fb0c0; }
  @keyframes pulse { 50% { opacity: 0.55; } }
  @media (prefers-reduced-motion: reduce) { .urgent .num { animation: none; } }
  .alert { padding: 12px; border-radius: 14px; background: #5a1d1f; color: #ffd6d6; display: flex; flex-direction: column; gap: 4px; font: 600 0.85rem/1.4 var(--font); }
  .alert b { color: #fff; }
  .row { display: flex; gap: 8px; }
  .grow { flex: 1; min-height: 56px; }
  .btn-ghost { color: #e8eef3; }
  .how { display: flex; flex-direction: column; gap: 6px; padding: 12px; border-radius: 14px; background: #26313c; font: 500 0.85rem/1.45 var(--font); }
  .light { color: #9fb0c0; }
</style>
