<script lang="ts">
  import { apply, cardOf, flight, flightTitle, hasModule, setView, undo } from '../app/flight.svelte';
  import { formatRoom } from '../engine/room';
  import { href, ui } from '../app/router.svelte';
  import { buzz, settings } from '../app/settings.svelte';
  import { keepScreenOn } from '../app/wakeLock.svelte';
  import { alarm, click, radioCleared } from '../app/sound';
  import {
    addReroll, altitudeSide, clearTraffic, COFFEE_MAX, endRound, lastRound, rollTraffic, rounds, setAxis, setCoffee,
    spendReroll, toGo, trafficToRoll, type Patch,
  } from '../engine/flight';
  import { advance, altitudeView, approachView, tracksStatus } from '../engine/tracks';
  import { SOLO_DICE, soloPlace, soloStep } from '../engine/solo';
  import { approachByRef } from '../data/approach';
  import { DIFF_COLOUR } from '../data/scenarios';
  import { progress } from '../app/progress.svelte';
  import { tx } from '../i18n/i18n.svelte';
  import Sheet from '../components/Sheet.svelte';
  import RerollIcon from '../components/RerollIcon.svelte';

  /**
   * Tracks view (the default flight panel): the Approach card on the left, the Altitude card on the right,
   * drawn in our own style with the printed layout. The cards slide down under a fixed window, like the
   * real cards under the board. The board works out the speed; players tap +1 / +2 to move the plane.
   */
  $effect(() => keepScreenOn());
  // The installed app paints its status and navigation bars from theme-color: match this dark view while it is open.
  $effect(() => {
    const meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    const root = document.documentElement;
    const was = meta?.content, bg = root.style.background;
    if (meta) meta.content = '#2a323b';
    root.style.background = '#2a323b';
    return () => { if (meta && was) meta.content = was; root.style.background = bg; };
  });

  const s = $derived(flight.s);
  const card = $derived(cardOf(flight.setup));
  const title = $derived(flightTitle());
  const track = $derived(approachByRef(card?.track));
  const side = $derived(altitudeSide(card?.track, card?.altitudeSide));
  const planeApp = $derived(s.plane === 'app');
  const o = $derived({ axis: planeApp });
  const appr = $derived(approachView(s, o));
  const alts = $derived(altitudeView(s, side));
  /** Index of the Altitude card's current space, counted from 6000 at the bottom. */
  const altIdx = $derived(Math.max(0, alts.findIndex((a) => a.at === 'current')));
  const status = $derived(tracksStatus(s, o));
  const final = $derived(lastRound(s));
  const ended = $derived(!!s.outcome);
  const ice = $derived(hasModule('ice'));
  const headColour = $derived(DIFF_COLOUR[track?.difficulty ?? card?.difficulty ?? 'green'] ?? '#7fbf3f');
  const SIDE_BARS = { greenYellow: ['#7fbf3f', '#e2a514'], redBlack: ['#d8262c', '#15181c'] } as const;

  function act(patch: Patch, sound?: () => void): void {
    apply(patch);
    buzz();
    sound?.();
  }
  function go(n: number): void {
    const p = advance(s, n, o);
    act(p, p.msg ? alarm : click);
  }
  const clear = (i: number): void => act(clearTraffic(s, i), radioCleared);

  // Traffic die: tap the icons on the Current Position, then the number rolled.
  let dieOpen = $state(false);
  function roll(d: number): void {
    act(rollTraffic(s, [d]), click);
    if (trafficToRoll(flight.s) === 0) dieOpen = false;
  }

  // END ROUND: ask first when the setting is on; the final round opens the landing check instead.
  let endAsk = $state(false);
  let landOpen = $state(false);
  function endClick(): void {
    if (final && !ended) { landOpen = true; click(); return; }
    if (settings.confirmEnd && !ended) { endAsk = true; click(); return; }
    endRnd();
  }
  function endRnd(): void {
    endAsk = false;
    const p = endRound(s);
    act(p, p.outcome ? alarm : click);
  }

  // Landing check (R1 p.11): A from the tracks, C from the Axis when the plane is in the app; the rest the players tick from the board.
  let ticked = $state<Record<string, boolean>>({});
  const CHECKS = $derived([
    { id: 'A', en: 'No Airplane tokens on the Approach Track', zh: '航道上沒有飛機標記', auto: true, ok: s.traffic.every((n) => n === 0) },
    { id: 'B', en: 'All Landing Gear and Flaps switches green', zh: '起落架與襟翼開關全部亮綠燈', auto: false, ok: !!ticked.B },
    { id: 'C', en: 'Axis completely horizontal', zh: 'Axis 完全水平', auto: planeApp, ok: planeApp ? s.axis === 0 : !!ticked.C },
    ...(s.glide ? [] : [{ id: 'D', en: 'Speed lower than the Brakes', zh: '速度低於煞車', auto: false, ok: !!ticked.D }]),
    ...(ice ? [{ id: 'ICE', en: 'Ice Brakes: Brake marker past the 5', zh: '冰面煞車：煞車標記越過 5', auto: false, ok: !!ticked.ICE }] : []),
  ]);
  const allOk = $derived(CHECKS.every((c) => c.ok));
  function land(ok: boolean): void {
    act({ outcome: ok ? 'landed' : 'crashed', msg: ok ? 'LANDED' : 'FLIGHT LOST' }, ok ? click : alarm);
    const id = flight.setup?.card;
    if (ok && id && !progress.done.includes(id)) progress.done = [...progress.done, id];
    landOpen = false;
    ticked = {};
  }

  // Solo variant (S. Couture): the dice pill tracks the 8 dice of the round.
  const solo = $derived(s.soloPlaced !== undefined);
  const st = $derived(soloStep(s));
  const dotCol = (i: number): 'blue' | 'orange' => (i % 2 === 0 ? st.lead : st.other);

  /** Our own glyphs. */
  const PLANE = 'M0 -3.6 L0.7 -1 L3.6 0.6 L3.6 1.5 L0.7 0.8 L0.5 2.6 L1.6 3.4 L-1.6 3.4 L-0.5 2.6 L-0.7 0.8 L-3.6 1.5 L-3.6 0.6 L-0.7 -1 Z';
  const CUBE = 'M12 3 L20 7.5 V16.5 L12 21 L4 16.5 V7.5 Z';
  const CUBE_EDGES = 'M4 7.5 L12 12 L20 7.5 M12 12 V21';
  const PIPS: Record<number, number[]> = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
  /** Turn tab marks, −2 … +2 along a gentle arc. */
  const MARKS = [-2, -1, 0, 1, 2].map((p) => ({ p, x: 10 + (p + 2) * 13, y: 9 + Math.abs(p) * 1.6 - (p === 0 ? 1 : 0) }));
</script>

<div class="tracks">
  <header class="bar">
    <button class="ib" aria-label={tx('Open menu', '開啟選單')} onclick={() => (ui.menu = true)}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#cfd8e0" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
    </button>
    <span class="ttl"><b>{title.code}</b> {title.name}</span>
    <span class="rnd mono">{tx('RND', '回合')} {s.round}/{rounds(s)}</span>
    {#if flight.code}
      <button class="ib room" onclick={() => (ui.room = true)} aria-label={tx(`Room ${formatRoom(flight.code)}`, `房間 ${formatRoom(flight.code)}`)}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /><path d="M14 14h3v3h-3zM18 18h3v3h-3z" /></svg>
      </button>
    {/if}
    <button class="ib undo" onclick={() => { if (undo()) click(); }} aria-label={tx('Undo last action', '復原')}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14L4 9l5-5" /><path d="M4 9h10a6 6 0 0 1 0 12h-3" /></svg>
    </button>
  </header>

  {#if !flight.setup}
    <div class="none">
      <p>{tx('No flight yet.', '尚無航班。')}</p>
      <a class="key go" href={href('new')}>{tx('Start a flight', '開始航班')}</a>
    </div>
  {:else}
    <div class="sub">
      <div class="seg" role="group" aria-label={tx('Where is the plane?', '飛機在哪裡？')}>
        <span class="lbl">{tx('PLANE', '飛機')}</span>
        <button aria-pressed={!planeApp} onclick={() => { setView({ plane: 'board' }); click(); }}>{tx('Board', '桌面')}</button>
        <button aria-pressed={planeApp} onclick={() => { setView({ plane: 'app' }); click(); }}>{tx('App', 'App')}</button>
      </div>
      {#if solo}
        <button class="solo" class:done={st.action === 'done'} onclick={() => { if (st.action !== 'done') act(soloPlace(s), click); }}
          aria-label={tx(`Solo: ${st.placed} of ${SOLO_DICE} dice placed. Tap after each die.`, `單人：已放 ${st.placed}/${SOLO_DICE} 顆骰。每放一顆點一下。`)}>
          {#each Array.from({ length: SOLO_DICE }, (_, i) => i) as i (i)}<i class={dotCol(i)} class:on={i < st.placed} class:next={i === st.placed}></i>{/each}
        </button>
      {/if}
      <span class="first {alts[altIdx]?.first}">
        {#if alts[altIdx]?.first === 'pilot'}◀ {tx('PILOT FIRST', '機長先')}{:else}{tx('CO-PILOT FIRST', '副機長先')} ▶{/if}
      </span>
    </div>

    <main class="cards">
      <!-- Approach card: start at the bottom, Airport at the top; it slides down as the plane advances. -->
      <section class="col appr" aria-label={tx('Approach Track', '進場航道')}>
        <div class="head" style="--hc: {headColour}">
          <b>{track?.code ?? title.code}</b><span>{track ? track.name.en : title.name}</span><i class="mono">{tx('TO GO', '剩餘')} {toGo(s)}</i>
        </div>
        <div class="view">
          <div class="stack" style="transform: translateY(calc(var(--sh) * {s.pos}))">
            {#each appr as sp (sp.i)}
              <div class="space {sp.at}" class:airport={sp.airport} class:bad={sp.turnBad}>
                {#if sp.turn}
                  <svg class="tab" viewBox="0 0 72 18" aria-label={tx(`Turn: Axis ${sp.turn.join(', ')} allowed`, `轉彎：允許 Axis ${sp.turn.join('、')}`)}>
                    {#each MARKS as m (m.p)}
                      {#if sp.turn.includes(m.p)}
                        <path d="M{m.x - 4} {m.y - 3} L{m.x + 4} {m.y - 3} L{m.x} {m.y + 4} Z" fill={planeApp && sp.at === 'current' && s.axis === m.p ? '#1d232a' : 'none'} stroke="#2e9a4a" stroke-width="1.4" stroke-linejoin="round" />
                      {:else}
                        <path d="M{m.x - 3.5} {m.y - 3.5} L{m.x + 3.5} {m.y + 3.5} M{m.x + 3.5} {m.y - 3.5} L{m.x - 3.5} {m.y + 3.5}" stroke={planeApp && sp.at === 'current' && s.axis === m.p ? '#1d232a' : '#d8262c'} stroke-width="2.2" stroke-linecap="round" />
                      {/if}
                    {/each}
                  </svg>
                {/if}
                <div class="tile">
                  <div class="planes">
                    {#each Array.from({ length: sp.airplanes }, (_, k) => k) as k (k)}
                      <button class="tok" disabled={sp.at === 'past' || ended} onclick={() => clear(sp.i)} aria-label={tx(`Clear an Airplane token from space ${sp.i + 1} (Radio)`, `從第 ${sp.i + 1} 格移除一架飛機（無線電）`)}>
                        <svg viewBox="-6 -6 12 12" width="20" height="20" aria-hidden="true"><path d={PLANE} fill="#fff" transform="scale(1.25)" /></svg>
                      </button>
                    {/each}
                  </div>
                  {#if sp.airport}
                    <svg class="art" viewBox="0 0 48 28" aria-hidden="true"><g fill="none" stroke="#e8eef3" stroke-width="1.6" stroke-linejoin="round"><path d="M2 26h44" /><path d="M10 26V11M7 11h6v-4H7z" /><path d="M16 26V15h26v11M16 19h26M23 15v11M30 15v11M37 15v11" /></g></svg>
                  {:else if sp.i === 0}
                    <svg class="art cloud" viewBox="0 0 48 20" aria-hidden="true"><path d="M8 16h30a5 5 0 0 0 0-10 8 8 0 0 0-15-2 6 6 0 0 0-10 4 4 4 0 0 0-5 8z" fill="#e8eef3" opacity=".75" /></svg>
                  {/if}
                  {#if sp.icons}
                    <button class="dice" class:live={sp.at === 'current' && sp.iconsLeft > 0 && !ended} disabled={sp.at !== 'current' || sp.iconsLeft === 0 || ended} onclick={() => { dieOpen = true; click(); }}
                      aria-label={tx(`Traffic: roll ${sp.iconsLeft} die`, `交通：擲 ${sp.iconsLeft} 顆骰`)}>
                      {#each Array.from({ length: sp.icons }, (_, k) => k) as k (k)}
                        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" class:spent={sp.at === 'current' && k >= sp.iconsLeft}><path d={CUBE} fill="#15181c" stroke="#15181c" stroke-width="1.5" stroke-linejoin="round" /><path d={CUBE_EDGES} fill="none" stroke="#fff" stroke-width="1.3" /></svg>
                      {/each}
                    </button>
                  {/if}
                </div>
              </div>
            {/each}
          </div>
          <div class="window" class:bad={status.level === 'warning'} aria-hidden="true">
            <svg class="me" viewBox="-6 -6 12 12" width="22" height="22"><path d={PLANE} fill="#f6c343" transform="scale(1.3)" /></svg>
          </div>
        </div>
      </section>

      <!-- Altitude card: 6000 at the bottom, landing at the top; it slides down one space each round. -->
      <section class="col alt" aria-label={tx('Altitude Track', '高度軌')}>
        <div class="head bars">
          <span style="background: {SIDE_BARS[side][0]}"></span><span style="background: {SIDE_BARS[side][1]}"></span>
        </div>
        <div class="view">
          <div class="stack" style="transform: translateY(calc(var(--sh) * {altIdx}))">
            {#each alts as a (a.ft)}
              <div class="space {a.at}" class:unused={!a.used}>
                <div class="tile alt {a.first}">
                  <span class="arrow" aria-hidden="true">{a.first === 'pilot' ? '◀' : '▶'}</span>
                  {#if a.landing}
                    <svg class="art" viewBox="0 0 48 24" aria-hidden="true"><g fill="none" stroke="#e8eef3" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"><path d="M4 20h40" /><path d="M8 14l26-1 6-3-2-2-8 2-6-6h-3l3 6-9 1-3-3H9l1 4z" /></g></svg>
                  {:else}
                    <b class="mono">{a.ft}</b>
                  {/if}
                  {#if a.reroll}<span class="rr" class:taken={a.reroll === 'taken'}><RerollIcon size={22} /></span>{/if}
                </div>
              </div>
            {/each}
          </div>
          <div class="window" aria-hidden="true"></div>
        </div>
      </section>
    </main>

    <p class="status {status.level}" role="status">{status.text}</p>

    <footer class="strip">
      <div class="counters">
        <div class="ctr" role="group" aria-label={tx(`Reroll tokens: ${s.rerolls ?? 0}`, `重擲標記：${s.rerolls ?? 0}`)}>
          <button disabled={!s.rerolls} onclick={() => act(spendReroll(s), click)} aria-label={tx('Spend a Reroll token', '使用重擲標記')}>−</button>
          <span><RerollIcon size={20} /><b class="mono">{s.rerolls ?? 0}</b></span>
          <button onclick={() => act(addReroll(s), click)} aria-label={tx('Add a Reroll token', '加一個重擲標記')}>+</button>
        </div>
        <div class="ctr" role="group" aria-label={tx(`Coffee tokens: ${s.coffee ?? 0}`, `咖啡標記：${s.coffee ?? 0}`)}>
          <button disabled={!(s.coffee ?? 0)} onclick={() => act(setCoffee(s, -1), click)} aria-label={tx('Spend a Coffee token', '使用咖啡標記')}>−</button>
          <span><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9h12v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V9z" /><path d="M16 11h1.5a2.5 2.5 0 0 1 0 5H16" /></svg><b class="mono">{s.coffee ?? 0}</b></span>
          <button disabled={(s.coffee ?? 0) >= COFFEE_MAX} onclick={() => act(setCoffee(s, 1), click)} aria-label={tx('Add a Coffee token', '加一個咖啡標記')}>+</button>
        </div>
        {#if planeApp}
          <div class="ctr axis" role="group" aria-label={tx(`Axis ${s.axis}`, `Axis ${s.axis}`)}>
            <button onclick={() => act(setAxis(s, -1), click)} aria-label={tx('Axis one step toward the Pilot', 'Axis 向機長側一格')}>◀</button>
            <span class="gauge" aria-hidden="true">{#each [-3, -2, -1, 0, 1, 2, 3] as p (p)}<i class:on={s.axis === p} class:edge={Math.abs(p) === 3}></i>{/each}</span>
            <button onclick={() => act(setAxis(s, 1), click)} aria-label={tx('Axis one step toward the Co-Pilot', 'Axis 向副機長側一格')}>▶</button>
          </div>
        {/if}
      </div>
      <div class="keys">
        <button class="key adv" disabled={final || ended || !!s.glide} onclick={() => go(1)}>{tx('ADVANCE', '前進')} <b>+1</b></button>
        <button class="key adv" disabled={final || ended || !!s.glide} onclick={() => go(2)}>{tx('ADVANCE', '前進')} <b>+2</b></button>
        <button class="key end" disabled={ended} onclick={endClick}>{final ? tx('LANDING', '降落') : tx('END ROUND', '結束回合')}</button>
      </div>
    </footer>
  {/if}
</div>

<Sheet dark open={dieOpen} onclose={() => (dieOpen = false)} label={tx('Traffic die', '交通骰')}>
  <h2 class="title">{tx('TRAFFIC DIE', '交通骰')}</h2>
  <p class="small muted">{tx('Roll it and tap the number: an Airplane token goes on that space, counting the Current Position as 1.', '擲骰後點數字：飛機標記放在該格（目前位置算第 1 格）。')}</p>
  <div class="faces">
    {#each [1, 2, 3, 4, 5, 6] as d (d)}
      <button onclick={() => roll(d)} aria-label={String(d)}>
        <svg viewBox="0 0 30 30" width="44" height="44" aria-hidden="true"><rect x="1" y="1" width="28" height="28" rx="6" fill="#e8eef3" />{#each PIPS[d] ?? [] as p (p)}<circle cx={7 + (p % 3) * 8} cy={7 + Math.floor(p / 3) * 8} r="2.6" fill="#1d232a" />{/each}</svg>
        <span>{d}</span>
      </button>
    {/each}
  </div>
</Sheet>

<Sheet dark open={endAsk} onclose={() => (endAsk = false)} label={tx('End round?', '結束回合？')}>
  <h2 class="title">{tx('END ROUND?', '結束回合？')}</h2>
  <p class="small muted">{s.glide ? tx('The Altitude card moves down one space and the plane glides 1 space.', '高度卡下移一格，飛機滑翔 1 格。') : tx('The Altitude card moves down one space.', '高度卡下移一格。')}</p>
  <div class="row2">
    <button class="key" onclick={() => (endAsk = false)}>{tx('Not yet', '還沒')}</button>
    <button class="key end" onclick={endRnd}>{tx('END ROUND', '結束回合')}</button>
  </div>
</Sheet>

<Sheet dark open={landOpen} onclose={() => (landOpen = false)} label={tx('Landing check', '降落檢查')}>
  <h2 class="title">{tx('LANDING CHECK', '降落檢查')}</h2>
  <ul class="checks">
    {#each CHECKS as c (c.id)}
      <li>
        {#if c.auto}
          <span class="ck" class:ok={c.ok}>{c.ok ? '✓' : '✕'}</span>
        {:else}
          <button class="ck box" class:ok={c.ok} aria-pressed={c.ok} onclick={() => { ticked = { ...ticked, [c.id]: !ticked[c.id] }; click(); }} aria-label={tx(c.en, c.zh)}>{c.ok ? '✓' : ''}</button>
        {/if}
        <span><b>{c.id}</b> {tx(c.en, c.zh)}{#if c.auto}<small> · {tx('from the app', '由 App 判斷')}</small>{/if}</span>
      </li>
    {/each}
  </ul>
  <div class="row2">
    <button class="key lost" onclick={() => land(false)}>{tx('FLIGHT LOST', '任務失敗')}</button>
    <button class="key go" disabled={!allOk} onclick={() => land(true)}>{tx('LANDED', '成功降落')}</button>
  </div>
</Sheet>

<style>
  .tracks {
    --sh: clamp(64px, 10.5dvh, 104px);
    position: fixed; inset: 0; display: flex; flex-direction: column; gap: 6px;
    padding: calc(6px + env(safe-area-inset-top)) 8px calc(8px + env(safe-area-inset-bottom));
    background: #2a323b; color: #e8eef3; font-family: var(--cockpit); overflow: hidden;
  }
  .bar { display: flex; align-items: center; gap: 6px; min-height: 40px; }
  .ttl { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.85rem; color: #cfd8e0; }
  .ttl b { color: #fff; margin-right: 4px; }
  .rnd { font-size: 0.8rem; color: #9fb0c0; }
  .ib { display: grid; place-items: center; width: 40px; height: 40px; border: 0; border-radius: 10px; background: #3a4450; color: #cfd8e0; cursor: pointer; }
  .sub { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .seg { display: flex; align-items: center; gap: 2px; padding: 3px; border-radius: 10px; background: #1d232a; }
  .seg .lbl { padding: 0 6px; font-size: 0.66rem; letter-spacing: 0.1em; color: #9fb0c0; }
  .seg button { white-space: nowrap; min-height: 30px; padding: 0 12px; border: 0; border-radius: 8px; background: none; color: #9fb0c0; font: 700 0.78rem var(--cockpit); cursor: pointer; }
  .seg button[aria-pressed='true'] { background: #3a4450; color: #fff; }
  .first { margin-left: auto; padding: 5px 10px; border-radius: 8px; font-size: 0.75rem; font-weight: 700; color: #fff; }
  .first.pilot { background: #2e5bd8; }
  .first.copilot { background: #d9761c; }
  .solo { display: flex; gap: 4px; padding: 7px 9px; border: 0; border-radius: 10px; background: #1d232a; cursor: pointer; }
  .solo i { width: 10px; height: 10px; border-radius: 50%; box-shadow: inset 0 0 0 2px currentColor; opacity: 0.5; }
  .solo i.blue { color: #4f86f7; }
  .solo i.orange { color: #f08a24; }
  .solo i.on { background: currentColor; opacity: 1; }
  .solo i.next { opacity: 1; }
  .solo.done { outline: 2px solid #49d17d; }

  .cards { flex: 1; min-height: 0; display: grid; grid-template-columns: 1.3fr 1fr; gap: 8px; }
  .col { display: flex; flex-direction: column; min-height: 0; border-radius: 14px; background: #c9ced3; overflow: hidden; box-shadow: inset 0 0 0 1px #0003; }
  .head { display: flex; align-items: baseline; gap: 6px; padding: 7px 10px; background: var(--hc); color: #fff; font-family: var(--font); }
  .head b { font-size: 1.15rem; font-weight: 900; }
  .head span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.8rem; font-weight: 700; }
  .head i { font-style: normal; font-size: 0.7rem; opacity: 0.9; }
  .head.bars { flex-direction: column; align-items: center; gap: 4px; padding: 8px 18%; background: #c9ced3; }
  .head.bars span { flex: none; width: 100%; height: 8px; border-radius: 4px; }
  .view { position: relative; flex: 1; min-height: 0; overflow: hidden; }
  /* The stack hangs from just above the bottom: the current space sits in the window, the past slides out below. */
  .stack { position: absolute; left: 0; right: 0; bottom: calc(var(--sh) * 0.45); display: flex; flex-direction: column-reverse; transition: transform 0.45s cubic-bezier(.2, .8, .2, 1); }
  .space { position: relative; height: var(--sh); padding: 6px 7px; flex: none; }
  .space.past { opacity: 0.35; }
  .space.unused { opacity: 0.3; }
  .tile { position: relative; height: 100%; border-radius: 10px; background: radial-gradient(ellipse at 50% 70%, #1f5f8c, #0d2238 75%); display: flex; align-items: center; justify-content: center; box-shadow: inset 0 0 0 1px #0006; }
  .tab { position: absolute; z-index: 1; top: 0; left: 50%; width: 72px; height: 18px; transform: translateX(-50%); background: #fff; border-radius: 0 0 6px 6px; }
  .space.bad .tile { box-shadow: inset 0 0 0 3px #ff5a4f; }
  .planes { position: absolute; left: 6px; top: 50%; transform: translateY(-50%); display: flex; flex-direction: column; gap: 3px; }
  .tok { display: grid; place-items: center; width: 26px; height: 26px; padding: 0; border: 0; border-radius: 50%; background: #15181c; box-shadow: 0 0 0 1.5px #ffffff55; cursor: pointer; }
  .tok:disabled { cursor: default; }
  .art { width: 52%; max-height: 70%; }
  .art.cloud { width: 40%; }
  .dice { position: absolute; bottom: 0; left: 50%; transform: translateX(-50%); display: flex; gap: 2px; padding: 3px 6px 2px; border: 0; border-radius: 6px 6px 0 0; background: #fff; cursor: default; }
  .dice.live { cursor: pointer; box-shadow: 0 0 0 2px #f6c343; animation: pulse 1.4s ease-in-out infinite; }
  .dice .spent { opacity: 0.25; }
  @keyframes pulse { 50% { box-shadow: 0 0 0 4px #f6c34388; } }
  .tile.alt { border: 2px solid; }
  .tile.alt.pilot { border-color: #39a8f0; }
  .tile.alt.copilot { border-color: #f0a030; }
  .tile.alt b { font-size: clamp(1.2rem, 4.6vw, 1.8rem); color: #e8eef3; letter-spacing: 0.04em; }
  .arrow { position: absolute; top: 4px; font-size: 0.85rem; }
  .pilot .arrow { left: 7px; color: #39a8f0; }
  .copilot .arrow { right: 7px; color: #f0a030; }
  .rr { position: absolute; right: 6px; bottom: 6px; display: grid; }
  .rr.taken { opacity: 0.25; }
  /* The board's cut-out: a fixed frame over the current space. */
  .window { position: absolute; left: 2px; right: 2px; bottom: calc(var(--sh) * 0.45 + 2px); height: calc(var(--sh) - 4px); border-radius: 12px; box-shadow: 0 0 0 3px #f6c343, 0 0 0 999px #2a323b22; pointer-events: none; }
  .window.bad { box-shadow: 0 0 0 3px #ff5a4f, 0 0 0 999px #2a323b22; }
  .me { position: absolute; right: -2px; top: 50%; transform: translate(0, -50%) rotate(-90deg); filter: drop-shadow(0 1px 2px #000a); }

  .status { margin: 0; padding: 7px 10px; border-radius: 10px; background: #000; font: 700 0.85rem var(--cockpit); letter-spacing: 0.04em; text-align: center; }
  .status.normal { color: #49d17d; }
  .status.caution { color: #f6c343; }
  .status.warning { color: #ff5a4f; }

  .strip { display: flex; flex-direction: column; gap: 6px; }
  .counters { display: flex; gap: 6px; flex-wrap: wrap; }
  .ctr { display: flex; align-items: center; gap: 2px; padding: 3px; border-radius: 10px; background: #1d232a; }
  .ctr button { width: 36px; height: 34px; border: 0; border-radius: 8px; background: #3a4450; color: #fff; font: 700 1rem var(--cockpit); cursor: pointer; }
  .ctr button:disabled { opacity: 0.35; cursor: default; }
  .ctr span { display: flex; align-items: center; gap: 4px; padding: 0 6px; color: #cfd8e0; }
  .ctr b { min-width: 1ch; color: #fff; }
  .axis { margin-left: auto; }
  .gauge { display: flex; gap: 4px; }
  .gauge i { width: 9px; height: 16px; border-radius: 3px; background: #3a4450; }
  .gauge i.edge { background: #5a2b2b; }
  .gauge i.on { background: #f6c343; }
  .gauge i.on.edge { background: #ff5a4f; }
  .keys { display: grid; grid-template-columns: 1fr 1fr 1.2fr; gap: 6px; }
  .key { min-height: 52px; border: 0; border-radius: 12px; background: #3a4652; color: #fff; font: 700 0.85rem var(--cockpit); letter-spacing: 0.04em; cursor: pointer; text-decoration: none; display: grid; place-items: center; }
  .key:disabled { opacity: 0.35; cursor: default; }
  .key b { font-size: 1.1rem; }
  .key.adv { background: #39c8f0; color: #0b2230; }
  .key.end { background: #f6c343; color: #2a1f00; }
  .key.go { background: #49d17d; color: #062b14; }
  .key.lost { background: #5a2b2b; }
  .none { flex: 1; display: grid; place-content: center; gap: 12px; text-align: center; }
  .none .key { padding: 0 20px; }

  .faces { display: grid; grid-template-columns: repeat(6, 1fr); gap: 6px; }
  .faces button { display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 6px 0; border: 0; border-radius: 10px; background: #2a323b; color: #e8eef3; font: 700 0.85rem var(--cockpit); cursor: pointer; }
  .row2 { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .checks { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
  .checks li { display: flex; align-items: center; gap: 10px; font-size: 0.9rem; }
  .checks small { color: #9fb0c0; }
  .ck { flex: none; display: grid; place-items: center; width: 30px; height: 30px; border-radius: 8px; background: #5a2b2b; color: #fff; font-weight: 800; }
  .ck.ok { background: #1f6b3a; }
  .ck.box { border: 0; background: #2a323b; box-shadow: inset 0 0 0 2px #56626e; cursor: pointer; }
  .ck.box.ok { background: #1f6b3a; box-shadow: none; }

  /* Wide screens (tablets, phones on their side): the controls sit between the two cards. */
  @media (orientation: landscape) and (min-width: 700px) {
    .tracks { display: grid; grid-template-columns: 1.15fr minmax(250px, 0.9fr) 0.85fr; grid-template-rows: auto auto 1fr auto; column-gap: 10px; }
    .bar, .sub { grid-column: 1 / -1; }
    .cards { display: contents; }
    .col.appr { grid-column: 1; grid-row: 3 / 5; }
    .col.alt { grid-column: 3; grid-row: 3 / 5; }
    .status { grid-column: 2; grid-row: 3; align-self: start; }
    .strip { grid-column: 2; grid-row: 4; }
    .keys { grid-template-columns: 1fr 1fr; }
    .keys .end { grid-column: 1 / -1; }
    .axis { margin-left: 0; }
  }
</style>
