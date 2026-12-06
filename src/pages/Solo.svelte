<script lang="ts">
  import { tx } from '../i18n/i18n.svelte';
  import PageHeader from '../components/PageHeader.svelte';

  type Variant = 'standard' | 'easier';
  let variant = $state<Variant>('standard');
  let left = $state(4);
  let shown = $state<number[]>([]);
  let kept = $state<number | null>(null);
  let placed = $state<number[]>([]);

  const roll = (): number => 1 + Math.floor(Math.random() * 6);
  function reset(v: Variant = variant): void { variant = v; left = 4; shown = []; kept = null; placed = []; }

  const done = $derived(left === 0 && shown.length === 0 && kept === null);
  const remaining = $derived(left + (kept !== null ? 1 : 0) + shown.length);
  /** Dice the player can choose from (Easier) or the die to place (Standard). */
  const opts = $derived(
    variant === 'standard' ? shown.map((v) => ({ v, tag: 'PLACE' }))
    : shown.length ? [...(kept !== null ? [{ v: kept, tag: 'KEPT' }] : []), ...shown.map((v) => ({ v, tag: 'NEW' }))]
    : kept !== null ? [{ v: kept, tag: 'KEPT' }] : [],
  );
  const choosing = $derived(variant === 'easier' && shown.length > 0);

  function pick(i: number): void {
    if (!choosing) return;
    const all = opts.map((o) => o.v);
    const v = all[i] as number;
    const rest = all.filter((_, j) => j !== i);
    shown = []; kept = rest[0] ?? null; placed = [...placed, v];
  }
  const step = $derived.by((): { prompt: string; label: string; act: (() => void) | null } => {
    if (done) return { prompt: tx('All four partner dice are placed. Finish your own, then resolve the round.', '夥伴的四顆骰都已放置。完成你的骰子後結算回合。'), label: tx('Round complete', '回合完成'), act: null };
    if (variant === 'standard') {
      const cur = shown[0];
      if (cur !== undefined) return { prompt: tx('Put this die on the best free orange space. Then place one of your own dice.', '把這顆骰放到最佳的空橘色格，再放一顆你自己的骰子。'), label: tx('Placed it', '已放置'), act: () => { shown = []; placed = [...placed, cur]; } };
      return { prompt: tx('Turns alternate with the partner. On the partner’s turn, roll one die.', '你與夥伴輪流。輪到夥伴時擲一顆骰。'), label: tx('Roll partner die', '擲夥伴骰'), act: () => { shown = [roll()]; left -= 1; } };
    }
    if (choosing) return { prompt: tx('Tap the die to place. The other is kept for the partner’s next turn.', '點選要放置的骰子，另一顆保留到夥伴下一回合。'), label: tx('Tap a die above', '點選上方骰子'), act: null };
    if (left === 0 && kept !== null) return { prompt: tx('Last turn: place the kept die.', '最後一輪：放置保留的骰子。'), label: tx('Place kept die', '放置保留骰'), act: () => { placed = [...placed, kept as number]; kept = null; } };
    const first = kept === null;
    return {
      prompt: first ? tx('Partner’s first turn: roll two dice, place one, keep one.', '夥伴第一輪：擲兩顆，放一顆、留一顆。') : tx('Roll one new die, then choose: the kept die or the new one.', '擲一顆新骰，再從保留骰與新骰中選一顆。'),
      label: first ? tx('Roll two dice', '擲兩顆骰') : tx('Roll one die', '擲一顆骰'),
      act: first ? () => { shown = [roll(), roll()]; left -= 2; } : () => { shown = [roll()]; left -= 1; },
    };
  });
</script>

<div class="page">
  <PageHeader title={tx('SOLO PARTNER', '單人夥伴')} />
  <div class="seg tabs" role="tablist">
    <button role="tab" aria-selected={variant === 'standard'} onclick={() => reset('standard')}><b>{tx('Standard', '標準')}</b><span>{tx('one die at a time', '一次一顆')}</span></button>
    <button role="tab" aria-selected={variant === 'easier'} onclick={() => reset('easier')}><b>{tx('Easier', '簡易')}</b><span>{tx('roll 2, keep 1', '擲 2 留 1')}</span></button>
  </div>
  <main class="page-body">
    <section class="box">
      <div class="top"><span class="eyebrow or">{tx('PARTNER · ORANGE DICE', '夥伴 · 橘色骰')}</span><span class="mono">{remaining} {tx('left', '剩餘')}</span></div>
      <div class="dice">
        {#each opts as o, i (i)}
          <button class="die mono" class:sel={variant === 'standard'} aria-label={tx(`Die ${o.v}`, `骰子 ${o.v}`)} onclick={() => pick(i)} style:cursor={choosing ? 'pointer' : 'default'}>
            {o.v}<span>{o.tag}</span>
          </button>
        {:else}
          <span class="idle">{tx('Partner waits for its turn.', '夥伴等待輪到它。')}</span>
        {/each}
      </div>
      <div class="prompt">{step.prompt}</div>
      <button class="go" aria-disabled={!step.act} onclick={() => step.act?.()}>{step.label}</button>
    </section>

    <span class="eyebrow">{tx('PLACED THIS ROUND', '本回合已放置')}</span>
    <div class="placed">
      {#each placed as p, i (i)}<span class="mono">{p}</span>{:else}<span class="small muted">{tx('Nothing yet.', '尚無。')}</span>{/each}
    </div>

    <section class="card note">
      <b>{variant === 'standard' ? tx('Standard solo (fan rules)', '標準單人（粉絲規則）') : tx('Easier variant (fan rules)', '簡易變體（粉絲規則）')}</b>
      <p>{variant === 'standard'
        ? tx('You roll your own four blue dice as normal. The player shown by the altitude arrow starts; turns alternate. The partner’s dice are rolled one at a time, only on its turn. A reroll token can reroll any dice already rolled, of either colour.', '你照常擲四顆藍骰。高度箭頭指示的玩家先開始，輪流進行。夥伴的骰子只在輪到它時一次擲一顆。重擲標記可重擲任何已擲出的骰子，不分顏色。')
        : tx('On its first turn the partner rolls two dice, places one and keeps one. Each later turn: roll one die and choose between it and the kept die. The last kept die is placed without rolling.', '夥伴第一輪擲兩顆，放一顆、留一顆。之後每輪擲一顆，從新骰和保留骰中擇一。最後的保留骰不擲直接放置。')}</p>
      <span class="small muted">{variant === 'standard' ? tx('Solo variant v1.0 by Sylvain Couture (Nov 2023). Not official rules.', 'Sylvain Couture 單人變體 v1.0（2023 年 11 月）。非官方規則。') : tx('House variant, source still to confirm. Not official rules.', '自訂變體，來源待確認。非官方規則。')} {#if variant === 'standard'}<a href="https://boardgamegeek.com/filepage/268672/solo-variant" target="_blank" rel="noopener">{tx('PDF on BGG ↗', 'BGG 上的 PDF ↗')}</a>{/if}</span>
    </section>
    <button class="btn btn-ghost" onclick={() => reset()}>{tx('New round', '新回合')}</button>
  </main>
</div>

<style>
  .tabs { margin: 0 16px 8px; }
  .tabs button { flex-direction: column; gap: 1px; min-height: 48px; }
  .tabs button span { font: 600 0.65rem var(--font); color: var(--muted); }
  .box { background: #26313c; border-radius: 20px; padding: 16px; color: #fff; display: flex; flex-direction: column; gap: 12px; }
  .top { display: flex; justify-content: space-between; align-items: center; font: 700 0.75rem var(--mono); color: #cfd8e0; }
  .or { color: #f6b26b; }
  .dice { display: flex; gap: 10px; justify-content: center; align-items: center; min-height: 84px; }
  .die { width: 76px; height: 76px; border-radius: 16px; border: 3px solid #ffffff55; background: #f08a24; color: #fff; font: 700 2.7rem/1 var(--mono); box-shadow: inset 0 -4px 0 #b9600f; display: flex; flex-direction: column; align-items: center; justify-content: center; }
  .die.sel { border-color: #f6c343; }
  .die span { font: 800 0.55rem var(--font); letter-spacing: 0.08em; }
  .idle { font: 600 0.8rem var(--font); color: #9fb0c0; }
  .prompt { background: #0e2550; border: 1.5px solid #39c8f0; border-radius: 12px; padding: 10px 12px; font: 600 0.82rem/1.4 var(--font); color: #e7f7fd; }
  .go { min-height: 56px; border: 0; border-radius: 14px; background: #f08a24; color: #fff; font: 800 1rem var(--font); cursor: pointer; }
  .go[aria-disabled='true'] { background: #3a4652; color: #9fb0c0; cursor: default; }
  .placed { display: flex; gap: 8px; min-height: 44px; align-items: center; }
  .placed .mono { width: 40px; height: 40px; border-radius: 10px; background: #fde3c8; color: #a2520c; font: 700 1.4rem/40px var(--mono); text-align: center; }
  .note { padding: 12px 14px; font: 500 0.8rem/1.45 var(--font); }
</style>
