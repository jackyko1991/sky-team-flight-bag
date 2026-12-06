<script lang="ts">
  /** Special Abilities count: a blue star with the number inside (our own drawing). */
  let { n, size = 22 }: { n?: number; size?: number } = $props();
</script>

<svg class="ab" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
  <path d="M12 1.6l3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 17.7l-6.4 3.5L7 14.1l-5.3-5 7.2-.9z" fill="#2f5bb7" stroke="#2f5bb7" stroke-width="1" stroke-linejoin="round" />
  {#if n !== undefined}<text x="12" y="14.6" text-anchor="middle" fill="#fff" font-family="var(--font)" font-weight="900" font-size="8.5">{n}</text>{/if}
</svg>

<style>
  .ab { display: block; flex: none; }
</style>
