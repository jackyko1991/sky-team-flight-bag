<script lang="ts">
  import { activeModules, flight, lockedModules, toggleExtra } from '../app/flight.svelte';
  import { href } from '../app/router.svelte';
  import { GROUPS, MODULES, iconOf, type ModuleDef, type ModuleGroup } from '../data/modules';
  import { lt, tx } from '../i18n/i18n.svelte';
  import PageHeader from '../components/PageHeader.svelte';
  import Sheet from '../components/Sheet.svelte';

  let filter = $state<'all' | ModuleGroup>('all');
  let info = $state<ModuleDef | null>(null);

  const active = $derived(activeModules());
  const locked = $derived(lockedModules(flight.setup));
  /** Only a custom game (extras chosen, or a Clear Skies custom route) can add modules mid-flight. */
  const customGame = $derived(!!flight.setup && (flight.setup.card === null || flight.setup.extras.length > 0));
  const list = $derived(filter === 'all' ? MODULES : MODULES.filter((m) => m.group === filter));
  const groupOf = (g: ModuleGroup) => GROUPS.find((x) => x.id === g)!;
  const CHIPS: ['all' | ModuleGroup, [string, string]][] = [
    ['all', ['All', '全部']], ['official', ['Official', '官方']], ['turbulence', ['Turbulence', '亂流']], ['clear', ['Clear Skies', 'Clear Skies']], ['homebrew', ['Homebrew', '自製']],
  ];
</script>

<div class="page">
  <PageHeader title={tx('MODULES', '模組')} sub={flight.setup ? tx(`${active.length} on this flight`, `本航班 ${active.length} 個`) : undefined} />
  <div class="chips" role="group" aria-label={tx('Filter', '篩選')}>
    {#each CHIPS as [key, name] (key)}
      <button class="chip" aria-pressed={filter === key} onclick={() => (filter = key)}>{tx(...name)}</button>
    {/each}
  </div>
  <main class="page-body">
    {#if flight.setup && !customGame}
      <p class="note">{tx('This flight plays the card as printed, so its modules are fixed. To add others, start a ', '此航班依卡片設定，模組固定。要加入其他模組，請開始')}<a href={href('new')}>{tx('custom game', '自訂遊戲')}</a>.</p>
    {/if}
    <div class="grid">
      {#each list as m (m.id)}
        {@const on = active.includes(m.id)}
        {@const fixed = locked.includes(m.id)}
        <article class="mod" class:on style="background: {groupOf(m.group).art}">
          <img src={iconOf(m.id)} alt="" width="64" height="64" class="ic" />
          <span class="grp">{lt(groupOf(m.group).name)}{m.label ? ` · ${m.label}` : ''}</span>
          <h2>{lt(m.name)}</h2>
          <p>{lt(m.short)}</p>
          <div class="acts">
            <button class="i" onclick={() => (info = m)} aria-label={tx(`About ${lt(m.name)}`, `關於${lt(m.name)}`)}>ⓘ</button>
            {#if on}<span class="badge">{fixed ? tx('ON THE CARD', '卡片指定') : tx('ADDED', '已加入')}</span>{/if}
            {#if customGame && !fixed}
              <button class="tg" aria-pressed={on} onclick={() => toggleExtra(m.id)}>{on ? tx('Remove', '移除') : tx('Add', '加入')}</button>
            {/if}
            {#if on && m.page}<a class="tg" href={href(m.page)}>{tx('Open', '開啟')} ›</a>{/if}
          </div>
        </article>
      {/each}
    </div>
    {#if customGame}<p class="small muted">{tx('Adding or removing a module changes the room code: other devices need to join again.', '加入或移除模組會改變房間代碼，其他裝置需重新加入。')}</p>{/if}
  </main>
</div>

<Sheet open={info !== null} onclose={() => (info = null)} label={info ? lt(info.name) : ''}>
  {#if info}
    <div class="sheet-body">
      <div class="sh"><img src={iconOf(info.id)} alt="" width="44" height="44" /><h2>{lt(info.name)}</h2></div>
      <p>{lt(info.long)}</p>
      <dl>
        <dt>{tx('Rules', '規則')}</dt><dd>{info.ref}</dd>
        <dt>{tx('Version', '版本')}</dt><dd class="mono">v{info.version}{info.label ? ` (${info.label})` : ''}</dd>
        <dt>{tx('In the app', 'App 內')}</dt><dd>{info.panel ? tx('Digital panel', '數位儀表') : tx('Reminder only: use the box component', '僅提醒：請用盒裝配件')}</dd>
      </dl>
      <p class="small muted">{tx('Our own summary. The rulebook always wins.', '我們自己的摘要，以規則書為準。')}</p>
    </div>
  {/if}
</Sheet>

<style>
  .chips { display: flex; gap: 6px; padding: 0 16px 8px; overflow-x: auto; }
  .chip { flex: none; min-height: 36px; padding: 0 14px; border-radius: 18px; border: 1.5px solid var(--line-2); background: #fff; color: var(--ink); font: 800 0.78rem var(--font); cursor: pointer; }
  .chip[aria-pressed='true'] { background: var(--ink); border-color: var(--ink); color: #fff; }
  .note { padding: 10px 12px; border-radius: 12px; background: #fff; box-shadow: inset 0 0 0 1.5px var(--line); font: 600 0.8rem/1.4 var(--font); }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 12px; }
  .mod { position: relative; overflow: hidden; min-height: 190px; border-radius: 18px; padding: 12px; color: #fff; display: flex; flex-direction: column; gap: 4px; box-shadow: 0 2px 6px #0002; }
  .mod.on { box-shadow: 0 0 0 3px var(--amber), 0 4px 12px #0003; }
  .ic { position: absolute; right: 10px; top: 10px; width: 52px; height: 52px; opacity: 0.35; }
  .grp { font: 800 0.6rem var(--font); letter-spacing: 0.12em; text-transform: uppercase; opacity: 0.9; }
  h2 { margin: 0; font: italic 900 1.25rem/1.05 var(--font); text-shadow: 0 1px 3px #0004; }
  .mod p { flex: 1; font: 600 0.75rem/1.3 var(--font); }
  .acts { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
  .i { width: 32px; height: 32px; border: 0; border-radius: 16px; background: #ffffff33; color: #fff; font-size: 1rem; cursor: pointer; }
  .badge { padding: 3px 7px; border-radius: 7px; background: #ffffff; color: var(--ink); font: 800 0.58rem var(--font); letter-spacing: 0.06em; }
  .tg { min-height: 32px; padding: 0 10px; border-radius: 9px; border: 0; background: #0006; color: #fff; font: 800 0.72rem var(--font); cursor: pointer; display: flex; align-items: center; text-decoration: none; }
  .tg[aria-pressed='true'] { background: #fff; color: var(--ink); }
  .sheet-body { display: flex; flex-direction: column; gap: 10px; padding: 0 16px 16px; }
  .sh { display: flex; align-items: center; gap: 10px; }
  .sh h2 { color: var(--title); text-shadow: none; }
  dl { display: grid; grid-template-columns: auto 1fr; gap: 4px 12px; margin: 0; font-size: 0.85rem; }
  dt { font-weight: 800; color: var(--muted); }
  dd { margin: 0; }
</style>
