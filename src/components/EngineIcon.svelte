<script lang="ts">
  /**
   * Engine (our own drawing): a turbine fan seen from the front on a blue (Pilot) or orange (Co-Pilot) tile.
   * `crossed`: the engine is not used (e.g. TER: both Engine spaces covered).
   */
  let { side = 'blue', size = 22, crossed = false }: { side?: 'blue' | 'orange'; size?: number; crossed?: boolean } = $props();
  const FILL = { blue: '#2f5bb7', orange: '#f08a24' };
  /** Eight curved blades from the hub to the ring. */
  const blades = Array.from({ length: 8 }, (_, i) => {
    const a = (i * Math.PI) / 4, b = a + 0.75, m = a + 0.25;
    const p = (r: number, t: number): string => `${(12 + r * Math.cos(t)).toFixed(2)} ${(12 + r * Math.sin(t)).toFixed(2)}`;
    return `M${p(2.6, a)} Q${p(5.6, m)} ${p(7.2, b)}`;
  });
</script>

<svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style="flex: none">
  <rect x="0.5" y="0.5" width="23" height="23" rx="5.5" fill={FILL[side]} />
  <circle cx="12" cy="12" r="8.2" fill="none" stroke="#fff" stroke-width="1.6" />
  {#each blades as d (d)}<path {d} fill="none" stroke="#fff" stroke-width="1.3" stroke-linecap="round" />{/each}
  <circle cx="12" cy="12" r="2.2" fill="#fff" />
  {#if crossed}<path d="M3.5 20.5L20.5 3.5" stroke="#1d232a" stroke-width="5" stroke-linecap="round" /><path d="M3.5 20.5L20.5 3.5" stroke="#e5383b" stroke-width="2.6" stroke-linecap="round" />{/if}
</svg>
