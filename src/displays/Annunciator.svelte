<script lang="ts">
  import { t } from '../i18n/i18n.svelte';
  import type { Reminder } from '../engine/types';

  let { reminders }: { reminders: Reminder[] } = $props();
  const order = { warning: 0, caution: 1, info: 2 } as const;
  const sorted = $derived([...reminders].sort((a, b) => order[a.severity] - order[b.severity]));
</script>

<div class="ann" role="status" aria-live="polite">
  {#each sorted as r (r.key + JSON.stringify(r.params ?? {}))}
    <span class="msg {r.severity}">{t(r.key, r.params)}</span>
  {:else}
    <span class="msg none">—</span>
  {/each}
</div>

<style>
  .ann {
    display: flex; flex-wrap: wrap; gap: 4px 8px; max-height: 4.6em; overflow-y: auto;
    padding: 4px calc(8px + var(--safe-r)) 4px calc(8px + var(--safe-l));
    background: #04070a; border-bottom: 1px solid var(--line);
    font-size: 0.85rem; line-height: 1.3; min-height: 30px; align-items: center;
  }
  .msg { padding: 1px 8px; border-radius: 4px; border: 1px solid transparent; }
  @media (max-height: 420px) { .ann { font-size: 0.78rem; } }
  .info { color: var(--cyan); }
  .caution { color: var(--amber); border-color: #ffb62755; }
  .warning { color: var(--red); border-color: var(--red); font-weight: 700; }
  .none { color: var(--line); }
</style>
