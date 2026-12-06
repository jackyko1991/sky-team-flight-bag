<script lang="ts">
  /** Reroll token (our own drawing): a blue and an orange arrow around a die. Same as the panel's. `crossed`: no Reroll token. */
  let { size = 18, crossed = false }: { size?: number; crossed?: boolean } = $props();
</script>

<svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" style="flex: none">
  <circle cx="12" cy="12" r="12" fill="#1d232a" />
  <path d="M4.2 10.5A8 8 0 0 1 17.6 5.4 M20 3.5v3.6h-3.6" fill="none" stroke="#4f86f7" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
  <path d="M19.8 13.5A8 8 0 0 1 6.4 18.6 M4 20.5v-3.6h3.6" fill="none" stroke="#f08a24" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
  <rect x="8.6" y="8.6" width="6.8" height="6.8" rx="1.4" fill="#fff" /><circle cx="12" cy="12" r="1.25" fill="#1d232a" />
  {#if crossed}<path d="M3.5 20.5L20.5 3.5" stroke="#1d232a" stroke-width="5" stroke-linecap="round" /><path d="M3.5 20.5L20.5 3.5" stroke="#e5383b" stroke-width="2.6" stroke-linecap="round" />{/if}
</svg>
