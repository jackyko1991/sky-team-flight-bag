<script lang="ts">
  import { t } from '../i18n/i18n.svelte';

  /**
   * Side view of the approach, like an airliner's vertical situation display:
   * distance to the runway left → right, altitude bottom → top, dashed ideal descent path.
   * The plane's space and the next 4 are drawn full width; spaces beyond are squeezed
   * into one "···+k" column so any airport fits a short, wide strip.
   */
  let { approach, traffic, altitude, startAltitude, runwayLabel, crashed = false, onclear }: {
    approach: number;
    traffic: number[];
    altitude: number;
    startAltitude: number;
    runwayLabel: string;
    crashed?: boolean;
    onclear: (space: number) => void;
  } = $props();

  const WINDOW = 5;
  let w = $state(600);
  let h = $state(180);

  const last = $derived(traffic.length - 1);

  type Col =
    | { kind: 'space'; index: number; units: number }
    | { kind: 'gap'; from: number; to: number; units: number }
    | { kind: 'runway'; index: number; units: number };

  const cols = $derived.by<Col[]>(() => {
    const out: Col[] = [];
    const windowEnd = Math.min(last - 1, approach + WINDOW - 1);
    for (let i = approach; i <= windowEnd; i++) out.push({ kind: 'space', index: i, units: 1 });
    if (windowEnd + 1 <= last - 1) out.push({ kind: 'gap', from: windowEnd + 1, to: last - 1, units: 0.75 });
    out.push({ kind: 'runway', index: last, units: 1.3 });
    return out;
  });

  const pad = $derived({ l: w < 420 ? 38 : 48, r: 10, t: 22, b: 24 });
  const totalUnits = $derived(cols.reduce((s, c) => s + c.units, 0));
  const unitPx = $derived((w - pad.l - pad.r) / totalUnits);

  const placed = $derived.by(() => {
    let x = pad.l;
    return cols.map((c) => {
      const x0 = x;
      x += c.units * unitPx;
      return { col: c, x0, x1: x, cx: (x0 + x) / 2 };
    });
  });

  function y(alt: number): number {
    return pad.t + (1 - alt / Math.max(1, startAltitude)) * (h - pad.t - pad.b);
  }
  /** Ideal altitude at a space: a straight descent from the start to 0 at the runway. */
  function ideal(index: number): number {
    return last <= 0 ? 0 : (startAltitude * (last - index)) / last;
  }

  const pathD = $derived(
    placed
      .map((p, i) => {
        const idx = p.col.kind === 'gap' ? (p.col.from + p.col.to) / 2 : p.col.index;
        const x = p.col.kind === 'space' && i === 0 ? p.x0 : p.cx;
        return `${i === 0 ? 'M' : 'L'} ${x.toFixed(1)} ${y(ideal(idx)).toFixed(1)}`;
      })
      .join(' '),
  );

  /** Spaces ahead (+) or behind (−) the ideal schedule at this altitude. */
  const deviation = $derived(approach - last * (1 - altitude / Math.max(1, startAltitude)));
  const status = $derived(deviation >= 1.5 ? 'high' : deviation <= -1.5 ? 'low' : 'onPath');

  const planeX = $derived((placed[0]?.x0 ?? pad.l) + 4);
  const planeY = $derived(y(altitude));
  const ground = $derived(y(0));

  function diamonds(n: number, cx: number): { x: number; y: number }[] {
    const size = dsize * 1.6;
    return Array.from({ length: n }, (_, k) => ({ x: cx + ((k % 2) - (n > 1 ? 0.5 : 0)) * size * 1.4, y: ground - dsize - 4 - Math.floor(k / 2) * size * 1.4 }));
  }
  const dsize = $derived(Math.max(6, Math.min(16, unitPx * 0.12, h * 0.045)));
</script>

<div class="profile" bind:clientWidth={w} bind:clientHeight={h}>
  <svg width={w} height={h} role="img" aria-label="{t('profile.spacesLeft', { n: last - approach })}">
    <!-- altitude scale -->
    {#each [startAltitude, startAltitude / 2, 0] as a}
      <text x={pad.l - 6} y={y(a)} class="alt">{Math.round(a)}</text>
      <line x1={pad.l} x2={w - pad.r} y1={y(a)} y2={y(a)} class="grid" />
    {/each}

    <!-- columns: tap a space to clear one plane -->
    {#each placed as p (p.col.kind + ('index' in p.col ? p.col.index : 'g'))}
      {#if p.col.kind === 'space'}
        {@const idx = p.col.index}
        {@const n = traffic[idx] ?? 0}
        <g class="col" class:here={idx === approach} class:has={n > 0}
          role="button" tabindex={n > 0 ? 0 : -1}
          aria-label="{last - idx}: {n} ◇"
          onclick={() => n > 0 && onclear(idx)}
          onkeydown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && n > 0) onclear(idx); }}>
          <rect x={p.x0 + 1} y={pad.t - 18} width={p.x1 - p.x0 - 2} height={h - pad.t - pad.b + 18} class="hit" />
          {#each diamonds(n, p.cx) as d}
            <path d="M {d.x} {d.y - dsize} L {d.x + dsize} {d.y} L {d.x} {d.y + dsize} L {d.x - dsize} {d.y} Z" class="traffic" />
          {/each}
          <text x={p.cx} y={h - 6} class="idx">{last - idx}</text>
        </g>
      {:else if p.col.kind === 'gap'}
        {@const g = p.col}
        {@const n = traffic.slice(g.from, g.to + 1).reduce((s, v) => s + v, 0)}
        <text x={p.cx} y={ground - 14} class="gap">···</text>
        {#if n > 0}<text x={p.cx} y={ground - 30} class="gapn">◇×{n}</text>{/if}
        <text x={p.cx} y={h - 6} class="idx">+{g.to - g.from + 1}</text>
      {:else}
        {@const n = traffic[p.col.index] ?? 0}
        <g class="col" class:has={n > 0} role="button" tabindex={n > 0 ? 0 : -1} aria-label="{t('heading.runway')} {runwayLabel}: {n} ◇"
          onclick={() => n > 0 && onclear(last)}
          onkeydown={(e) => { if ((e.key === 'Enter' || e.key === ' ') && n > 0) onclear(last); }}>
          <rect x={p.x0 + 1} y={pad.t - 18} width={p.x1 - p.x0 - 2} height={h - pad.t - pad.b + 18} class="hit" />
          <line x1={p.x0 + 6} x2={p.x1 - 4} y1={ground} y2={ground} class="runway" />
          {#each diamonds(n, p.cx) as d}
            <path d="M {d.x} {d.y - dsize} L {d.x + dsize} {d.y} L {d.x} {d.y + dsize} L {d.x - dsize} {d.y} Z" class="traffic" />
          {/each}
          <text x={p.cx} y={h - 6} class="rwylbl">{runwayLabel}</text>
        </g>
      {/if}
    {/each}

    <line x1={pad.l} x2={w - pad.r} y1={ground} y2={ground} class="ground" />
    <path d={pathD} class="path" />

    <!-- own aircraft (side view) with a drop line -->
    <line x1={planeX} x2={planeX} y1={planeY} y2={ground} class="drop" />
    <g style:transform="translate({planeX}px, {planeY}px)" class="own" class:crashed>
      <path d="M -4 -3 L 14 -3 L 22 0 L 14 3 L -4 3 L -8 -7 L -4 -7 Z" />
    </g>
    <text x={w - pad.r} y={14} class="status {status}">{t(`profile.${status}`)}</text>
    <text x={pad.l} y={14} class="togo">{t('profile.spacesLeft', { n: last - approach })}</text>
  </svg>
</div>

<style>
  .profile { width: 100%; height: 100%; min-height: 110px; position: relative; }
  svg { position: absolute; inset: 0; font-family: var(--mono); }
  .alt { fill: var(--muted); font-size: 10px; text-anchor: end; dominant-baseline: central; }
  .grid { stroke: #16202a; stroke-width: 1; }
  .ground { stroke: var(--muted); stroke-width: 1.5; }
  .path { fill: none; stroke: var(--magenta); stroke-width: 2; stroke-dasharray: 6 5; }
  .hit { fill: transparent; }
  .col.here .hit { fill: #4ade800f; }
  .col.has { cursor: pointer; }
  .col.has:hover .hit { fill: #38d6f514; }
  .col:focus-visible { outline: none; }
  .col:focus-visible .hit { stroke: var(--cyan); stroke-width: 2; }
  .traffic { fill: none; stroke: var(--cyan); stroke-width: 2; }
  .col.here .traffic { stroke: var(--amber); fill: #ffb62733; }
  .idx { fill: var(--muted); font-size: 11px; text-anchor: middle; }
  .gap { fill: var(--muted); font-size: 16px; text-anchor: middle; }
  .gapn { fill: var(--cyan); font-size: 11px; text-anchor: middle; }
  .runway { stroke: var(--magenta); stroke-width: 6; stroke-linecap: round; }
  .rwylbl { fill: var(--magenta); font-size: 11px; text-anchor: middle; font-weight: 700; }
  .drop { stroke: var(--green); stroke-width: 1; stroke-dasharray: 2 3; opacity: 0.6; }
  .own { transition: transform 500ms ease; }
  .own path { fill: var(--green); }
  .own.crashed path { fill: var(--red); }
  .status { font-size: 12px; font-weight: 700; text-anchor: end; }
  .status.onPath { fill: var(--green); }
  .status.high, .status.low { fill: var(--amber); }
  .togo { fill: var(--white); font-size: 12px; }
</style>
