<script lang="ts">
  import { go, route } from '../app/router.svelte';
  import { catalog } from '../app/catalog.svelte';
  import { tick as nextTick, untrack } from 'svelte';
  import { iconOf, moduleById } from '../data/modules';
  import { BOX_NAME, CARDS, CITY, isReady, DIFF_COLOUR, DIFF_NAME, rawCard, toYaml, TUTORIAL, type Box, type Card, type Difficulty } from '../data/scenarios';
  import { lt, tx } from '../i18n/i18n.svelte';
  import PageHeader from '../components/PageHeader.svelte';
  import AbilityStar from '../components/AbilityStar.svelte';
  import RerollIcon from '../components/RerollIcon.svelte';
  import EngineIcon from '../components/EngineIcon.svelte';
  import StorySheet from '../components/StorySheet.svelte';
  import { storyById } from '../data/stories';
  import { approachByRef } from '../data/approach';
  import { setupText } from '../data/boardSetup';
  import { isDone, progress, toggleDone } from '../app/progress.svelte';
  import Sheet from '../components/Sheet.svelte';

  /** New flight opens on "To fly"; the Scenarios link opens on "All". Coming back from Pre-flight keeps the view. */
  let { initial = 'all' }: { initial?: 'all' | 'todo' } = $props();
  $effect.pre(() => {
    const start = initial;
    untrack(() => {
      if (route.prev?.startsWith('new/')) {
        // Back from Pre-flight: show the card you were looking at.
        void nextTick().then(() => document.querySelector('.card-open')?.scrollIntoView({ block: 'center' }));
        return;
      }
      catalog.status = start; catalog.q = ''; catalog.openId = null;
    });
  });
  const PP = 'https://www.scorpionmasque.com/Skyteam/documents/ST_Print%26Play_EN.pdf';
  /** Lower-case without accents, so "montreal" finds "Montréal". */
  const norm = (x: string): string => x.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
  /** Search matches the airport code, city (EN or 繁中) and airport name, including both ends of a route. */
  function matches(c: Card, query: string): boolean {
    const s = norm(query.trim());
    if (!s) return true;
    const city = (code?: string): string[] => (code && CITY[code] ? [...CITY[code]] : []);
    const hay = norm([c.code, c.name, c.dep, c.arr, ...city(c.code), ...city(c.dep), ...city(c.arr)].join(' '));
    return s.split(/\s+/).every((w) => hay.includes(w));
  }
  const base = $derived(CARDS.filter((c) => (catalog.box === 'all' || c.box === catalog.box) && (catalog.diff === 'all' || c.difficulty === catalog.diff) && matches(c, catalog.q)));
  const counts = $derived({ all: base.length, done: base.filter((c) => progress.done.includes(c.id)).length, todo: base.filter((c) => !progress.done.includes(c.id)).length });
  let exporting = $state<Card | null>(null);
  /** Approach length (spaces, start to Airport) and start altitude, for the open card. */
  const spacesOf = (c: Card): number | undefined => approachByRef(c.track)?.spaces.length;
  const startAltOf = (c: Card): number => {
    let ft = 6000;
    for (const st of c.setup ?? []) if (st.op === 'startAltitude') ft = st.feet;
    return ft;
  };
  /** The card's lower start takes no Reroll token (it is off the Altitude Track). */
  const noEnginesOf = (c: Card): boolean => (c.setup ?? []).some((st) => st.op === 'noEngines');
  const noRerollOf = (c: Card): boolean => (c.setup ?? []).some((st) => st.op === 'startAltitude' && !st.reroll);
  /** Tap a Module icon or the ★ on a card to explain it (hover shows a short hint on a PC). */
  let explain = $state<string | null>(null);
  /** Card whose real story is open. */
  let storyOf = $state<string | undefined>(undefined);
  const explained = $derived(explain && explain !== 'abilities' && explain !== 'noReroll' && explain !== 'noEngines' ? moduleById(explain) : undefined);
  let fmt = $state<'json' | 'yaml'>('json');
  let copied = $state(false);

  const list = $derived(CARDS.filter((c) => (catalog.box === 'all' || c.box === catalog.box) && (catalog.diff === 'all' || c.difficulty === catalog.diff) && matches(c, catalog.q) && (catalog.status === 'all' || (catalog.status === 'done') === progress.done.includes(c.id))));
  const open = $derived(list.find((c) => c.id === catalog.openId) ?? list[0]);

  const BOXES: ['all' | Box, [string, string]][] = [['all', ['All', '全部']], ['base', ['Base', '基本']], ['rtp', ['Ready to Play', 'Ready to Play']], ['promo', ['Print & Play', 'Print & Play']], ['turbulence', ['Turbulence', '亂流']], ['cs', ['CS', 'CS']]];
  const DIFFS: ('all' | Difficulty)[] = ['all', 'green', 'yellow', 'red', 'black'];

  function exportData(c: Card): unknown {
    return rawCard(c.id) ?? { kind: 'route', id: c.id, dep: c.dep, arr: c.arr, name: { en: c.name }, modules: c.modules.map((m) => `${m}@1`), blurb: { en: c.blurb } };
  }
  const text = $derived(exporting ? (fmt === 'json' ? JSON.stringify(exportData(exporting), null, 2) : toYaml(exportData(exporting)) + '\n') : '');
  const fileName = $derived(exporting ? `${exporting.id.replace('/', '_')}.${fmt === 'json' ? 'json' : 'yaml'}` : '');

  async function copy(): Promise<void> {
    await navigator.clipboard.writeText(text);
    copied = true;
    setTimeout(() => (copied = false), 1500);
  }
  function save(): void {
    const url = URL.createObjectURL(new Blob([text], { type: fmt === 'json' ? 'application/json' : 'application/yaml' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: fileName });
    a.click();
    URL.revokeObjectURL(url);
  }
  async function share(): Promise<void> {
    const file = new File([text], fileName, { type: 'text/plain' });
    try {
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: fileName });
      else await navigator.share({ title: fileName, text });
    } catch { /* cancelled */ }
  }
  const head = (c: Card): string => (c.dep ? `${c.dep} → ${c.arr}` : c.code);
</script>

{#snippet tick(c: Card)}
  <button class="tick" class:on={isDone(c.id)} role="checkbox" aria-checked={isDone(c.id)}
    aria-label={tx(`${c.code} ${c.name}: accomplished`, `${c.code} ${c.name}：已達成`)} onclick={(e) => { e.stopPropagation(); toggleDone(c.id); }}>
    <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" /></svg>
  </button>
{/snippet}

<div class="page">
  <!-- Title, search and filters stay pinned while the cards scroll. -->
  <div class="top">
  <PageHeader title={tx('SCENARIOS', '情境')} sub={(initial === 'todo' ? tx('Choose a scenario to fly · ', '選擇要飛的情境 · ') : '') + tx(`${list.length} card${list.length === 1 ? '' : 's'} · ${list.filter((c) => progress.done.includes(c.id)).length} accomplished`, `${list.length} 張卡 · 已達成 ${list.filter((c) => progress.done.includes(c.id)).length}`)} />
  <div class="search">
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
    <input type="search" bind:value={catalog.q} placeholder={tx('Search code, city or airport', '搜尋代碼、城市或機場')} aria-label={tx('Search scenarios', '搜尋情境')} autocomplete="off" spellcheck="false" />
    {#if catalog.q}<button class="clr" onclick={() => (catalog.q = '')} aria-label={tx('Clear search', '清除搜尋')}>×</button>{/if}
  </div>
  <div class="seg status" role="group" aria-label={tx('Status', '狀態')}>
    {#each [['all', tx('All', '全部')], ['todo', tx('To fly', '待飛行')], ['done', tx('Accomplished', '已達成')]] as [k, name] (k)}
      <button aria-pressed={catalog.status === k} onclick={() => (catalog.status = k as 'all' | 'todo' | 'done')}>{name}<span class="cnt">{counts[k as 'all' | 'todo' | 'done']}</span></button>
    {/each}
  </div>
  <div class="chips boxes">
    {#each BOXES as [key, name] (key)}<button class="chip" aria-pressed={catalog.box === key} onclick={() => (catalog.box = key)}>{tx(...name)}</button>{/each}
  </div>
  <div class="levels" role="group" aria-label={tx('Difficulty', '難度')}>
    {#each DIFFS as d (d)}
      <button class="lvl" aria-pressed={catalog.diff === d} onclick={() => (catalog.diff = d)} style={d === 'all' ? '' : `--d: ${DIFF_COLOUR[d]}`}>
        {#if d === 'all'}{tx('All', '全部')}{:else}<i></i>{tx(...DIFF_NAME[d])}{/if}
      </button>
    {/each}
  </div>
  </div>

{#snippet icons(c: Card)}
  <span class="ics">{#each c.modules.slice(0, 3) as k (k)}<button class="ic" title={lt(moduleById(k)?.name)} aria-label={lt(moduleById(k)?.name)} onclick={() => (explain = k)}><img src={iconOf(k)} alt="" width="28" height="28" /></button>{/each}{#if c.abilities}<button class="star" title={tx('Special Abilities', '特殊能力')} aria-label={tx(`Special Abilities: ${c.abilities}`, `特殊能力：${c.abilities}`)} onclick={() => (explain = 'abilities')}><AbilityStar n={c.abilities} size={32} /></button>{/if}</span>
{/snippet}

  <main class="page-body wallet">
    <!-- The tapped card opens where it is in the list; the page does not jump. -->
    {#each list as c (c.id)}
      {#if c.id === open?.id}
        <article class="card-open" class:soon={!isReady(c)} style="--c: {DIFF_COLOUR[c.difficulty]}">
          <header>{@render tick(c)}<span class="code">{head(c)}</span><span class="nm">{c.name}</span>{#if c.id === TUTORIAL}<span class="tut">{tx('Tutorial', '教學')}</span>{/if}{@render icons(c)}</header>
          <div class="body">
            <span class="meta">{tx(...BOX_NAME[c.box])} · {tx(...DIFF_NAME[c.difficulty])}{c.altitudeTrack ? ` · ${tx('Altitude', '高度軌')} ${c.altitudeTrack}` : ''}</span>
            {#if c.box === 'promo'}<span class="rtp">{tx('Extra airport, no printing needed: the panel shows its approach track. Place any tile on the board just to hold the tokens, or print it from the ', '額外機場，免列印：面板會顯示其進場軌。棋盤上可放任一進場軌板塊放標記，或從 ')}<a href={PP} target="_blank" rel="noopener">{tx('Print & Play file ↗', 'Print & Play 檔案 ↗')}</a>{tx('.', ' 列印。')}</span>{/if}
            {#if c.box === 'rtp'}<span class="rtp">{tx(`Revisits ${c.code} from the Sky Team box: use its base approach track.`, `重訪 Sky Team 盒內的 ${c.code}：使用基本遊戲的進場軌。`)}</span>{/if}
            <div class="facts">
              {#if spacesOf(c)}<span><i>{tx('Approach', '進場軌')}</i><em><b>{spacesOf(c)}</b> {tx('spaces', '格')}</em></span>{/if}
              {#if noEnginesOf(c)}<span><i>{tx('Engines', '引擎')}</i><em><button class="nrr eng2" title={tx('No engines', '沒有引擎')} aria-label={tx('No engines', '沒有引擎')} onclick={() => (explain = 'noEngines')}><EngineIcon side="blue" size={20} crossed /><EngineIcon side="orange" size={20} crossed /></button></em></span>{/if}
              {#if !c.altitudeTrack}<span><i>{tx('Start altitude', '起始高度')}</i><em><b>{startAltOf(c)}</b> ft{#if noRerollOf(c)}<button class="nrr" title={tx('No Reroll token', '沒有重擲標記')} aria-label={tx('No Reroll token', '沒有重擲標記')} onclick={() => (explain = 'noReroll')}><RerollIcon size={20} crossed /></button>{/if}</em></span>{/if}
            </div>
            <p>{c.blurb}</p>
            <div class="mods">
              {#each c.modules as k (k)}<button class="m" title={lt(moduleById(k)?.short)} onclick={() => (explain = k)}><img src={iconOf(k)} alt="" width="22" height="22" />{lt(moduleById(k)?.name)}<span class="i" aria-hidden="true"><svg viewBox="0 0 20 20" width="1em" height="1em" aria-hidden="true"><circle cx="10" cy="10" r="8.6" fill="none" stroke="currentColor" stroke-width="1.6" /><circle cx="10" cy="6" r="1.3" fill="currentColor" /><rect x="9.1" y="8.6" width="1.8" height="6.4" rx="0.9" fill="currentColor" /></svg></span></button>{/each}{#if c.abilities}<button class="m" title={tx('Special Abilities', '特殊能力')} aria-label={tx(`Special Abilities: ${c.abilities}`, `特殊能力：${c.abilities}`)} onclick={() => (explain = 'abilities')}><AbilityStar n={c.abilities} size={26} />{tx('Special Abilities', '特殊能力')}<span class="i" aria-hidden="true"><svg viewBox="0 0 20 20" width="1em" height="1em" aria-hidden="true"><circle cx="10" cy="10" r="8.6" fill="none" stroke="currentColor" stroke-width="1.6" /><circle cx="10" cy="6" r="1.3" fill="currentColor" /><rect x="9.1" y="8.6" width="1.8" height="6.4" rx="0.9" fill="currentColor" /></svg></span></button>{/if}{#if !c.modules.length && !c.abilities}<span class="small muted">{tx('No modules', '無模組')}</span>{/if}{#if storyById(c.story)}<button class="m story" onclick={() => (storyOf = c.story)}><svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><rect x="1" y="1" width="22" height="22" rx="5" fill="#1d3b6e" /><path d="M6 7.5h5.5v10H6zM12.5 7.5H18v10h-5.5z" fill="none" stroke="#fff" stroke-width="1.6" stroke-linejoin="round" /><path d="M8 10.5h2M8 13h2M14.5 10.5h2M14.5 13h2" stroke="#fff" stroke-width="1.2" stroke-linecap="round" /></svg>{tx('Real story', '真實事件')}<span class="i" aria-hidden="true">›</span></button>{/if}
            </div>
            {#if c.setup?.length}
              <div class="setup"><span class="meta">{tx('Additional setup', '額外設置')}</span>
                {#each c.setup as st, i (i)}<span class="st">{tx(...setupText(st))}</span>{/each}
              </div>
            {/if}
            <span class="small muted">{tx('Rules', '規則')}: {c.ref}</span>
            <div class="acts">
              <button class="btn btn-ghost" onclick={() => (exporting = c)}>{tx('Export', '匯出')}</button>
              {#if !isReady(c)}
                <button class="btn btn-primary grow" aria-disabled="true">{tx('Coming soon', '即將推出')}</button>
              {:else}
                <button class="btn btn-primary grow" onclick={() => go(`new/${encodeURIComponent(c.id)}`)}>{tx('Fly this', '飛這個')}</button>
              {/if}
            </div>
          </div>
        </article>
      {:else}
        <div class="card-head" class:soon={!isReady(c)} style="--c: {DIFF_COLOUR[c.difficulty]}">
          {@render tick(c)}
          <button class="open" onclick={() => { catalog.openId = c.id; }} aria-label={tx(`Open ${c.code} ${c.name}`, `開啟 ${c.code} ${c.name}`)}></button>
          <span class="code">{head(c)}</span><span class="nm">{c.name}</span>{#if c.id === TUTORIAL}<span class="tut">{tx('Tutorial', '教學')}</span>{/if}{#if !isReady(c)}<span class="soonb">{tx('COMING SOON', '即將推出')}</span>{/if}
          {@render icons(c)}
        </div>
      {/if}
    {:else}
      <p class="muted">{tx('No cards match.', '沒有符合的卡片。')}</p>
    {/each}
    {#if catalog.box === 'cs' && !catalog.q}
      <!-- Clear Skies: any two airport cards as a route (DEP → ARR picked in Pre-flight). -->
      <div class="card-head soon" style="--c: #1d8fb8">
        <button class="open" aria-disabled="true" aria-label={tx('Custom route: coming soon', '自訂航線：即將推出')}></button>
        <span class="code">+</span><span class="nm">{tx('Custom route · DEP → ARR', '自訂航線 · DEP → ARR')}</span><span class="soonb">{tx('COMING SOON', '即將推出')}</span>
      </div>
    {/if}
  </main>
</div>

<StorySheet story={storyById(storyOf)} open={storyOf !== undefined} onclose={() => (storyOf = undefined)} />

<Sheet open={explain !== null} onclose={() => (explain = null)} label={explained ? lt(explained.name) : explain === 'noReroll' ? tx('No Reroll token', '沒有重擲標記') : explain === 'noEngines' ? tx('No engines', '沒有引擎') : tx('Special Abilities', '特殊能力')}>
  <div class="ex">
    {#if explained}
      <div class="lg-head"><img src={iconOf(explained.id)} alt="" width="40" height="40" /><h2 class="title">{lt(explained.name)}</h2></div>
      <p>{lt(explained.long)}</p>
      <p class="small muted">{explained.panel ? tx('Digital module in this app, or use the physical one.', '本 App 有數位模組，也可使用實體配件。') : tx('Physical card only: use the component from the box.', '僅限實體：請使用盒內配件。')} · {explained.ref}</p>
      {#if explained.page}<button class="btn btn-ghost" onclick={() => { const p = explained.page!; explain = null; go(p); }}>{tx('Open the module', '開啟模組')} ›</button>{/if}
    {:else if explain === 'noEngines'}
      <div class="lg-head"><span class="eng2"><EngineIcon side="blue" size={38} crossed /><EngineIcon side="orange" size={38} crossed /></span><h2 class="title">{tx('No engines', '沒有引擎')}</h2></div>
      <p>{tx('Both engines have stopped: cover the two Engine spaces with Intern tokens, so no die goes there. You glide in: each round you roll all 4 dice but place only 3, and at the end of every round the plane advances 1 space and descends 1,000 ft.', '兩具引擎都停了：用實習生標記蓋住兩個引擎格，骰子不能放在那裡。你要滑翔降落：每回合擲 4 顆骰但只放 3 顆，每回合結束飛機前進 1 格、下降 1,000 呎。')}</p>
      <p class="small muted">{tx('The panel greys out the engines and moves the plane 1 space when you end each round. Landing: no speed check; the brakes must be fully out.', '面板會把引擎變灰，每回合結束時飛機前進 1 格。降落：不檢查速度，但煞車必須全部展開。')}</p>
    {:else if explain === 'noReroll'}
      <div class="lg-head"><RerollIcon size={38} crossed /><h2 class="title">{tx('No Reroll token', '沒有重擲標記')}</h2></div>
      <p>{tx('This card starts lower on the Altitude Track, so the Reroll token on the 6000 space is never reached: leave it off the board and start the flight with none. Tokens lower down the track are still collected as usual.', '此卡在高度軌上起始較低，6000 格的重擲標記永遠不會到達：不要放上棋盤，開局沒有重擲標記。軌道較低處的標記照常收集。')}</p>
      <p class="small muted">{tx('The app starts the flight with 0 Reroll tokens.', 'App 會以 0 個重擲標記開始飛行。')}</p>
    {:else}
      <div class="lg-head"><AbilityStar size={34} /><h2 class="title">{tx('Special Abilities', '特殊能力')}</h2></div>
      <p>{tx('The star on a scenario shows how many Special Ability cards you choose before setup. Each card gives you one ability; try different combinations to find what helps most. No star: no Special Ability cards.', '情境上的星星代表設置前可選的特殊能力卡數量。每張卡提供一種能力，可嘗試不同組合。沒有星星：不使用特殊能力卡。')}</p>
      <p class="small muted">Flight Log p.2</p>
    {/if}
  </div>
</Sheet>

<Sheet open={exporting !== null} onclose={() => (exporting = null)} label={tx('Export card', '匯出卡片')}>
  <div class="ex">
    <div class="seg" role="group" aria-label={tx('Format', '格式')}>
      <button aria-pressed={fmt === 'json'} onclick={() => (fmt = 'json')}>JSON</button>
      <button aria-pressed={fmt === 'yaml'} onclick={() => (fmt = 'yaml')}>YAML</button>
    </div>
    <pre class="mono">{text}</pre>
    <p class="small muted">{tx('JSON is the canonical format; YAML is accepted for import. Track and module ids carry their versions.', 'JSON 為標準格式；也可匯入 YAML。進場軌與模組 id 帶有版本。')}</p>
    <div class="acts ex-acts">
      <button class="btn btn-ghost" onclick={copy}>{copied ? tx('Copied', '已複製') : tx('Copy', '複製')}</button>
      <button class="btn btn-ghost" onclick={save}>{tx('Save file', '儲存檔案')}</button>
      {#if 'share' in navigator}<button class="btn btn-primary" onclick={share}>{tx('Share', '分享')}</button>{/if}
    </div>
  </div>
</Sheet>

<style>
  .top { position: sticky; top: 0; z-index: 20; background: var(--paper); padding-bottom: 4px; box-shadow: 0 6px 10px -8px #0003; }
  .top :global(header) { position: static; box-shadow: none; }
  .search { display: flex; align-items: center; gap: 8px; margin: 0 16px 8px; padding: 0 6px 0 12px; height: 44px; border-radius: 12px; background: #fff; box-shadow: inset 0 0 0 1.5px var(--line-2); color: var(--muted); }
  .search:focus-within { box-shadow: inset 0 0 0 2px var(--accent); }
  .search input { flex: 1; min-width: 0; border: 0; outline: 0; background: none; font: 600 0.95rem var(--font); color: var(--ink); }
  .search input::-webkit-search-cancel-button { display: none; }
  .clr { width: 32px; height: 32px; border: 0; border-radius: 16px; background: var(--paper-2); color: var(--ink); font: 700 1.1rem var(--font); cursor: pointer; }
  .status { margin: 0 16px 8px; }
  .status button { gap: 4px; white-space: nowrap; padding: 4px 2px; min-width: 0; }
  .status button:first-child { flex: 0.7; } /* "All" is short */
  @media (max-width: 380px) { .status button { font-size: 0.8rem; } }
  .cnt { min-width: 20px; padding: 1px 6px; border-radius: 8px; background: var(--paper-2); color: var(--muted); font: 700 0.7rem var(--mono); }
  .status button[aria-pressed='true'] .cnt { background: var(--ink); color: #fff; }
  .boxes { mask-image: linear-gradient(90deg, #000 85%, transparent); -webkit-mask-image: linear-gradient(90deg, #000 85%, transparent); padding-right: 32px; }
  .levels { display: flex; gap: 5px; padding: 0 16px 8px; }
  .lvl { flex: 1 1 auto; white-space: nowrap; min-height: 34px; padding: 0 6px; border-radius: 17px; border: 1.5px solid var(--line-2); background: #fff; color: var(--ink); font: 800 0.7rem/1.1 var(--font); cursor: pointer; display: flex; align-items: center; justify-content: center; gap: 4px; min-width: 0; }
  .lvl i { flex: none; width: 9px; height: 9px; border-radius: 5px; background: var(--d); }
  .lvl[aria-pressed='true'] { background: var(--d, var(--ink)); border-color: var(--d, var(--ink)); color: #fff; }
  .lvl[aria-pressed='true'] i { background: #fff; }
  .chips { display: flex; gap: 6px; padding: 0 16px 6px; overflow-x: auto; }
  .chip { flex: none; min-height: 32px; padding: 0 12px; border-radius: 17px; border: 1.5px solid var(--line-2); background: #fff; color: var(--ink); font: 800 0.75rem var(--font); cursor: pointer; display: flex; align-items: center; gap: 5px; }
  .chip[aria-pressed='true'] { background: var(--ink); border-color: var(--ink); color: #fff; }
  .wallet { gap: 6px; }
  .lg-head { display: flex; align-items: center; gap: 10px; }
  .card-open { scroll-margin-top: 240px; border-radius: 18px; overflow: hidden; background: #fff; box-shadow: 0 4px 14px #0002; margin: 2px 0 6px; }
  .card-open header, .card-head { display: flex; align-items: center; gap: 10px; padding: 12px 14px; background: var(--c); color: #fff; }
  .tick { position: relative; z-index: 1; flex: none; width: 28px; height: 28px; border-radius: 14px; border: 0; padding: 0; background: #fff; color: transparent; display: flex; align-items: center; justify-content: center; cursor: pointer; box-shadow: inset 0 0 0 2px #0002; }
  .tick.on { color: var(--c); box-shadow: inset 0 0 0 2px #fff; }
  .tick:focus-visible { outline: 3px solid var(--amber); outline-offset: 2px; }
  .card-head { position: relative; }
  .card-head > :not(.open):not(.tick):not(.ics) { pointer-events: none; }
  .ics { position: relative; z-index: 1; }
  .ic { display: grid; padding: 0; border: 0; background: none; cursor: pointer; }
  button.star { border: 0; cursor: pointer; }
  button.m { border: 0; cursor: pointer; color: inherit; font: inherit; }
  .m .i { margin-left: 2px; font-size: 1.1em; color: var(--muted); display: inline-grid; place-items: center; }
  .open { position: absolute; inset: 0; border: 0; background: none; border-radius: inherit; cursor: pointer; }
  .code { font: 900 1.25rem/1 var(--font); white-space: nowrap; }
  .nm { flex: 1; min-width: 0; font: 800 0.82rem var(--font); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-align: left; }
  .star { display: inline-flex; padding: 0; background: none; }
  .body { display: flex; flex-direction: column; gap: 8px; padding: 12px 14px 14px; }
  .facts { display: flex; flex-wrap: wrap; gap: 6px 22px; }
  .facts:empty { display: none; }
  .facts span { display: flex; align-items: center; gap: 8px; font: 700 0.95rem var(--font); color: var(--ink); }
  .facts b { font: 900 0.95rem var(--font); }
  .facts em { font-style: normal; white-space: nowrap; display: flex; align-items: center; gap: 5px; }
  .nrr { display: grid; padding: 0; border: 0; background: none; cursor: pointer; }
  .eng2, .nrr.eng2 { display: flex; gap: 4px; }

  .facts i { font: 800 0.95rem var(--font); font-style: normal; white-space: nowrap; color: var(--muted); }
  .meta { font: 800 0.65rem var(--font); letter-spacing: 0.08em; text-transform: uppercase; color: var(--muted); }
  .body p { font: 500 0.9rem/1.45 var(--font); }
  .mods { display: flex; flex-wrap: wrap; gap: 6px; }
  .m { display: flex; align-items: center; gap: 5px; padding: 3px 9px 3px 4px; border-radius: 9px; background: #f2eee3; font: 700 0.75rem var(--font); }
  .acts { display: flex; gap: 8px; }
  .ex-acts { justify-content: center; }
  .rtp { padding: 6px 10px; border-radius: 9px; background: #eef3fd; color: #24408f; font: 700 0.78rem/1.35 var(--font); }
  .setup { display: flex; flex-direction: column; gap: 4px; }
  .st { padding-left: 14px; position: relative; font: 600 0.82rem var(--font); }
  .st::before { content: ''; position: absolute; left: 0; top: 5px; width: 8px; height: 8px; border-radius: 2px; background: var(--amber); }
  .grow { flex: 1; }
  .card-head.soon, .card-open.soon header { filter: grayscale(1); opacity: 0.6; }
  .tut { flex: none; padding: 2px 7px; border-radius: 6px; background: #fff; color: var(--c); font: 800 0.62rem var(--font); letter-spacing: 0.06em; text-transform: uppercase; }
  .soonb { flex: none; padding: 2px 6px; border-radius: 6px; background: #0005; color: #fff; font: 800 0.58rem var(--font); letter-spacing: 0.08em; }
  .card-head { border: 0; border-radius: 14px; cursor: pointer; box-shadow: 0 1px 3px #0002; }
  .ics { display: flex; align-items: center; gap: 5px; }
  .ics img { display: block; }
  .ex { display: flex; flex-direction: column; gap: 10px; padding: 0 16px 16px; }
  pre { margin: 0; max-height: 46vh; overflow: auto; padding: 10px; border-radius: 10px; background: #16202b; color: #cfe8f5; font: 0.72rem/1.4 var(--mono); white-space: pre; }
</style>
