<script lang="ts">
  import { t } from '../i18n/i18n.svelte';
  import { bearingDegrees, runwayNumber, turn, windKind, COMPASS_POINTS, type HeadingState } from '../modules/heading/rules';

  /**
   * Heading-up compass rose, like an airliner's heading display: the card turns so the nose
   * always points up, so the runway marker's side tells you which way to turn.
   */
  let { state: hs, axis = 0, showPrediction = true }: { state: HeadingState; axis?: number; showPrediction?: boolean } = $props();

  const C = 100;
  const R = 78;
  const cardRot = $derived(-bearingDegrees(hs.heading));
  const kind = $derived(windKind(hs.heading, hs.windFrom));
  const kindColor = $derived(kind === 'cross' ? 'var(--amber)' : kind === 'tail' ? 'var(--green)' : 'var(--cyan)');
  const next = $derived(turn(hs.heading, axis));

  function polar(deg: number, r: number): [number, number] {
    const a = ((deg - 90) * Math.PI) / 180;
    return [C + r * Math.cos(a), C + r * Math.sin(a)];
  }

  /** Arc on the fixed frame from the nose (0°) to the predicted heading. */
  const arc = $derived.by(() => {
    if (axis === 0) return '';
    const sweep = axis * 22.5;
    const [x1, y1] = polar(0, R - 14);
    const [x2, y2] = polar(sweep, R - 14);
    return `M ${x1} ${y1} A ${R - 14} ${R - 14} 0 0 ${sweep > 0 ? 1 : 0} ${x2} ${y2}`;
  });
</script>

<svg viewBox="0 0 200 200" class="compass" role="img"
  aria-label="{t('fma.hdg')} {COMPASS_POINTS[hs.heading]}, {t('heading.runway')} {runwayNumber(hs.runway)}, {t('fma.wind')} {COMPASS_POINTS[hs.windFrom]}">
  <!-- Rotating card -->
  <g style:transform="rotate({cardRot}deg)" style:transform-origin="100px 100px" class="card">
    <circle cx={C} cy={C} r={R} class="ring" />
    {#each Array.from({ length: 16 }, (_, i) => i) as i}
      {@const deg = i * 22.5}
      {@const major = i % 4 === 0}
      {@const [x1, y1] = polar(deg, R)}
      {@const [x2, y2] = polar(deg, R - (major ? 10 : 6))}
      <line {x1} {y1} {x2} {y2} class:major class="tick" />
      {#if major}
        {@const [lx, ly] = polar(deg, R - 20)}
        <text x={lx} y={ly} class="lbl" class:north={i === 0}
          style:transform="rotate({-cardRot}deg)" style:transform-origin="{lx}px {ly}px">{COMPASS_POINTS[i]}</text>
      {/if}
    {/each}

    <!-- Runway: magenta course line through the centre, runway bar at the far end -->
    {#each [bearingDegrees(hs.runway)] as rdeg}
      {@const [ax, ay] = polar(rdeg, R - 4)}
      {@const [bx, by] = polar(rdeg + 180, R - 4)}
      {@const [tx, ty] = polar(rdeg, R + 13)}
      <line x1={bx} y1={by} x2={ax} y2={ay} class="course" />
      <g style:transform="rotate({rdeg}deg)" style:transform-origin="100px 100px">
        <rect x={C - 5} y={C - R - 8} width="10" height="16" class="rwy" />
      </g>
      <text x={tx} y={ty} class="rwylbl" style:transform="rotate({-cardRot}deg)" style:transform-origin="{tx}px {ty}px">{runwayNumber(hs.runway)}</text>
    {/each}

    <!-- Wind: arrow from where it blows, pointing in -->
    <g style:transform="rotate({bearingDegrees(hs.windFrom)}deg)" style:transform-origin="100px 100px">
      <line x1={C} y1={C - R - 12} x2={C} y2={C - R + 22} class="wind" style:stroke={kindColor} />
      <path d="M {C - 6} {C - R + 14} L {C} {C - R + 24} L {C + 6} {C - R + 14}" class="wind" style:stroke={kindColor} />
      {#if hs.windStrength === 2}
        <path d="M {C - 6} {C - R - 6} L {C} {C - R + 2} L {C + 6} {C - R - 6}" class="wind" style:stroke={kindColor} />
      {/if}
    </g>
  </g>

  <!-- Fixed frame: lubber line, predicted turn, aircraft symbol -->
  <path d="M {C - 7} 6 L {C + 7} 6 L {C} 18 Z" class="lubber" />
  {#if showPrediction && arc}
    <path d={arc} class="predict" />
  {/if}
  <g class="plane">
    <path d="M100 76 L104 92 L130 104 L130 110 L104 104 L103 120 L110 126 L110 130 L100 127 L90 130 L90 126 L97 120 L96 104 L70 110 L70 104 L96 92 Z" />
  </g>

  <!-- Corner readouts sit outside the ring so they never cover card labels. -->
  <text x="4" y="196" class="kind" style:fill={kindColor}>{t(`heading.${kind}`)}</text>
  {#if showPrediction && axis !== 0}
    <text x="196" y="196" class="next">→ {COMPASS_POINTS[next]}</text>
  {/if}
</svg>

<style>
  .compass { width: 100%; height: 100%; display: block; font-family: var(--mono); }
  .card { transition: transform 600ms ease; }
  .ring { fill: #0a1016; stroke: var(--line); stroke-width: 1.5; }
  .tick { stroke: var(--muted); stroke-width: 1; }
  .tick.major { stroke: var(--white); stroke-width: 2; }
  .lbl { fill: var(--white); font-size: 11px; text-anchor: middle; dominant-baseline: central; font-weight: 700; }
  .lbl.north { fill: var(--cyan); }
  .course { stroke: var(--magenta); stroke-width: 1.5; stroke-dasharray: 5 4; opacity: 0.8; }
  .rwy { fill: var(--magenta); }
  .rwylbl { fill: var(--magenta); font-size: 10px; text-anchor: middle; dominant-baseline: central; font-weight: 700; }
  .wind { fill: none; stroke-width: 3; stroke-linecap: round; stroke-linejoin: round; }
  .lubber { fill: var(--amber); }
  .predict { fill: none; stroke: var(--green); stroke-width: 3; stroke-dasharray: 3 3; }
  .plane path { fill: var(--white); stroke: #000; stroke-width: 1; }
  .kind { font-size: 13px; text-anchor: start; font-weight: 700; }
  .next { font-size: 13px; text-anchor: end; fill: var(--green); font-weight: 700; }
</style>
