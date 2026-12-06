<script lang="ts">
  import { apply, flight, hasModule } from '../app/flight.svelte';
  import { go, href, route } from '../app/router.svelte';
  import { rounds, speed, turnWind, setAxis, windIndex, windNow, windValue, WIND_SPACES } from '../engine/flight';
  import { iconOf } from '../data/modules';
  import { tx } from '../i18n/i18n.svelte';
  import PageHeader from '../components/PageHeader.svelte';
  import RoomTag from '../components/RoomTag.svelte';

  const s = $derived(flight.s);
  const idx = $derived(s ? windIndex(s.windTurn) : 0);
  const val = $derived(s ? windNow(s) : 0);
  /** Head-on wind: the ring lies upside down (turned half a circle), so the plane starts over −3. */
  const headOn = $derived(!!s?.windHeadOn);
  const ringRot = $derived(headOn ? 180 : 0);
  const hi = $derived(headOn ? (idx + WIND_SPACES / 2) % WIND_SPACES : idx);
  const sign = (v: number): string => (v > 0 ? `+${v}` : `${v}`);
  const STEP = 360 / WIND_SPACES;
  const C = 150, RO = 142, RI = 102, RL = 122;

  function pt(r: number, deg: number): [number, number] {
    const a = ((deg - 90) * Math.PI) / 180;
    return [C + r * Math.cos(a), C + r * Math.sin(a)];
  }
  function sector(i: number): string {
    const a0 = i * STEP - STEP / 2 + 0.8, a1 = i * STEP + STEP / 2 - 0.8;
    const [x0, y0] = pt(RO, a0), [x1, y1] = pt(RO, a1), [x2, y2] = pt(RI, a1), [x3, y3] = pt(RI, a0);
    return `M${x0} ${y0} A${RO} ${RO} 0 0 1 ${x1} ${y1} L${x2} ${y2} A${RI} ${RI} 0 0 0 ${x3} ${y3} Z`;
  }
  const spaces = Array.from({ length: WIND_SPACES }, (_, i) => ({ i, v: windValue(i), path: sector(i), at: pt(RL, i * STEP), rot: i * STEP }));
  const nudge = (d: number): void => { if (s) apply({ windTurn: s.windTurn + d }); };
</script>

<div class="page">
  <PageHeader title={tx('WIND', '風')} icon={iconOf('wind')}
    sub={flight.setup ? tx(`Official module · round ${flight.s.round}/${rounds(flight.s)}`, `官方模組 · 第 ${flight.s.round}/${rounds(flight.s)} 回合`) : tx('Official module', '官方模組')}
    onback={() => go(route.prev ?? (flight.setup ? 'panel' : ''))} />
  <RoomTag />
  <main class="page-body">
    {#if !s}
      <p>{tx('No flight.', '沒有航班。')} <a href={href('new')}>{tx('Start one', '開始')}</a></p>
    {:else}
      {#if headOn}<p class="note">{tx('Head-on wind: the Wind Ring is upside down, so the plane starts over −3 and every value is reversed.', '逆風：風環倒過來放，飛機從 −3 開始，每個風值都相反。')}</p>{/if}
      {#if !hasModule('wind')}<p class="note">{tx('Wind is not in this flight. You can still look at the ring.', '此航班未啟用風模組，仍可查看風環。')}</p>{/if}

      <svg viewBox="0 0 300 300" class="ring" role="img" aria-label={tx(`Wind ring, plane on ${sign(val)}`, `風環，飛機指向 ${sign(val)}`)}>
        <circle cx={C} cy={C} r={RO + 6} fill="#9aa8b3" />
        <g transform="rotate({ringRot} {C} {C})">
          {#each spaces as sp (sp.i)}
            <path d={sp.path} fill={sp.i === hi ? '#f6a623' : sp.i === 0 ? '#ffffff' : '#c9d2d9'} />
            <text x={sp.at[0]} y={sp.at[1]} transform="rotate({sp.rot} {sp.at[0]} {sp.at[1]})" text-anchor="middle" dominant-baseline="central"
              fill={sp.i === hi ? '#fff' : '#3b4a57'} font-family="B612 Mono" font-weight="700" font-size="15">{sign(sp.v)}</text>
          {/each}
        </g>
        <circle cx={C} cy={C} r={RI - 4} fill="#1f4f9c" />
        <g transform="rotate({idx * STEP} {C} {C})" style="transition: transform 0.4s">
          <path d="M150 64 L158 92 L158 130 L206 156 L206 168 L158 156 L158 196 L174 210 L174 218 L150 212 L126 218 L126 210 L142 196 L142 156 L94 168 L94 156 L142 130 L142 92 Z" fill="#eef2f6" stroke="#20324a" stroke-width="2" />
        </g>
      </svg>

      <div class="read">
        <span><b>{tx('WIND', '風速')}</b><i class="mono" class:pos={val > 0} class:neg={val < 0}>{sign(val)}</i></span>
        <span><b>{tx('ENGINES', '引擎')}</b><i class="mono">{s.engB}+{s.engO}{sign(val)} = {speed(s, true)}</i></span>
      </div>

      <section class="step">
        <span class="eyebrow">{tx('1 · After the Axis phase', '1 · Axis 階段後')}</span>
        <div class="axis">
          <button onclick={() => apply(setAxis(s, -1))} aria-label={tx('Axis toward pilot', 'Axis 偏向機長')}>◀</button>
          <span class="mono">AXIS {s.axis === 0 ? '0' : `${Math.abs(s.axis)} ${s.axis < 0 ? tx('PILOT', '機長') : tx('CO-PILOT', '副機長')}`}</span>
          <button onclick={() => apply(setAxis(s, 1))} aria-label={tx('Axis toward co-pilot', 'Axis 偏向副機長')}>▶</button>
        </div>
        <button class="btn btn-primary" aria-disabled={s.windDone} onclick={() => apply(turnWind(s))}>
          {s.windDone ? tx('Turned this round ✓', '本回合已轉向 ✓')
          : s.axis === 0 ? tx('Axis centred: no turn', 'Axis 置中：不轉向')
          : tx(`Turn ${Math.abs(s.axis)} ${s.axis < 0 ? 'left' : 'right'}`, `向${s.axis < 0 ? '左' : '右'}轉 ${Math.abs(s.axis)} 格`)}
        </button>
        <p class="small muted">{tx('Turn every round by how far the Axis is off centre, even if it did not move this round.', '每回合依 Axis 偏離中央的格數轉向，即使本回合 Axis 沒有移動。')}</p>
      </section>

      <section class="step">
        <span class="eyebrow">{tx('2 · Engine phase', '2 · 引擎階段')}</span>
        <p class="small">{tx('Add the wind number to your engine dice. It counts every round, including the last.', '把風速加到引擎骰總和。每回合都適用，包括最後一回合。')}</p>
      </section>

      <div class="fix">
        <span class="small muted">{tx('Match your ring', '對齊實體風環')}</span>
        <button class="btn btn-ghost" onclick={() => nudge(-1)}>⟲ 1</button>
        <button class="btn btn-ghost" onclick={() => nudge(1)}>1 ⟳</button>
      </div>
    {/if}
  </main>
</div>

<style>
  .note { padding: 8px 10px; border-radius: 10px; background: #fbefc9; color: #7a5600; font: 700 0.78rem var(--font); }
  .ring { width: min(100%, 360px); align-self: center; }
  .read { display: grid; grid-template-columns: 1fr 1.6fr; gap: 8px; }
  .read span { display: flex; flex-direction: column; align-items: center; padding: 8px; border-radius: 12px; background: #fff; box-shadow: inset 0 0 0 1.5px var(--line); }
  .read b { font: 700 0.62rem var(--font); letter-spacing: 0.12em; color: var(--muted); }
  .read i { font: 700 1.4rem var(--mono); font-style: normal; color: var(--ink); }
  .read i.pos { color: #e08a00; }
  .read i.neg { color: #1d8fb8; }
  .step { display: flex; flex-direction: column; gap: 8px; padding: 12px; border-radius: 14px; background: #fff; box-shadow: inset 0 0 0 1.5px var(--line); }
  .axis { display: flex; align-items: center; gap: 10px; }
  .axis span { flex: 1; text-align: center; font: 700 1rem var(--mono); }
  .axis button { width: 52px; height: 44px; border: 0; border-radius: 10px; background: #efe9da; color: var(--ink); font-size: 1.1rem; cursor: pointer; box-shadow: inset 0 -2px 0 #d8d0bd; }
  .fix { display: flex; align-items: center; gap: 8px; justify-content: flex-end; }
</style>
