<script lang="ts">
  import { activeModules, flight, lockedModules, toggleExtra } from '../app/flight.svelte';
  import { go } from '../app/router.svelte';
  import { GROUPS, MODULES, iconOf, type ModuleDef, type ModuleGroup } from '../data/modules';
  import { lt, tx } from '../i18n/i18n.svelte';
  import Sheet from './Sheet.svelte';

  /** Module cards for some groups (a box page): open the panel or the rules sheet; switch extras on during a flight. */
  let { groups }: { groups: ModuleGroup[] } = $props();
  let info = $state<ModuleDef | null>(null);

  const active = $derived(activeModules());
  const locked = $derived(lockedModules(flight.setup));
  function openModule(m: ModuleDef): void {
    if (m.page && m.group === 'official') go(m.page);
    else info = m;
  }
  const list = $derived(MODULES.filter((m) => groups.includes(m.group)));
  const groupOf = (g: ModuleGroup) => GROUPS.find((x) => x.id === g)!;
</script>

<div class="grid">
  {#each list as m (m.id)}
    {@const on = active.includes(m.id)}
    {@const fixed = locked.includes(m.id)}
    {@const soon = m.group !== 'official'}
    <article class="mod" class:on class:soon style="background: {groupOf(m.group).art}">
      <button class="hit" onclick={() => openModule(m)} aria-label={tx(`Open ${lt(m.name)}`, `開啟${lt(m.name)}`)}></button>
      <img src={iconOf(m.id)} alt="" width="64" height="64" class="ic" />
      <span class="grp">{lt(groupOf(m.group).name)}{m.label ? ` · ${m.label}` : ''}</span>
      <h2>{lt(m.name)}</h2>
      <p>{lt(m.short)}</p>
      <div class="acts">
        <button class="i" onclick={() => (info = m)} aria-label={tx(`About ${lt(m.name)}`, `關於${lt(m.name)}`)}><svg viewBox="0 0 20 20" width="1em" height="1em" aria-hidden="true"><circle cx="10" cy="10" r="8.6" fill="none" stroke="currentColor" stroke-width="1.6" /><circle cx="10" cy="6" r="1.3" fill="currentColor" /><rect x="9.1" y="8.6" width="1.8" height="6.4" rx="0.9" fill="currentColor" /></svg></button>
        {#if soon}<span class="badge soonb">{tx('COMING SOON', '即將推出')}</span>{:else if on}<span class="badge">{fixed ? tx('ON THE CARD', '卡片指定') : tx('ADDED', '已加入')}</span>{/if}
        {#if flight.setup && !fixed && !soon}
          <button class="sw" role="switch" aria-checked={on} aria-label={tx(`${lt(m.name)} on this flight`, `本航班${lt(m.name)}`)} onclick={() => toggleExtra(m.id)}><span></span></button>
        {/if}
      </div>
    </article>
  {/each}
</div>

<Sheet open={info !== null} onclose={() => (info = null)} label={info ? lt(info.name) : ''}>
  {#if info}
    <div class="sheet-body">
      <div class="sh"><img src={iconOf(info.id)} alt="" width="44" height="44" /><h2>{lt(info.name)}</h2></div>
      <p>{lt(info.long)}</p>
      <dl>
        <dt>{tx('Rules', '規則')}</dt><dd>{info.ref}</dd>
        <dt>{tx('Version', '版本')}</dt><dd class="mono">v{info.version}{info.label ? ` (${info.label})` : ''}</dd>
        <dt>{tx('In the app', 'App 內')}</dt><dd>{info.boardFirst ? tx('Printed version recommended; a digital panel is optional', '建議使用實體版本；數位儀表可選') : info.panel ? tx('Digital panel', '數位儀表') : tx('Reminder only: use the box component', '僅提醒：請用盒裝配件')}</dd>
      </dl>
      <p class="small muted">{tx('Our own summary. The rulebook always wins.', '我們自己的摘要，以規則書為準。')}</p>
    </div>
  {/if}
</Sheet>

<style>
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 12px; }
  .mod { position: relative; overflow: hidden; min-height: 190px; border-radius: 18px; padding: 12px; color: #fff; display: flex; flex-direction: column; gap: 4px; box-shadow: 0 2px 6px #0002; }
  .hit { position: absolute; inset: 0; border: 0; background: none; cursor: pointer; border-radius: inherit; }
  .hit:focus-visible { outline: 3px solid var(--amber); }
  .mod > :not(.hit) { position: relative; pointer-events: none; }
  .mod .acts, .mod .acts * { pointer-events: auto; }
  .mod > .ic { position: absolute; }
  .mod h2, .mod p { padding-right: 56px; }
  .acts { margin-top: auto; }
  .sw { margin-left: auto; flex: none; width: 46px; height: 28px; border-radius: 14px; border: 0; padding: 3px; background: #0005; cursor: pointer; display: flex; }
  .sw span { width: 22px; height: 22px; border-radius: 11px; background: #fff; transition: transform .2s; }
  .sw[aria-checked='true'] { background: var(--amber); }
  .sw[aria-checked='true'] span { transform: translateX(18px); }
  .mod.soon { filter: grayscale(1); opacity: 0.55; }
  .soonb { background: #0006; color: #fff; }
  .mod.on { box-shadow: 0 0 0 3px var(--amber), 0 4px 12px #0003; }
  .ic { position: absolute; right: 10px; top: 10px; width: 52px; height: 52px; opacity: 0.35; }
  .grp { font: 800 0.6rem var(--font); letter-spacing: 0.12em; text-transform: uppercase; opacity: 0.9; }
  h2 { margin: 0; font: italic 900 1.25rem/1.05 var(--font); text-shadow: 0 1px 3px #0004; }
  .mod p { flex: 1; font: 600 0.75rem/1.3 var(--font); }
  .acts { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; }
  .i { width: 32px; height: 32px; border: 0; border-radius: 16px; background: #ffffff33; color: #fff; font-size: 1.25rem; cursor: pointer; display: grid; place-items: center; padding: 0; }
  .badge { padding: 3px 7px; border-radius: 7px; background: #ffffff; color: var(--ink); font: 800 0.58rem var(--font); letter-spacing: 0.06em; }
  .sheet-body { display: flex; flex-direction: column; gap: 10px; padding: 0 16px 16px; }
  .sh { display: flex; align-items: center; gap: 10px; }
  .sh h2 { color: var(--title); text-shadow: none; }
  dl { display: grid; grid-template-columns: auto 1fr; gap: 4px 12px; margin: 0; font-size: 0.85rem; }
  dt { font-weight: 800; color: var(--muted); }
  dd { margin: 0; }
</style>
