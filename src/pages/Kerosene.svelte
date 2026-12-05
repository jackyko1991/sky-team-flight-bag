<script lang="ts">
  import { apply, flight, hasModule, undo } from '../app/flight.svelte';
  import { href } from '../app/router.svelte';
  import { leakLoss, spendKerosene } from '../engine/flight';
  import { tx } from '../i18n/i18n.svelte';
  import PageHeader from '../components/PageHeader.svelte';

  const s = $derived(flight.s);
  const fuel = $derived(s?.fuel ?? 20);
  const low = $derived(fuel <= 6);
  const out = $derived(fuel === 0);
  const leak = $derived(hasModule('leak'));
  let last = $state<number | null>(null);

  function spend(n: number, die: number | null): void {
    if (!s) return;
    apply(die === null && n !== 6 ? { fuel: Math.max(0, s.fuel - n) } : spendKerosene(s, die));
    last = -n;
  }
</script>

<div class="page">
  <PageHeader title={tx('KEROSENE', '燃油')} back="panel" />
  <main class="page-body">
    {#if !s}
      <p>{tx('No flight.', '沒有航班。')} <a href={href('new')}>{tx('Start one', '開始')}</a></p>
    {:else}
      <div class="plate">
        <div class="tube" role="meter" aria-valuemin="0" aria-valuemax="20" aria-valuenow={fuel} aria-label={tx('Fuel', '燃油')}>
          {#each Array.from({ length: 21 }, (_, i) => 20 - i) as v (v)}
            <div class="cell" class:full={v <= fuel && v > 0} class:cur={v === fuel} class:zero={v === 0}>
              <span class="mono">{v === 0 ? '✕' : v}</span>
            </div>
          {/each}
        </div>
        <div class="side">
          <span class="big mono" class:low class:out>{fuel}</span>
          <span class="status" class:bad={low || out}>{out ? tx('OUT OF FUEL', '燃油耗盡') : low ? tx('LOW FUEL', '燃油偏低') : tx('FUEL OK', '燃油正常')}</span>
          {#if last !== null}<span class="delta mono">{last}</span>{/if}
        </div>
      </div>

      <span class="eyebrow">{tx('Die placed on kerosene', '放在燃油格的骰子')}</span>
      <div class="dice">
        {#each [1, 2, 3, 4, 5, 6] as v (v)}
          <button class="die mono" onclick={() => spend(v, v)} aria-label={tx(`Spend ${v}`, `扣 ${v}`)}>{v}</button>
        {/each}
      </div>
      <button class="btn btn-ghost" onclick={() => spend(6, null)}>{tx('No die: −6', '沒放骰子：−6')}</button>
      {#if leak}
        <button class="btn btn-ghost" onclick={() => spend(leakLoss(s), null)}>
          {tx(`Leak: −${leakLoss(s)} (|${s.engB}−${s.engO}| + 1)`, `洩漏：−${leakLoss(s)}（|${s.engB}−${s.engO}| + 1）`)}
        </button>
      {/if}
      <div class="row">
        <button class="btn btn-ghost" onclick={() => { undo(); last = null; }}>{tx('Undo', '復原')}</button>
        <button class="btn btn-ghost" onclick={() => { apply({ fuel: 20 }); last = null; }}>{tx('Refuel to 20', '加滿至 20')}</button>
      </div>
      <p class="small muted">{tx('Engine dice on this panel come from the flight panel. At 0 the flight is lost.', '引擎骰數值來自飛行儀表。燃油歸零即失敗。')}</p>
    {/if}
  </main>
</div>

<style>
  .plate { display: flex; gap: 16px; padding: 14px; border-radius: 18px; background: #dfe3e6; box-shadow: inset 0 0 0 2px #c3c9ce; }
  .tube { display: flex; flex-direction: column; gap: 2px; padding: 6px; border-radius: 12px; background: #26313c; }
  .cell { width: 54px; height: 22px; border-radius: 5px; background: #3a4652; display: flex; align-items: center; justify-content: center; color: #9fb0c0; font-size: 0.72rem; }
  .cell.full { background: #e2a514; color: #3b2a00; }
  .cell.cur { box-shadow: 0 0 0 2px #fff; font-weight: 700; }
  .cell.zero { background: #5a1d1f; color: #ff8a8a; }
  .side { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; }
  .big { font: 700 4.5rem/1 var(--mono); color: var(--ink); }
  .big.low { color: #ee6a2a; }
  .big.out { color: var(--red); }
  .status { padding: 4px 10px; border-radius: 8px; background: #4fa83a; color: #fff; font: 800 0.72rem var(--font); letter-spacing: 0.08em; }
  .status.bad { background: var(--red); }
  .delta { font: 700 1.2rem var(--mono); color: var(--red); }
  .dice { display: grid; grid-template-columns: repeat(6, 1fr); gap: 6px; }
  .die { aspect-ratio: 1; border: 0; border-radius: 12px; background: #fff; box-shadow: inset 0 0 0 2px var(--line), 0 2px 0 var(--line); font: 700 1.5rem var(--mono); color: var(--ink); cursor: pointer; }
  .row { display: flex; gap: 8px; }
  .row .btn { flex: 1; }
</style>
