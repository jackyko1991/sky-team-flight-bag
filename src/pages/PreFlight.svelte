<script lang="ts">
  import { go, route } from '../app/router.svelte';
  import { settings } from '../app/settings.svelte';
  import { ADDABLE, buildSetup, lockedModules, modeOf, startFlight } from '../app/flight.svelte';
  import { iconOf, moduleById } from '../data/modules';
  import { AIRPORTS, BOX_NAME, cardById, isReady, DIFF_COLOUR, DIFF_NAME } from '../data/scenarios';
  import { lt, tx } from '../i18n/i18n.svelte';
  import PageHeader from '../components/PageHeader.svelte';
  import AbilityStar from '../components/AbilityStar.svelte';
  import RerollIcon from '../components/RerollIcon.svelte';
  import { boardSetup } from '../data/boardSetup';
  import { altitudeSide, REROLL_ALTS } from '../engine/flight';

  /** Card id from the catalogue's "Fly this", or "route" for a Clear Skies custom route. */
  let { id }: { id: string } = $props();

  const custom = $derived(id === 'route');
  const card = $derived(custom ? null : cardById(id) ?? null);
  const mode = $derived(modeOf(card));
  const flyable = $derived(custom || (card !== null && isReady(card)));

  let dep = $state('YUL');
  let arr = $state('KEF');
  /** Crew: two pilots or Solo (S. Couture's fan variant); the 3-player variant is on the way. */
  let crew = $state<'solo' | 'two' | 'three'>('two');
  /** Standard games use only the card's modules. A custom game (or a custom route) may add more. */
  let customGame = $state(false);
  const canAdd = $derived(custom || customGame);
  let extras = $state<string[]>([]);
  /** The player's Digital/Board pick per module; unset = the module's recommended default. */
  let choice = $state<Record<string, 'digital' | 'board'>>({});
  let devices = $state(2);

  const base = $derived(buildSetup({ card: card?.id ?? null, route: custom ? { dep, arr } : undefined, devices }));
  const locked = $derived(flyable ? lockedModules(base) : []);
  const optional = $derived(canAdd ? ADDABLE[mode].filter((k) => !locked.includes(k)) : []);
  const added = $derived(extras.filter((k) => optional.includes(k)));
  const active = $derived([...locked, ...added]);
  const printed = $derived(active.filter((k) => (choice[k] ?? (moduleById(k)?.boardFirst ? 'board' : 'digital')) === 'board'));
  const digital = $derived(active.filter((k) => moduleById(k)?.panel && !printed.includes(k)));
  // Screen plan: the host's device runs the flight panel alone; each joining device shows one module (as picked on Join).
  const plan = $derived.by(() => {
    const q = digital.slice();
    return Array.from({ length: devices }, (_, i) => {
      const cap = i === 0 ? 0 : 1;
      return { id: `DEV ${i + 1}`, panel: i === 0, items: q.splice(0, cap), cap };
    });
  });
  const over = $derived(digital.length - (devices - 1));
  // One device per digital module plus the host's, until the players set the count themselves.
  let devicesTouched = $state(false);
  $effect(() => { if (!devicesTouched) devices = Math.max(2, 1 + digital.length); });

  const toggle = (k: string): void => { extras = extras.includes(k) ? extras.filter((x) => x !== k) : [...extras, k]; };
  /** Back to the catalogue, where you left it. */
  const back = (): void => go(route.prev && !route.prev.startsWith('new/') ? route.prev : 'new');
  function board(): void {
    if (!flyable) return;
    startFlight(buildSetup({ card: card?.id ?? null, route: custom ? { dep, arr } : undefined, extras: added, printed, devices, crew: crew === 'solo' ? 'solo' : 'two' }));
    // Straight to the panel, with the room (QR, code, share) open on top.
    go('panel', { room: true });
  }
  const CREW: { k: 'solo' | 'two' | 'three'; en: string; zh: string; soon: boolean }[] = [
    { k: 'solo', en: 'Solo', zh: '單人', soon: false },
    { k: 'two', en: '2 pilots', zh: '2 位機師', soon: false },
    { k: 'three', en: '3 players', zh: '3 人', soon: true },
  ];
</script>

<div class="page">
  <PageHeader title={tx('PRE-FLIGHT', '飛行前準備')} onback={back} />

  <main class="page-body">
    {#if !custom && !card}
      <p>{tx('Scenario not found.', '找不到情境。')} <button class="btn btn-ghost" onclick={() => go('new')}>{tx('Choose a scenario', '選擇情境')}</button></p>
    {:else}
      <!-- The chosen card, as it looks in the catalogue. -->
      <div class="strip" style="--c: {card ? DIFF_COLOUR[card.difficulty] : '#1d8fb8'}">
        <span class="code">{card ? (card.dep ? `${card.dep} → ${card.arr}` : card.code) : `${dep} → ${arr}`}</span>
        <span class="nm"><b>{card ? card.name : tx('Custom route', '自訂航線')}</b><span>{card ? `${tx(...BOX_NAME[card.box])} · ${tx(...DIFF_NAME[card.difficulty])}` : 'Clear Skies'}</span></span>
        {#if card?.abilities}<span class="star"><AbilityStar n={card.abilities} /></span>{/if}
        <button class="chg" onclick={back}>{tx('Change', '更換')}</button>
      </div>
      {#if card && boardSetup(card).length}
        {@const tokens = card.setup?.some((x) => x.op === 'startAltitude' && !x.reroll) ? REROLL_ALTS[altitudeSide(card.track, card.altitudeSide)].length - 1 : REROLL_ALTS[altitudeSide(card.track, card.altitudeSide)].length}
        <section class="board">
          <span class="eyebrow">{tx('Set up your board', '擺放棋盤')}</span>
          <ul>
            {#each boardSetup(card) as l, i (i)}
              <li>{#if l[0].startsWith('Altitude Track') && tokens > 0}<span class="rr">{#each Array.from({ length: Math.max(tokens, 0) }) as _, k (k)}<RerollIcon />{/each}</span>{/if}<span>{tx(l[0], l[1])}</span></li>
            {/each}
          </ul>
        </section>
      {/if}
      {#if !flyable}<p class="soon small">{tx('This scenario is coming soon.', '此情境即將推出。')}</p>{/if}

      {#if custom}
        <section class="route card">
          {#each [['DEP', 'dep'], ['ARR', 'arr']] as [label, key] (key)}
            <div class="rrow">
              <span class="rl">{label}</span>
              <div class="chips">
                {#each AIRPORTS as [code, name] (code)}
                  {@const on = (key === 'dep' ? dep : arr) === code}
                  {@const off = (key === 'dep' ? arr : dep) === code}
                  <button class="rc" aria-pressed={on} aria-disabled={off} title={name} aria-label="{label} {name}"
                    onclick={() => { if (off) return; if (key === 'dep') dep = code; else arr = code; }}>{code}</button>
                {/each}
              </div>
            </div>
          {/each}
          <span class="small muted">{tx('DEP card goes on flipped (Takeoff mode). ARR card is the landing approach.', 'DEP 卡翻面使用（起飛模式）。ARR 卡是降落進場。')}</span>
        </section>
      {/if}

      <h2 class="eyebrow">{tx('Crew', '機組')}</h2>
      <div class="seg crew" role="group" aria-label={tx('Crew', '機組')}>
        {#each CREW as c (c.k)}
          <button aria-pressed={crew === c.k} aria-disabled={c.soon} onclick={() => { if (!c.soon) crew = c.k; }}>
            {tx(c.en, c.zh)}{#if c.soon}<small>{tx('soon', '即將推出')}</small>{/if}
          </button>
        {/each}
      </div>
      {#if crew === 'solo'}<p class="small muted solo-note">{tx('Solo variant by Sylvain Couture (fan rules): you play both seats. The panel tracks the 8 dice of each round.', 'Sylvain Couture 單人變體（粉絲規則）：你一人兼任兩個座位。面板會追蹤每回合 8 顆骰。')}</p>{/if}

      <h2 class="eyebrow">{tx('Modules', '模組')}</h2>
      {#if !custom}
        <div class="cg card">
          <span><b>{tx('Custom game', '自訂遊戲')}</b><span class="small muted">{tx('Add other modules the card does not use. Off = play the card as printed.', '加入卡片沒有的其他模組。關閉 = 照卡片設定。')}</span></span>
          <button role="switch" class="switch" aria-checked={customGame} aria-label={tx('Custom game', '自訂遊戲')} onclick={() => { customGame = !customGame; if (!customGame) extras = []; }}><span></span></button>
        </div>
      {/if}
      <div class="list">
        {#each [...locked.map((k) => ({ k, fixed: true })), ...optional.map((k) => ({ k, fixed: false }))] as { k, fixed } (k)}
          {@const m = moduleById(k)}
          {@const on = fixed || extras.includes(k)}
          <div class="mod" class:dim={!on}>
            <img src={iconOf(k)} alt="" width="34" height="34" />
            <span class="nm"><b>{lt(m?.name)}</b><span class="mt" class:lk={fixed} class:ad={!fixed && on}>{fixed ? (custom ? tx('ROUTE · LOCKED ON', '航線 · 固定開啟') : tx('ON THE CARD', '卡片指定')) : on ? tx('ADDED', '已加入') : tx('OPTIONAL', '選用')}</span>{#if m?.boardFirst}<span class="tip">★ {tx('Printed version recommended', '建議使用實體版本')}</span>{/if}{#if k === 'wind' && card?.setup?.some((x) => x.op === 'windHeadOn')}<span class="tip hw">{tx('Head-on wind: Wind Ring upside down (−3 at the top)', '逆風：風環倒過來放（頂端是 −3）')}</span>{/if}</span>
            {#if on && m?.panel}
              <div class="seg dark sm" role="group" aria-label={tx('Digital or board', '數位或實體')}>
                <button aria-pressed={!printed.includes(k)} onclick={() => (choice[k] = 'digital')}>{tx('Digital', '數位')}</button>
                <button aria-pressed={printed.includes(k)} onclick={() => (choice[k] = 'board')}>{tx('Board', '實體')}{#if m?.boardFirst}<span class="rec"> ★</span>{/if}</button>
              </div>
            {/if}
            {#if !fixed}
              <button class="add" aria-pressed={on} aria-label={on ? tx('Remove', '移除') : tx('Add', '加入')} onclick={() => toggle(k)}>{on ? '✓' : '+'}</button>
            {/if}
          </div>
        {:else}
          <p class="mod small muted">{tx('No modules: the base game as printed.', '無模組：照基本遊戲進行。')}</p>
        {/each}
      </div>
      <p class="small muted">{tx('“Board” = you use the printed or boxed component; the app only reminds you.', '「實體」= 使用盒裝或列印的配件，App 只提醒。')}</p>

      <section class="devs card">
        <div class="dh">
          <span><span class="eyebrow">{tx('Devices at the table', '桌上裝置')}</span><span class="small muted">{tx('Phones and tablets that will show panels', '顯示儀表的手機和平板')}</span></span>
          <div class="dc">
            <button onclick={() => { devicesTouched = true; devices = Math.max(1, devices - 1); }} aria-label={tx('Fewer devices', '減少裝置')}>−</button>
            <span class="mono">{devices}</span>
            <button onclick={() => { devicesTouched = true; devices = Math.min(16, devices + 1); }} aria-label={tx('More devices', '增加裝置')}>+</button>
          </div>
        </div>
        {#each plan as d (d.id)}
          <div class="dev">
            <span class="mono did">{d.id}</span>
            {#if d.panel}<span class="pill">{tx('Flight panel', '飛行儀表')} · {settings.panelView === 'cockpit' ? tx('Cockpit', '駕駛艙') : tx('Tracks', '航道')}</span>{/if}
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
    {/if}
  </main>

  <footer>
    <span class="sum">{active.length} {tx(active.length === 1 ? 'module' : 'modules', '個模組')} · {devices} {tx(devices > 1 ? 'devices' : 'device', '台裝置')}</span>
    <button class="btn btn-ghost" onclick={back}>{tx('Back', '返回')}</button>
    <button class="btn btn-primary" aria-disabled={!flyable} onclick={board}>{tx('Board', '登機')}</button>
  </footer>
</div>

<style>
  .board { padding: 10px 14px; border-radius: 14px; background: #fff; box-shadow: inset 0 0 0 1.5px var(--line); }
  .board ul { list-style: none; margin: 6px 0 0; padding: 0; display: flex; flex-direction: column; gap: 6px; font: 600 0.88rem/1.35 var(--font); }
  .board li { display: flex; align-items: center; gap: 8px; }
  .board li::before { content: ''; width: 6px; height: 6px; border-radius: 3px; background: var(--accent); flex: none; }
  .board .rr { display: inline-flex; gap: 2px; }
  .strip { display: flex; align-items: center; gap: 10px; padding: 12px 10px 12px 14px; border-radius: 14px; background: var(--c); color: #fff; box-shadow: 0 1px 3px #0002; }
  .strip .code { font: 900 1.25rem/1 var(--font); white-space: nowrap; }
  .strip .nm { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .strip .nm b { font: 800 0.9rem var(--font); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .strip .nm span { font: 700 0.68rem var(--font); letter-spacing: 0.06em; text-transform: uppercase; opacity: 0.9; }
  .star { display: inline-flex; padding: 0; background: none; }
  .chg { flex: none; min-height: 34px; padding: 0 12px; border: 0; border-radius: 10px; background: #ffffff33; color: #fff; font: 800 0.78rem var(--font); cursor: pointer; }
  .soon { padding: 8px 10px; border-radius: 10px; background: #fbefc9; color: #7a5600; font-weight: 700; }

  .crew button { flex-direction: column; gap: 0; line-height: 1.1; }
  .crew small { font: 700 0.6rem var(--font); letter-spacing: 0.06em; text-transform: uppercase; opacity: 0.8; }
  .crew button[aria-disabled='true'] { opacity: 0.5; cursor: not-allowed; }
  .solo-note { margin: 6px 2px 0; }

  .route { display: flex; flex-direction: column; gap: 8px; padding: 10px 12px; }
  .rrow { display: flex; align-items: center; gap: 8px; }
  .rl { flex: none; width: 34px; font: 800 0.62rem var(--font); letter-spacing: 0.1em; color: var(--muted); }
  .chips { flex: 1; min-width: 0; display: flex; gap: 5px; overflow-x: auto; padding: 2px; }
  .rc { flex: none; min-width: 52px; height: 34px; border: 0; border-radius: 9px; background: #f2eee3; color: var(--ink); font: 800 0.78rem var(--mono); cursor: pointer; }
  .rc[aria-pressed='true'] { background: #1d8fb8; color: #fff; box-shadow: 0 0 0 2px #0d5878; }
  .rc[aria-disabled='true'] { opacity: 0.35; cursor: not-allowed; }

  /* Light card, like the module rows around it. */
  .devs { padding: 12px; display: flex; flex-direction: column; gap: 8px; }
  .dh { display: flex; align-items: center; gap: 10px; }
  .dh > span { flex: 1; display: flex; flex-direction: column; }
  .dc { display: flex; align-items: center; gap: 8px; }
  .dc button { width: 44px; height: 44px; border: 0; border-radius: 10px; background: #f6f2e7; color: var(--ink); box-shadow: inset 0 0 0 1.5px var(--line-2); font: 800 1.2rem var(--font); cursor: pointer; }
  .dc span { min-width: 28px; text-align: center; font: 700 1.5rem var(--mono); color: var(--ink); }
  .dev { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding: 7px 9px; border-radius: 10px; background: #f3f6fd; box-shadow: inset 0 0 0 1.5px #c9d6f3; }
  .did { font: 700 0.72rem var(--mono); color: var(--accent); min-width: 46px; }
  .tip.hw { color: #c0392b; }
  .pill { display: flex; align-items: center; gap: 4px; padding: 2px 8px 2px 4px; border-radius: 8px; background: #fff; color: var(--ink); box-shadow: inset 0 0 0 1px var(--line-2); font: 700 0.72rem var(--font); }
  .free { font: 600 0.7rem var(--font); color: var(--muted); }
  .fit { padding: 8px 10px; border-radius: 10px; background: #e6f4e2; color: #2c6b23; font: 700 0.75rem/1.35 var(--font); }
  .fit.warn { background: #fdf1d2; color: #8a5a00; }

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
