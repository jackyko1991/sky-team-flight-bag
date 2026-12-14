<script lang="ts">
  import { activeModules, apply, cardOf, flight, flightTitle, undo } from '../app/flight.svelte';
  import { formatRoom } from '../engine/room';
  import { href, ui } from '../app/router.svelte';
  import { buzz } from '../app/settings.svelte';
  import { keepScreenOn } from '../app/wakeLock.svelte';
  import { click, radioCleared } from '../app/sound';
  import { altitudeSide, type Patch } from '../engine/flight';
  import { addPlane, altitudeSpaces, approachSpaces, removePlane, toggleReroll } from '../engine/tracks';
  import { approachByRef } from '../data/approach';
  import { DIFF_COLOUR } from '../data/scenarios';
  import { tx } from '../i18n/i18n.svelte';
  import RerollIcon from '../components/RerollIcon.svelte';
  import AbilityStar from '../components/AbilityStar.svelte';
  import { iconOf, moduleById } from '../data/modules';
  import { lt } from '../i18n/i18n.svelte';

  /**
   * Tracks view (the default flight panel): the Approach card on the left and the Altitude card on the right,
   * drawn in our own style with the printed layout. Players scroll each card by hand, like sliding the real ones.
   * Tap + on a space to add an Airplane token, tap a token to take it off, tap a Reroll icon to take its token.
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
  const appr = $derived(approachSpaces(s));
  const alts = $derived(altitudeSpaces(s, side));
  /** The card's colour, modules and Special Abilities star, as printed at the top of the card. */
  const headColour = $derived(DIFF_COLOUR[card?.difficulty ?? track?.difficulty ?? 'green'] ?? '#7fbf3f');
  const mods = $derived(activeModules());
  const SIDE_BARS = { greenYellow: ['#7fbf3f', '#e2a514'], redBlack: ['#d8262c', '#15181c'] } as const;

  function act(patch: Patch, sound?: () => void): void {
    apply(patch);
    buzz();
    sound?.();
  }

  // Both cards start at their first space, at the bottom; scroll up and down to slide them like the real cards.
  let apprEl = $state<HTMLElement>();
  let altEl = $state<HTMLElement>();
  $effect(() => {
    for (const el of [apprEl, altEl]) if (el) el.scrollTop = el.scrollHeight;
  });

  /**
   * Drag a card up or down, exactly one space per drag, like sliding the real card one notch.
   * Fingers scroll natively and snap one space at a time (scroll-snap-stop: always); a mouse or pen drags here,
   * then the card settles one space on in the drag's direction. A drag swallows the click that follows.
   */
  function drag(el: HTMLElement): { destroy: () => void } {
    let y0 = 0, top0 = 0, id = -1, moved = false;
    const down = (e: PointerEvent): void => {
      if (e.pointerType === 'touch' || e.button !== 0) return;
      id = e.pointerId; y0 = e.clientY; top0 = el.scrollTop; moved = false;
    };
    const move = (e: PointerEvent): void => {
      if (e.pointerId !== id) return;
      const dy = e.clientY - y0;
      if (!moved && Math.abs(dy) > 4) { moved = true; el.setPointerCapture(id); el.classList.add('dragging'); }
      if (moved) el.scrollTop = top0 - dy;
    };
    const up = (e: PointerEvent): void => {
      if (e.pointerId !== id) return;
      id = -1;
      el.classList.remove('dragging');
      if (!moved) return;
      const step = (el.querySelector('.space') as HTMLElement | null)?.offsetHeight ?? 0;
      el.scrollTo({ top: top0 + (e.clientY > y0 ? -step : step), behavior: 'smooth' });
    };
    const clickGuard = (e: MouseEvent): void => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('click', clickGuard, true);
    return {
      destroy: () => {
        el.removeEventListener('pointerdown', down);
        el.removeEventListener('pointermove', move);
        el.removeEventListener('pointerup', up);
        el.removeEventListener('pointercancel', up);
        el.removeEventListener('click', clickGuard, true);
      },
    };
  }

  /** Our own glyphs. */
  const PLANE = 'M0 -3.6 L0.7 -1 L3.6 0.6 L3.6 1.5 L0.7 0.8 L0.5 2.6 L1.6 3.4 L-1.6 3.4 L-0.5 2.6 L-0.7 0.8 L-3.6 1.5 L-3.6 0.6 L-0.7 -1 Z';
  const CUBE = 'M12 3 L20 7.5 V16.5 L12 21 L4 16.5 V7.5 Z';
  const CUBE_EDGES = 'M4 7.5 L12 12 L20 7.5 M12 12 V21';
  /** Turn tab marks, −2 … +2 along a gentle arc. */
  /** Turn tab marks, −2 … +2 along a circular arc (highest in the middle), each turned along it, as printed. */
  const MARKS = [-2, -1, 0, 1, 2].map((p) => {
    const a = p * 22, rad = (a * Math.PI) / 180;
    return { p, a, x: 40 + 34 * Math.sin(rad), y: 43 - 34 * Math.cos(rad) };
  });
</script>

<div class="tracks">
  <header class="bar">
    <button class="ib" aria-label={tx('Open menu', '開啟選單')} onclick={() => (ui.menu = true)}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#cfd8e0" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16" /></svg>
    </button>
    <span class="ttl"><b>{title.code}</b> {title.name}</span>
    {#if flight.code}
      <button class="ib" onclick={() => (ui.room = true)} aria-label={tx(`Room ${formatRoom(flight.code)}`, `房間 ${formatRoom(flight.code)}`)}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" /><rect x="14" y="3" width="7" height="7" /><rect x="3" y="14" width="7" height="7" /><path d="M14 14h3v3h-3zM18 18h3v3h-3z" /></svg>
      </button>
    {/if}
    <button class="ib" onclick={() => { if (undo()) click(); }} aria-label={tx('Undo last action', '復原')}>
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 14L4 9l5-5" /><path d="M4 9h10a6 6 0 0 1 0 12h-3" /></svg>
    </button>
  </header>

  {#if !flight.setup}
    <div class="none">
      <p>{tx('No flight yet.', '尚無航班。')}</p>
      <a class="start" href={href('new')}>{tx('Start a flight', '開始航班')}</a>
    </div>
  {:else}
    <main class="cards">
      <!-- Approach card: start at the bottom, Airport at the top. -->
      <section class="scroll" aria-label={tx('Approach Track', '進場航道')} bind:this={apprEl} use:drag>
        <div class="room" aria-hidden="true"></div>
        <div class="card">
          <div class="head" style="--hc: {headColour}">
            <span class="nm"><b>{track?.code ?? title.code}</b><span>{track ? track.name.en : title.name}</span></span>
            <span class="ics">
              {#each mods as k (k)}<img src={iconOf(k)} alt={lt(moduleById(k)?.name)} title={lt(moduleById(k)?.name)} width="26" height="26" />{/each}
              {#if card?.abilities}<span class="star" title={tx('Special Abilities', '特殊能力')}><AbilityStar n={card.abilities} size={28} /></span>{/if}
            </span>
          </div>
          {#each [...appr].reverse() as sp (sp.i)}
            <div class="space" aria-label={tx(`Space ${sp.i + 1}: ${sp.airplanes} Airplane tokens`, `第 ${sp.i + 1} 格：${sp.airplanes} 架飛機`)}>
              {#if sp.turn}
                <svg class="tab" viewBox="0 0 80 25" aria-hidden="true">
                  {#each MARKS as m (m.p)}
                    <g transform="translate({m.x.toFixed(1)} {m.y.toFixed(1)}) rotate({m.a})">
                      {#if sp.turn.includes(m.p)}
                        <path d="M-4 -3 L4 -3 L0 4 Z" fill="none" stroke="#2e9a4a" stroke-width="1.4" stroke-linejoin="round" />
                      {:else}
                        <path d="M-3.5 -3.5 L3.5 3.5 M3.5 -3.5 L-3.5 3.5" stroke="#d8262c" stroke-width="2.2" stroke-linecap="round" />
                      {/if}
                    </g>
                  {/each}
                </svg>
              {/if}
              <div class="tile">
                <div class="planes">
                  {#each Array.from({ length: sp.airplanes }, (_, k) => k) as k (k)}
                    <button class="tok" onclick={() => act(removePlane(s, sp.i), radioCleared)} aria-label={tx(`Take an Airplane token off space ${sp.i + 1}`, `從第 ${sp.i + 1} 格移除一架飛機`)}>
                      <svg viewBox="-6 -6 12 12" width="20" height="20" aria-hidden="true"><path d={PLANE} fill="#fff" transform="scale(1.25)" /></svg>
                    </button>
                  {/each}
                  <button class="tok add" onclick={() => act(addPlane(s, sp.i), click)} aria-label={tx(`Add an Airplane token on space ${sp.i + 1}`, `在第 ${sp.i + 1} 格加一架飛機`)}>
                    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke="#fff" stroke-width="3" stroke-linecap="round" /></svg>
                  </button>
                </div>
                {#if sp.airport}
                  <svg class="art" viewBox="0 0 48 28" aria-hidden="true"><g fill="none" stroke="#e8eef3" stroke-width="1.6" stroke-linejoin="round"><path d="M2 26h44" /><path d="M10 26V11M7 11h6v-4H7z" /><path d="M16 26V15h26v11M16 19h26M23 15v11M30 15v11M37 15v11" /></g></svg>
                {:else if sp.i === 0}
                  <svg class="art cloud" viewBox="0 0 72 24" aria-hidden="true"><g fill="#e8eef3" opacity=".8">
                    <!-- Three clouds, as printed: a small one either side of a big one, the right one higher. -->
                    <path d="M3 21h12a3 3 0 0 0 0-6 4.5 4.5 0 0 0-8.5-1A3.5 3.5 0 0 0 3 21z" />
                    <path d="M22 21h26a5.5 5.5 0 0 0 0-11 9 9 0 0 0-17-3 6.5 6.5 0 0 0-9 14z" />
                    <path d="M57 13h10a2.5 2.5 0 0 0 0-5 4 4 0 0 0-7.5-1A3 3 0 0 0 57 13z" /></g></svg>
                {/if}
                {#if sp.icons}
                  <span class="dice" aria-hidden="true">
                    {#each Array.from({ length: sp.icons }, (_, k) => k) as k (k)}
                      <svg viewBox="0 0 24 24" width="18" height="18"><path d={CUBE} fill="#15181c" stroke="#15181c" stroke-width="1.5" stroke-linejoin="round" /><path d={CUBE_EDGES} fill="none" stroke="#fff" stroke-width="1.3" /></svg>
                    {/each}
                  </span>
                {/if}
              </div>
            </div>
          {/each}
        </div>
      </section>

      <!-- Altitude card: 6000 at the bottom, landing at the top. -->
      <section class="scroll" aria-label={tx('Altitude Track', '高度軌')} bind:this={altEl} use:drag>
        <div class="room" aria-hidden="true"></div>
        <div class="card">
          <div class="head bars"><span style="background: {SIDE_BARS[side][0]}"></span><span style="background: {SIDE_BARS[side][1]}"></span></div>
          {#each [...alts].reverse() as a (a.ft)}
            <div class="space">
              <div class="tile alt {a.first}">
                <span class="arrow" aria-hidden="true">{a.first === 'pilot' ? '◀' : '▶'}</span>
                <!-- As printed: faint stripes above and below, and a line through the space either side of the number. -->
                <span class="row" class:landing={a.landing}>
                  <span class="side"><i class="rule" aria-hidden="true"></i></span>
                  {#if a.landing}
                    <svg class="art" viewBox="0 0 48 24" aria-hidden="true"><g fill="none" stroke="#e8eef3" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round"><path d="M4 20h40" /><path d="M8 14l26-1 6-3-2-2-8 2-6-6h-3l3 6-9 1-3-3H9l1 4z" /></g></svg>
                  {:else}
                    <span class="num"><i class="stripes" aria-hidden="true"></i><b class="mono">{a.ft}</b><i class="stripes bot" aria-hidden="true"></i></span>
                  {/if}
                  <span class="side">
                  {#if a.reroll}
                    <button class="rr" class:taken={a.reroll === 'taken'} onclick={() => act(toggleReroll(s, a.ft), click)}
                      aria-label={a.reroll === 'token' ? tx(`Take the Reroll token at ${a.ft}`, `拿取 ${a.ft} 的重擲標記`) : tx(`Put the Reroll token back at ${a.ft}`, `把重擲標記放回 ${a.ft}`)}>
                      <RerollIcon size={40} />
                    </button>
                  {/if}
                  <i class="rule" aria-hidden="true"></i>
                  </span>
                </span>
              </div>
            </div>
          {/each}
        </div>
      </section>
    </main>
  {/if}
</div>

<style>
  .tracks {
    --sh: clamp(72px, 11dvh, 108px);
    --hh: 52px;
    position: fixed; inset: 0; display: flex; flex-direction: column; gap: 6px;
    padding: calc(6px + env(safe-area-inset-top)) 8px calc(8px + env(safe-area-inset-bottom));
    background: #2a323b; color: #e8eef3; font-family: var(--cockpit); overflow: hidden;
  }
  .bar { display: flex; align-items: center; gap: 6px; min-height: 40px; }
  .ttl { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.85rem; color: #cfd8e0; }
  .ttl b { color: #fff; margin-right: 4px; }
  .ib { display: grid; place-items: center; width: 40px; height: 40px; border: 0; border-radius: 10px; background: #3a4450; color: #cfd8e0; cursor: pointer; }

  .cards { flex: 1; min-height: 0; display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  /* Each card is the whole printed card (header included) and moves as one; nothing grey shows outside it. */
  .card { margin-top: auto; flex: none; border-radius: 14px; background: #c9ced3; overflow: hidden; box-shadow: inset 0 0 0 1px #0003; }
  .head { height: var(--hh); scroll-snap-align: start; display: flex; align-items: center; gap: 6px; box-sizing: border-box; padding: 6px 8px 6px 10px; background: var(--hc); color: #fff; font-family: var(--font); }
  .nm { flex: 1; min-width: 0; display: flex; flex-direction: column; line-height: 1.1; }
  .nm b { font-size: 1.2rem; font-weight: 900; }
  .nm span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.75rem; font-weight: 700; }
  .ics { flex: none; display: flex; align-items: center; gap: 3px; }
  .ics img { display: block; border-radius: 6px; box-shadow: 0 0 0 1.5px #fff; }
  /* The star sits on a white disc, as on the printed card. */
  .star { display: grid; place-items: center; width: 30px; height: 30px; border-radius: 50%; background: #fff; }
  .head.bars { flex-direction: column; align-items: center; justify-content: center; gap: 4px; padding: 8px 18%; background: #c9ced3; }
  .head.bars span { flex: none; width: 100%; height: 8px; border-radius: 4px; }
  .scroll { display: flex; flex-direction: column; min-height: 0; overflow-y: auto; overscroll-behavior: contain; scrollbar-width: none; }
  .scroll::-webkit-scrollbar { display: none; }
  /* Empty room above the card (page background, not card grey): the card can always slide down,
     like the real one, until its top space reaches the bottom. */
  .room { flex: none; height: calc(100cqh - var(--sh) - var(--hh)); }
  .scroll { container-type: size; touch-action: pan-y; cursor: grab; user-select: none; -webkit-user-select: none; scroll-snap-type: y mandatory; }
  .scroll:global(.dragging) { cursor: grabbing; scroll-snap-type: none; }
  .space { scroll-snap-align: end; scroll-snap-stop: always; }
  .space { position: relative; height: var(--sh); padding: 6px 7px; box-sizing: border-box; }
  /* A thin white line splits the card's grey frame between spaces, as printed. */
  .space + .space { border-top: 1.5px solid #ffffffcc; }
  .tile { position: relative; height: 100%; border-radius: 10px; background: radial-gradient(ellipse at 50% 70%, #1f5f8c, #0d2238 75%); display: flex; align-items: center; justify-content: center; box-shadow: inset 0 0 0 1px #0006; }
  .tab { position: absolute; z-index: 1; top: 0; left: 50%; width: 80px; height: 25px; transform: translateX(-50%); background: #fff; border-radius: 0 0 6px 6px; }
  /* Tokens fill a column, then wrap into the next one: as many as the players add. */
  .planes { position: absolute; left: 6px; top: 4px; bottom: 4px; display: flex; flex-direction: column; flex-wrap: wrap; align-content: flex-start; justify-content: center; gap: 3px; }
  .tok { display: grid; place-items: center; width: 26px; height: 26px; padding: 0; border: 0; border-radius: 50%; background: #15181c; box-shadow: 0 0 0 1.5px #ffffff55; cursor: pointer; }
  .tok.add { background: none; box-shadow: inset 0 0 0 2px #ffffff88; border: 0; }
  .tok.add:active { background: #ffffff22; }
  .art { width: 52%; max-height: 70%; }
  .art.cloud { width: 62%; }
  .dice { position: absolute; bottom: 0; left: 50%; transform: translateX(-50%); display: flex; gap: 2px; padding: 3px 6px 2px; border-radius: 6px 6px 0 0; background: #fff; }
  /* Altitude spaces: a thick glowing frame in the first player's colour, like the printed card. */
  .tile.alt { --fc: #39a8f0; --gap: 7px; cursor: default; }
  /* The frame is two brackets: its left and right sides break in the middle, where the line passes through. */
  .tile.alt::before, .tile.alt::after { content: ''; position: absolute; left: 0; right: 0; height: calc(50% - var(--gap)); box-sizing: border-box; border: 4px solid var(--fc); pointer-events: none; filter: drop-shadow(0 0 3px var(--fc)); }
  .tile.alt::before { top: 0; border-bottom: 0; border-radius: 10px 10px 0 0; }
  .tile.alt::after { bottom: 0; border-top: 0; border-radius: 0 0 10px 10px; }
  .tile.alt.copilot { --fc: #f0a030; }
  /* Middle row: line · number (stripes above and below) · [Reroll icon] · line. The lines start at the edge of
     the dark box, through the gap in the frame, and stop short of the number. */
  /* Three columns, the outer two equal: the number stays centred; a Reroll icon sits just after it. */
  .row { position: absolute; inset: 0; display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; gap: 8px; }
  .side { display: flex; align-items: center; gap: 6px; min-width: 0; }
  /* Landing space: only short ticks at the sides. */
  .row.landing .rule { flex: 0 0 8px; }
  .row.landing .side:last-child { justify-content: flex-end; }
  .num { display: flex; flex-direction: column; align-items: center; gap: 2px; }
  .tile.alt b { font-size: clamp(1.1rem, 4.6vw, 1.7rem); line-height: 1; color: #e8eef3; letter-spacing: 0.04em; }
  .tile.alt .art { flex: none; width: clamp(56px, 18vw, 110px); }
  .rule { flex: 1; height: 2px; background: #d6e2ea; }
  .stripes { width: 3.2em; height: 9px; opacity: 0.45;
    background: linear-gradient(#d6e2ea, #d6e2ea) 50% 0 / 70% 1px no-repeat, linear-gradient(#d6e2ea, #d6e2ea) 50% 4px / 100% 1px no-repeat, linear-gradient(#d6e2ea, #d6e2ea) 50% 8px / 55% 1px no-repeat; }
  .stripes.bot { transform: scaleY(-1); }
  .arrow { position: absolute; top: 4px; font-size: 0.85rem; }
  .arrow { z-index: 1; top: 9px; font-size: 1rem; line-height: 1; }
  .pilot .arrow { left: 11px; color: #39a8f0; }
  .copilot .arrow { right: 11px; color: #f0a030; }
  .rr { flex: none; display: grid; padding: 2px; border: 0; border-radius: 50%; background: none; cursor: pointer; }
  .rr.taken { opacity: 0.25; }
  .none { flex: 1; display: grid; place-content: center; gap: 12px; text-align: center; }
  .start { padding: 14px 20px; border-radius: 12px; background: #49d17d; color: #062b14; font-weight: 700; text-decoration: none; }
</style>
