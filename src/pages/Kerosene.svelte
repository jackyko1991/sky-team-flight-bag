<script lang="ts">
  import { apply, flight, hasModule, undo } from '../app/flight.svelte';
  import { go, href, route } from '../app/router.svelte';
  import { leakLoss, rounds } from '../engine/flight';
  import { iconOf } from '../data/modules';
  import { tx } from '../i18n/i18n.svelte';
  import PageHeader from '../components/PageHeader.svelte';
  import { R2 } from '../data/links';
  import RoomTag from '../components/RoomTag.svelte';

  const s = $derived(flight.s);
  const fuel = $derived(s.fuel);
  const low = $derived(fuel <= 6);
  const out = $derived(fuel === 0);
  const leak = $derived(hasModule('leak'));
  /** Last die placed on kerosene (null = none yet, 0 = no die this round). */
  let die = $state<number | null>(null);
  let delta = $state<number | null>(null);

  // Plate geometry (px), matching the physical gauge: 20 at the top, the ✕ below 0.
  const TOP = 112, STEP = 27, PAD = 12;
  const yOf = (v: number): number => TOP + PAD + (20 - v) * STEP;
  const tubeH = PAD * 2 + 20 * STEP + 8;
  const plateH = yOf(-1) + 40;
  const scale = Array.from({ length: 21 }, (_, i) => 20 - i);

  function spend(n: number, d: number | null): void {
    apply({ fuel: Math.max(0, s.fuel - n) });
    die = d;
    delta = -n;
  }
  function doUndo(): void { undo(); delta = null; die = null; }
  function refuel(): void { apply({ fuel: 20 }); delta = null; die = null; }
</script>

<div class="page">
  <PageHeader title={tx('KEROSENE', '燃油')} onback={() => go(route.prev ?? (flight.setup ? 'panel' : ''))} icon={iconOf(leak ? 'leak' : 'kerosene')}
    sub={[leak ? tx('Kerosene Leak', '燃油洩漏') : tx('Official module', '官方模組'), flight.setup ? tx(`round ${s.round}/${rounds(s)}`, `第 ${s.round}/${rounds(s)} 回合`) : ''].filter(Boolean).join(' · ')} />

  <main>
    <section class="plate" style="height: {plateH}px" role="meter" aria-valuemin="0" aria-valuemax="20" aria-valuenow={fuel} aria-label={tx(`Fuel ${fuel}`, `燃油 ${fuel}`)}>
      {#each [[8, 8], [130, 8], [8, plateH - 20], [130, plateH - 20]] as [x, y], i (i)}
        <span class="screw" style="left: {x}px; top: {y}px"></span>
      {/each}

      <div class="slot">
        {#if leak}
          <!-- Leak: the die space is covered (face-down Intern token in the rules). -->
          <span class="covered"><img src={iconOf('leak')} alt="" width="28" height="28" /><b>{tx('NO DIE', '不可放')}</b></span>
        {:else if die === null || die === 0}
          <span class="mono minus">−6</span>
          <!-- Just the fuel truck, drawn straight on the slot (no icon tile). -->
          <svg class="truck" width="40" height="30" viewBox="2 7 21 13" aria-hidden="true"><rect x="2.5" y="8" width="11" height="7" rx="3.5" fill="#fff" /><path fill="#fff" d="M14.5 10h3.5l3 3v3h-6.5z" /><rect x="2.5" y="15" width="18.5" height="1.6" fill="#fff" /><circle cx="6.5" cy="18" r="1.8" fill="#fff" /><circle cx="17" cy="18" r="1.8" fill="#fff" /></svg>
        {:else}
          <span class="die mono">{die}</span>
        {/if}
      </div>

      <div class="tube" style="height: {tubeH}px"></div>
      <div class="shade" style="height: {Math.max(0, yOf(fuel) - TOP)}px"></div>
      {#each scale as v (v)}
        <span class="num mono" style="top: {yOf(v) - 6}px">{v}</span>
        <span class="tick l" style="top: {yOf(v) - 1}px"></span>
        <span class="tick r" style="top: {yOf(v) - 1}px"></span>
      {/each}
      <span class="x" style="top: {yOf(-1) - 9}px">✕</span>

      <div class="slider" style="top: {yOf(fuel) - 17}px" aria-hidden="true">
        <svg width="26" height="18" viewBox="0 0 26 18"><path d="M2 9l7-6v12z" fill="#5a6f74" /><path d="M12 4h12M12 9h12M12 14h12" stroke="#5a6f74" stroke-width="2.2" stroke-linecap="round" /></svg>
      </div>
      <div class="delta" style="top: {yOf(fuel) - 50}px; opacity: {delta === null ? 0 : 1}">{delta ?? ''}</div>
    </section>

    <section class="ctl">
      <div class="left">
        {#if flight.code}<span class="roomtop"><RoomTag inline /></span>{/if}
        <span class="eyebrow">{tx('Fuel left', '剩餘燃油')}</span>
        <span class="big mono" class:low class:out>{fuel}</span>
        {#if leak}<span class="leakb">{tx('LEAK', '洩漏中')}</span>{/if}
        <span class="status" class:bad={low || out}>{out ? tx('OUT OF FUEL', '燃油耗盡') : low ? tx('LOW FUEL', '燃油偏低') : tx('FUEL OK', '燃油正常')}</span>
      </div>

      {#if leak}
        <span class="eyebrow">{tx('Leak this round', '本回合洩漏')}</span>
        <div class="leakcalc mono" aria-label={tx(`Engines ${s.engB} and ${s.engO}: lose ${leakLoss(s)}`, `引擎 ${s.engB} 與 ${s.engO}：扣 ${leakLoss(s)}`)}>
          <span class="eb">{s.engB}</span><i>−</i><span class="eo">{s.engO}</span><i>+ 1 =</i><b>{leakLoss(s)}</b>
        </div>
        <button class="nodie" onclick={() => spend(leakLoss(s), null)}>{tx(`Apply leak · −${leakLoss(s)}`, `扣除洩漏 · −${leakLoss(s)}`)}</button>
        <p class="small muted">{tx('Uses the Engine dice on the flight panel. You cannot take the Kerosene action.', '使用飛行面板上的引擎骰。不能執行燃油行動。')}</p>
      {:else}
      <span class="eyebrow">{tx('Die on kerosene', '燃油格的骰子')}</span>
      <div class="dice">
        {#each [1, 2, 3, 4, 5, 6] as v (v)}
          <button class="mono" onclick={() => spend(v, v)} aria-label={tx(`Die ${v}: spend ${v}`, `骰子 ${v}：扣 ${v}`)}>{v}</button>
        {/each}
      </div>
      <button class="nodie" onclick={() => spend(6, 0)}>{tx('No die this round · −6', '本回合沒放骰子 · −6')}</button>
      {/if}
      <div class="row">
        <button class="btn btn-ghost" onclick={doUndo}>{tx('Undo', '復原')}</button>
        <button class="btn btn-ghost" onclick={refuel}>{tx('Refuel 20', '加滿 20')}</button>
      </div>
      <p class="small muted note">
        {#if leak}
          {tx('Each round you lose the difference between your two Engine dice, plus 1. At the ✕ the flight is lost.', '每回合扣除兩顆引擎骰的差值再加 1。到 ✕ 即失敗。')}
          <a href={`${R2}#page=5`} target="_blank" rel="noopener">{tx('Flight log p.5', '飛行日誌 p.5')}</a>
        {:else}
          {tx('Fuel drops by the die you put on kerosene, or by 6 with no die. At the ✕ the flight is lost, even in the final round.', '燃油依放在燃油格的骰子點數減少；沒放骰子就減 6。到 ✕ 即失敗，最後一回合也一樣。')}
          <a href={`${R2}#page=3`} target="_blank" rel="noopener">{tx('Flight log p.3', '飛行日誌 p.3')}</a>
        {/if}
      </p>
    </section>
  </main>
</div>

<style>
  main { flex: 1; display: flex; gap: 12px; padding: 4px 16px 12px; align-items: flex-start; }
  .plate { position: relative; width: 150px; flex: none; border-radius: 10px; background: linear-gradient(160deg, #9db3b8, #7f979d 60%, #6f878d); box-shadow: inset 0 2px 0 #c3d3d6, inset 0 -3px 0 #5a6f74, 0 6px 16px #0003; }
  .screw { position: absolute; width: 12px; height: 12px; border-radius: 6px; background: radial-gradient(circle at 35% 35%, #e8eef0, #8a9ca0); box-shadow: 0 1px 1px #0005; }
  .slot { position: absolute; left: 40px; top: 22px; width: 70px; height: 70px; border-radius: 14px; overflow: hidden; background: linear-gradient(135deg, #2e5bd8 0 50%, #f08a24 50% 100%); box-shadow: inset 0 0 0 3px #ffffff55, 0 2px 4px #0004; display: flex; flex-direction: column; align-items: center; justify-content: center; color: #fff; }
  .slot img { margin-top: 4px; filter: drop-shadow(0 1px 1px #0005); }
  .minus { font: 700 22px/1 var(--mono); }
  .die { width: 50px; height: 50px; border-radius: 10px; background: #fff; color: var(--ink); display: flex; align-items: center; justify-content: center; font: 700 30px var(--mono); box-shadow: inset 0 -3px 0 #cfd8e0; }
  .tube { position: absolute; left: 70px; top: 112px; width: 38px; border-radius: 8px; background: linear-gradient(180deg, #4fa83a 0%, #9bc53d 14%, #e8d33a 38%, #f2a83a 62%, #ee6a2a 80%, #d8262c 100%); box-shadow: inset 0 0 0 2px #00000033, inset 6px 0 8px #ffffff40; }
  .shade { position: absolute; left: 70px; top: 112px; width: 38px; border-radius: 8px 8px 0 0; background: #3c4c52e6; transition: height 0.6s cubic-bezier(0.3, 1.25, 0.5, 1); }
  .num { position: absolute; left: 18px; width: 30px; text-align: right; font: 700 12px/12px var(--mono); color: #fff; text-shadow: 0 1px 1px #0005; }
  .tick { position: absolute; height: 2px; }
  .tick.l { left: 52px; width: 10px; background: #ffffffcc; }
  .tick.r { left: 82px; width: 14px; background: #00000059; }
  .x { position: absolute; left: 24px; width: 26px; height: 18px; border-radius: 4px; background: #15181c; color: #e5383b; font: 900 13px/18px var(--font); text-align: center; }
  .slider { position: absolute; left: 64px; width: 50px; height: 34px; border-radius: 7px; background: linear-gradient(180deg, #fbfcfc, #c9d0d2); box-shadow: 0 2px 4px #0006, inset 0 -2px 0 #9aa4a7; display: flex; align-items: center; justify-content: center; transition: top 0.6s cubic-bezier(0.3, 1.25, 0.5, 1); }
  .delta { position: absolute; left: 72px; padding: 3px 7px; border-radius: 7px; background: #fff; border: 2.5px solid #f08a24; color: #f08a24; font: 800 15px/1 var(--font); box-shadow: 0 2px 4px #0003; transition: top 0.6s cubic-bezier(0.3, 1.25, 0.5, 1), opacity 0.4s; }
  @media (prefers-reduced-motion: reduce) { .slider, .delta, .shade { transition: none; } }

  .ctl { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 10px; align-self: stretch; }
  .roomtop { align-self: stretch; display: flex; justify-content: center; margin-bottom: 8px; }
  .left { background: #fff; border-radius: 16px; box-shadow: inset 0 0 0 1.5px var(--line); padding: 12px; display: flex; flex-direction: column; align-items: center; gap: 2px; }
  .big { font: 700 56px/1 var(--mono); color: var(--ink); }
  .big.low { color: #ee6a2a; }
  .big.out { color: var(--red); }
  .status { font: 800 0.72rem var(--font); padding: 3px 8px; border-radius: 8px; background: #4fa83a; color: #fff; }
  .status.bad { background: #d8262c; }
  .dice { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 8px; }
  .dice button { aspect-ratio: 1; border-radius: 12px; border: 0; background: #fff; box-shadow: inset 0 0 0 2px var(--accent), inset 0 -4px 0 #d8d0bd; color: var(--ink); font: 700 26px var(--mono); cursor: pointer; }
  .dice button:active { transform: translateY(1px); }
  .nodie { min-height: 52px; border-radius: 14px; border: 0; background: linear-gradient(135deg, #2e5bd8 0 50%, #f08a24 50% 100%); color: #fff; font: 800 0.9rem var(--font); text-shadow: 0 1px 2px #0006; cursor: pointer; }
  .row { display: flex; gap: 8px; }
  .row .btn { flex: 1; min-height: 44px; white-space: nowrap; padding: 0 8px; }
  .note { margin-top: auto; }
  .covered { width: 100%; height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 3px; background: repeating-linear-gradient(135deg, #2b333c 0 8px, #222a33 8px 16px); }
  .covered b { font: 800 10px var(--font); letter-spacing: 0.1em; color: #f6c343; }
  .leakb { font: 800 0.72rem var(--font); padding: 3px 8px; border-radius: 8px; background: #f6c343; color: #3b2a00; letter-spacing: 0.08em; margin-bottom: 3px; }
  .leakcalc { display: flex; align-items: center; justify-content: center; gap: 6px; white-space: nowrap; padding: 10px; border-radius: 14px; background: #fff; box-shadow: inset 0 0 0 1.5px var(--line); font: 700 22px var(--mono); }
  .leakcalc span { width: 36px; height: 36px; border-radius: 9px; display: grid; place-items: center; color: #fff; }
  .leakcalc .eb { background: #2e5bd8; }
  .leakcalc .eo { background: #f08a24; }
  .leakcalc i { font-style: normal; color: var(--muted); font-size: 16px; }
  .leakcalc b { color: #ee6a2a; font-size: 28px; }
</style>
