<script lang="ts">
  import { go, href } from '../app/router.svelte';
  import { lockedModules, startFlight } from '../app/flight.svelte';
  import { MODULES, iconOf, moduleById } from '../data/modules';
  import { AIRPORTS, CARDS, CS_ROUTES, isReady, DIFF_COLOUR, DIFF_NAME, type Card } from '../data/scenarios';
  import type { Mode, Setup } from '../engine/room';
  import { lt, tx } from '../i18n/i18n.svelte';
  import PageHeader from '../components/PageHeader.svelte';

  const MODES: { key: Mode; name: string; sub: [string, string]; tag: [string, string]; icon: string; art: string }[] = [
    { key: 'base', name: 'Base game', sub: ['Flight log scenarios', '飛行日誌情境'], tag: ['OFFICIAL', '官方'], icon: 'kerosene', art: 'linear-gradient(160deg, #8cc0ee, #3f6fc0 55%, #1d3f7e)' },
    { key: 'turbulence', name: 'Turbulence', sub: ['Storms, alarms, new airports', '風暴、警報、新機場'], tag: ['EXPANSION', '擴充'], icon: 'altitudes', art: 'linear-gradient(160deg, #a7b4c4, #56657a 50%, #222a36)' },
    { key: 'cs', name: 'Clear Skies', sub: ['Takeoff to landing, planes, pilots', '起飛到降落、機型、機師'], tag: ['FAN', '粉絲'], icon: 'planes', art: 'linear-gradient(160deg, #a6e6f5, #2aa6cf 55%, #0d5878)' },
    { key: 'solo', name: 'Solo', sub: ['One pilot, partner dice', '一人駕駛，夥伴骰'], tag: ['FAN', '粉絲'], icon: 'pilots', art: 'linear-gradient(160deg, #ffd29a, #f08a24 55%, #8a3d06)' },
  ];
  const OPTIONAL: Record<Mode, string[]> = {
    base: ['kerosene', 'intern', 'wind', 'leak', 'realtime', 'ice'],
    turbulence: ['realtime', 'alarms', 'heading'],
    cs: ['seatbelt', 'kerosene', 'wind', 'heading'],
    solo: ['kerosene', 'wind', 'heading'],
  };

  let { preset = '' }: { preset?: string } = $props();
  let step = $state(1);
  let mode = $state<Mode>('base');
  let card = $state<string | null>(null);
  let custom = $state(false);
  let dep = $state('YUL');
  let arr = $state('KEF');
  let extras = $state<string[]>([]);
  /** Standard games use only the card's modules. A custom game (or a custom route) may add more. */
  let customGame = $state(false);
  const canAdd = $derived(custom || customGame);
  /** The player's Digital/Board pick per module; unset = the module's recommended default. */
  let choice = $state<Record<string, 'digital' | 'board'>>({});
  let devices = $state(2);

  // Pre-filled from a scenario card ("Fly this"): jump to the modules step.
  $effect.pre(() => {
    const c = preset ? CARDS.find((x) => x.id === preset) : undefined;
    // Turbulence and Clear Skies are coming soon: only base-box cards can be pre-filled.
    if (!c || !isReady(c)) return;
    mode = 'base';
    card = c.id; custom = false; customGame = false; extras = []; step = 3;
  });
  const list = $derived<Card[]>(
    mode === 'cs' ? CS_ROUTES
    : mode === 'turbulence' ? CARDS.filter((c) => c.box === 'turbulence' || c.box === 'promo')
    : CARDS.filter((c) => c.box === 'base' || c.box === 'rtp' || c.box === 'promo'),
  );
  const chosen = $derived(custom ? null : list.find((c) => c.id === card) ?? null);
  const ready2 = $derived(custom || chosen !== null);
  const locked = $derived(ready2 ? lockedModules({ mode, card: custom ? null : card, route: custom ? { dep, arr } : undefined, extras: [], printed: [], devices }) : []);
  const optional = $derived(canAdd ? OPTIONAL[mode].filter((k) => !locked.includes(k)) : []);
  const active = $derived([...locked, ...extras.filter((k) => optional.includes(k))]);
  const printed = $derived(active.filter((k) => (choice[k] ?? (moduleById(k)?.boardFirst ? 'board' : 'digital')) === 'board'));
  const setup = $derived<Setup>({ mode, card: custom ? null : card, route: custom ? { dep, arr } : undefined, extras, printed, devices });
  const digital = $derived(active.filter((k) => moduleById(k)?.panel && !printed.includes(k)));
  // Screen plan: device 1 shows the flight panel + 1 module; every other device 2 modules.
  const plan = $derived.by(() => {
    const q = digital.slice();
    return Array.from({ length: devices }, (_, i) => {
      const cap = i === 0 ? 1 : 2;
      return { id: `DEV ${i + 1}`, panel: i === 0, items: q.splice(0, cap), cap };
    });
  });
  const over = $derived(digital.length - (1 + (devices - 1) * 2));

  /** Modes that are not ready yet: shown greyed out with "Coming soon". */
  const SOON: Mode[] = ['turbulence', 'cs', 'solo'];
  function pickMode(m: Mode): void {
    if (SOON.includes(m)) return;
    mode = m; card = null; custom = false; customGame = false; extras = [];
  }
  function toggle(list: string[], k: string): string[] { return list.includes(k) ? list.filter((x) => x !== k) : [...list, k]; }
  function next(): void {
    if (step === 2 && !ready2) return;
    if (step < 3) { step++; window.scrollTo(0, 0); return; }
    startFlight({ ...setup, extras: extras.filter((k) => optional.includes(k)), printed });
    go('boarding');
  }
  function back(): void { if (step > 1) step--; else go(''); }
  const summary = $derived(
    step === 1 ? MODES.find((m) => m.key === mode)?.name
    : step === 2 ? (custom ? `${dep} → ${arr}` : chosen ? `${chosen.dep ? chosen.dep + ' → ' + chosen.arr : chosen.code} · ${tx(...DIFF_NAME[chosen.difficulty])}` : tx('Choose an airport', '選擇機場'))
    : `${active.length} ${tx('modules', '個模組')} · ${devices} ${tx(devices > 1 ? 'devices' : 'device', '台裝置')}`,
  );
</script>

<div class="page">
  <PageHeader title={tx('NEW FLIGHT', '新航班')} onback={back} />
  <ol class="steps">
    {#each [tx('Mode', '模式'), tx('Airport', '機場'), tx('Modules', '模組')] as name, i (i)}
      <li class:done={i + 1 <= step} class:cur={i + 1 === step}><span></span>{i + 1}. {name}</li>
    {/each}
  </ol>

  <main class="page-body">
    {#if step === 1}
      <p class="q">{tx('What are you flying today?', '今天飛什麼？')}</p>
      <div class="modes">
        {#each MODES as m (m.key)}
          <button class="mode" class:soon={SOON.includes(m.key)} aria-pressed={mode === m.key} aria-disabled={SOON.includes(m.key)} onclick={() => pickMode(m.key)} style="background: {m.art}">
            <span class="tag">{SOON.includes(m.key) ? tx('COMING SOON', '即將推出') : tx(...m.tag)}</span>
            <img src={iconOf(m.icon)} alt="" width="84" height="84" class="ghost" />
            <span class="mn">{m.name}</span>
            <span class="ms">{tx(...m.sub)}</span>
          </button>
        {/each}
      </div>
    {:else if step === 2}
      <div class="bar"><p class="q">{MODES.find((m) => m.key === mode)?.name} · {mode === 'cs' ? tx('pick a route', '選擇航線') : tx('pick an airport', '選擇機場')}</p><a href={href('scenarios')} class="small">{tx('Card view', '卡片檢視')}</a></div>
      <div class="aps">
        {#each list as c (c.id)}
          <button class="ap" class:soon={!isReady(c)} aria-disabled={!isReady(c)} aria-pressed={!custom && card === c.id} onclick={() => { if (!isReady(c)) return; custom = false; card = c.id; }}>
            <span class="stripe" style="background: {DIFF_COLOUR[c.difficulty]}"></span>
            <span class="code">{c.dep ? `${c.dep} → ${c.arr}` : c.code}</span>
            <span class="nm"><b>{c.name}{c.box === 'promo' ? ' · Print & Play' : c.box === 'rtp' ? ' · Ready to Play' : ''}</b>{#if !isReady(c)}<span class="soont">{tx('COMING SOON', '即將推出')}</span>{/if}<span class="muted small">{tx(...DIFF_NAME[c.difficulty])}{c.altitudeTrack ? ` · ${tx('Altitude', '高度軌')} ${c.altitudeTrack}` : ''}</span></span>
            <span class="ics">{#each c.modules as k (k)}<img src={iconOf(k)} alt={lt(moduleById(k)?.name)} width="24" height="24" />{/each}{#if c.abilities}<span class="star">★{c.abilities}</span>{/if}</span>
          </button>
        {/each}
        {#if mode === 'cs'}
          <div class="ap customcard" class:on={custom}>
            <span class="stripe" style="background: #1d8fb8"></span>
            <div class="cbody">
              <button class="chead" aria-pressed={custom} onclick={() => (custom = true)}>
                <span class="code">{dep} → {arr}</span>
                <span class="nm"><b>{tx('Custom route', '自訂航線')}</b><span class="muted small">{tx('Any two airport cards you own', '任意兩張你擁有的機場卡')}</span></span>
              </button>
              {#each [['DEP', 'dep'], ['ARR', 'arr']] as [label, key] (key)}
                <div class="rrow">
                  <span class="rl">{label}</span>
                  <div class="chips">
                    {#each AIRPORTS as [code, name] (code)}
                      {@const on = (key === 'dep' ? dep : arr) === code}
                      {@const off = (key === 'dep' ? arr : dep) === code}
                      <button class="rc" aria-pressed={on} aria-disabled={off} title={name} aria-label="{label} {name}"
                        onclick={() => { if (off) return; custom = true; if (key === 'dep') dep = code; else arr = code; }}>{code}</button>
                    {/each}
                  </div>
                </div>
              {/each}
              <span class="small muted">{tx('DEP card goes on flipped (Takeoff mode). ARR card is the landing approach.', 'DEP 卡翻面使用（起飛模式）。ARR 卡是降落進場。')}</span>
            </div>
          </div>
        {/if}
      </div>
    {:else}
      <section class="devs">
        <div class="dh">
          <span><span class="eyebrow light">{tx('Devices at the table', '桌上裝置')}</span><span class="small sub">{tx('Phones and tablets that will show panels', '顯示儀表的手機和平板')}</span></span>
          <div class="dc">
            <button onclick={() => (devices = Math.max(1, devices - 1))} aria-label={tx('Fewer devices', '減少裝置')}>−</button>
            <span class="mono">{devices}</span>
            <button onclick={() => (devices = Math.min(16, devices + 1))} aria-label={tx('More devices', '增加裝置')}>+</button>
          </div>
        </div>
        {#each plan as d (d.id)}
          <div class="dev">
            <span class="mono did">{d.id}</span>
            {#if d.panel}<span class="pill">{tx('Flight panel', '飛行儀表')}</span>{/if}
            {#each d.items as k (k)}<span class="pill"><img src={iconOf(k)} alt="" width="16" height="16" />{lt(moduleById(k)?.name)}</span>{/each}
            {#if d.items.length < d.cap}<span class="free">{tx('free slot', '空位')}</span>{/if}
          </div>
        {/each}
        <p class="fit" class:warn={over > 0}>
          {over > 0
            ? tx(`${over} digital panel${over > 1 ? 's' : ''} without a screen. Add a device or switch a module to Board.`, `${over} 個數位儀表沒有螢幕。增加裝置或改用實體板。`)
            : digital.length === 0 ? tx('Only the flight panel is digital. Any number of extra devices can still join.', '只有飛行儀表是數位的。仍可加入更多裝置。')
            : tx(`All ${digital.length} digital panels have a screen. Any number of extra devices can still join.`, `全部 ${digital.length} 個數位儀表都有螢幕。仍可加入更多裝置。`)}
        </p>
      </section>

      {#if !custom}
        <div class="cg card">
          <span><b>{tx('Custom game', '自訂遊戲')}</b><span class="small muted">{tx('Add other base-game modules the card does not use. Off = play the card as printed.', '加入卡片沒有的其他基本遊戲模組。關閉 = 照卡片設定。')}</span></span>
          <button role="switch" class="switch" aria-checked={customGame} aria-label={tx('Custom game', '自訂遊戲')} onclick={() => { customGame = !customGame; if (!customGame) extras = []; }}><span></span></button>
        </div>
      {/if}
      <h2 class="eyebrow">{tx('Modules', '模組')} · {custom ? `${dep} → ${arr}` : chosen?.code}</h2>
      <div class="list">
        {#each [...locked.map((k) => ({ k, fixed: true })), ...optional.map((k) => ({ k, fixed: false }))] as { k, fixed } (k)}
          {@const m = moduleById(k)}
          {@const on = fixed || extras.includes(k)}
          <div class="mod" class:dim={!on}>
            <img src={iconOf(k)} alt="" width="34" height="34" />
            <span class="nm"><b>{lt(m?.name)}</b><span class="mt" class:lk={fixed} class:ad={!fixed && on}>{fixed ? (custom ? tx('ROUTE · LOCKED ON', '航線 · 固定開啟') : tx('ON THE CARD', '卡片指定')) : on ? tx('ADDED', '已加入') : tx('OPTIONAL', '選用')}</span>{#if m?.boardFirst}<span class="tip">★ {tx('Printed version recommended', '建議使用實體版本')}</span>{/if}</span>
            {#if on && m?.panel}
              <div class="seg dark sm" role="group" aria-label={tx('Digital or board', '數位或實體')}>
                <button aria-pressed={!printed.includes(k)} onclick={() => (choice[k] = 'digital')}>{tx('Digital', '數位')}</button>
                <button aria-pressed={printed.includes(k)} onclick={() => (choice[k] = 'board')}>{tx('Board', '實體')}{#if m?.boardFirst}<span class="rec"> ★</span>{/if}</button>
              </div>
            {/if}
            {#if !fixed}
              <button class="add" aria-pressed={on} aria-label={on ? tx('Remove', '移除') : tx('Add', '加入')} onclick={() => (extras = toggle(extras, k))}>{on ? '✓' : '+'}</button>
            {/if}
          </div>
        {/each}
      </div>
      <p class="small muted">{tx('“Board” = you use the printed or boxed component; the app only reminds you. The card sets the modules; turn on Custom game to add others.', '「實體」= 使用盒裝或列印的配件，App 只提醒。模組由卡片決定；開啟自訂遊戲才能加入其他模組。')}</p>
    {/if}
  </main>

  <footer>
    <span class="sum">{summary}</span>
    {#if step > 1}<button class="btn btn-ghost" onclick={back}>{tx('Back', '返回')}</button>{/if}
    <button class="btn btn-primary" aria-disabled={step === 2 && !ready2} onclick={next}>{step < 3 ? tx('Next', '下一步') : tx('Board', '登機')}</button>
  </footer>
</div>

<style>
  .steps { list-style: none; margin: 0; padding: 0 16px 6px; display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
  .steps li { display: flex; flex-direction: column; gap: 5px; font: 800 0.88rem var(--font); color: var(--faint); }
  .steps li span { height: 5px; border-radius: 3px; background: var(--line); }
  .steps li.done span { background: var(--accent); }
  .steps li.cur { color: var(--ink); }
  .q { font: 700 1.02rem var(--font); color: var(--ink); }
  .bar { display: flex; align-items: baseline; justify-content: space-between; }
  .modes { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  .mode { position: relative; overflow: hidden; height: 176px; border: 0; border-radius: 18px; padding: 12px; color: #fff; text-align: left; display: flex; flex-direction: column; justify-content: flex-end; cursor: pointer; box-shadow: 0 2px 6px #0002; }
  .mode.soon { filter: grayscale(1); opacity: 0.55; cursor: not-allowed; }
  .mode.soon .tag { background: #0006; }
  .mode[aria-pressed='true'] { box-shadow: 0 0 0 3px var(--amber), 0 6px 16px #0003; }
  .tag { position: absolute; top: 10px; left: 10px; padding: 3px 8px; border-radius: 7px; background: #ffffff33; font: 800 0.62rem var(--font); letter-spacing: 0.1em; }
  .ghost { position: absolute; right: 12px; top: 12px; width: 64px; height: 64px; opacity: 0.35; }
  .mn { position: relative; font: italic 900 1.3rem/1 var(--font); text-shadow: 0 1px 3px #0004; }
  .ms { position: relative; font: 600 0.72rem var(--font); }

  .aps { display: flex; flex-direction: column; gap: 8px; }
  .ap { border: 0; padding: 0; border-radius: 12px; overflow: hidden; display: flex; align-items: stretch; background: #fff; box-shadow: inset 0 0 0 1.5px var(--line); cursor: pointer; text-align: left; color: var(--ink); }
  .ap[aria-pressed='true'], .customcard.on { box-shadow: 0 0 0 3px var(--accent); }
  .stripe { width: 8px; flex: none; }
  .ap.soon { filter: grayscale(1); opacity: 0.5; cursor: not-allowed; }
  .soont { font: 800 0.6rem var(--font); letter-spacing: 0.08em; color: var(--muted); }
  .ap > .code, .chead .code { min-width: 84px; padding: 0 0 0 12px; display: flex; align-items: center; font: 900 1.15rem/1 var(--font); white-space: nowrap; }
  .ap > .nm, .chead .nm { flex: 1; min-width: 0; display: flex; flex-direction: column; justify-content: center; padding: 10px 6px; font-size: 0.85rem; }
  .ap > .nm b { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .ics { display: flex; align-items: center; gap: 4px; padding-right: 10px; }
  .star { font: 900 0.75rem var(--font); color: #3559a8; }
  .customcard { cursor: default; }
  .cbody { flex: 1; min-width: 0; padding: 4px 12px 10px 0; display: flex; flex-direction: column; gap: 8px; }
  .chead { border: 0; background: none; padding: 0; display: flex; cursor: pointer; text-align: left; color: var(--ink); }
  .rrow { display: flex; align-items: center; gap: 8px; padding-left: 12px; }
  .rl { flex: none; width: 34px; font: 800 0.62rem var(--font); letter-spacing: 0.1em; color: var(--muted); }
  .chips { flex: 1; min-width: 0; display: flex; gap: 5px; overflow-x: auto; padding: 2px; }
  .rc { flex: none; min-width: 52px; height: 34px; border: 0; border-radius: 9px; background: #f2eee3; color: var(--ink); font: 800 0.78rem var(--mono); cursor: pointer; }
  .rc[aria-pressed='true'] { background: #1d8fb8; color: #fff; box-shadow: 0 0 0 2px #0d5878; }
  .rc[aria-disabled='true'] { opacity: 0.35; cursor: not-allowed; }
  .cbody > .small { padding-left: 12px; }

  .devs { background: #26313c; color: #fff; border-radius: 16px; padding: 12px; display: flex; flex-direction: column; gap: 8px; }
  .dh { display: flex; align-items: center; gap: 10px; }
  .dh > span { flex: 1; display: flex; flex-direction: column; }
  .light { color: #9fb0c0; }
  .sub { color: #cfd8e0; }
  .dc { display: flex; align-items: center; gap: 8px; }
  .dc button { width: 44px; height: 44px; border: 0; border-radius: 10px; background: #3a4652; color: #fff; font: 800 1.2rem var(--font); cursor: pointer; }
  .dc span { min-width: 28px; text-align: center; font: 700 1.5rem var(--mono); }
  .dev { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding: 7px 9px; border-radius: 10px; background: #0e2550; box-shadow: inset 0 0 0 1.5px #39c8f066; }
  .did { font: 700 0.72rem var(--mono); color: #8fd9f2; min-width: 46px; }
  .pill { display: flex; align-items: center; gap: 4px; padding: 2px 8px 2px 4px; border-radius: 8px; background: #1d3a6e; font: 700 0.72rem var(--font); }
  .free { font: 600 0.7rem var(--font); color: #9fb0c0; }
  .fit { padding: 8px 10px; border-radius: 10px; background: #13321f; color: #bff0d1; font: 700 0.75rem/1.35 var(--font); }
  .fit.warn { background: #3b3520; color: #f6c343; }

  .mod { display: flex; align-items: center; gap: 10px; padding: 10px 12px; }
  .mod.dim img, .mod.dim .nm { opacity: 0.6; }
  .mod .nm { flex: 1; min-width: 0; display: flex; flex-direction: column; font-size: 0.9rem; }
  .mt { font: 800 0.62rem var(--font); letter-spacing: 0.06em; color: var(--faint); }
  .mt.lk { color: var(--red); }
  .mt.ad { color: var(--accent); }
  .seg.sm button { min-height: 30px; flex: none; }
  .rec { color: var(--amber); }
  .tip { font: 700 0.72rem var(--font); color: #a2520c; }
  .add { width: 34px; height: 34px; border-radius: 17px; border: 1.5px solid var(--accent); background: #fff; color: var(--accent); font: 800 1rem var(--font); cursor: pointer; }
  .add[aria-pressed='true'] { background: var(--accent); color: #fff; }

  .cg { display: flex; align-items: center; gap: 10px; padding: 10px 12px; }
  .switch { flex: none; width: 50px; height: 30px; border-radius: 15px; border: 0; padding: 3px; background: #cfc7b3; cursor: pointer; display: flex; }
  .switch span { width: 24px; height: 24px; border-radius: 12px; background: #fff; box-shadow: 0 1px 3px #0004; transition: transform .2s; }
  .switch[aria-checked='true'] { background: var(--accent); }
  .switch[aria-checked='true'] span { transform: translateX(20px); }
  .cg > span { flex: 1; display: flex; flex-direction: column; }
  footer { position: sticky; bottom: 0; display: flex; align-items: center; gap: 10px; padding: 10px 16px calc(14px + var(--safe-b)); background: var(--paper); border-top: 1px solid var(--line); }
  .sum { flex: 1; min-width: 0; font: 700 0.8rem var(--font); }
</style>
