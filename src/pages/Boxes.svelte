<script lang="ts">
  import { go, href } from '../app/router.svelte';
  import { catalog } from '../app/catalog.svelte';
  import { progress } from '../app/progress.svelte';
  import { BOXES, boxByKey } from '../data/boxes';
  import { iconOf } from '../data/modules';
  import { CARDS } from '../data/scenarios';
  import { lt, tx } from '../i18n/i18n.svelte';
  import PageHeader from '../components/PageHeader.svelte';
  import ModuleGrid from '../components/ModuleGrid.svelte';

  /** Empty = the index of boxes; otherwise one box's page. */
  let { key = '' }: { key?: string } = $props();
  const box = $derived(key ? boxByKey(key) : undefined);

  /** Open the catalogue on this box's filter. */
  function scenarios(b: string): void {
    catalog.box = b as typeof catalog.box;
    catalog.status = 'all'; catalog.q = ''; catalog.diff = 'all'; catalog.openId = null;
    go('scenarios');
  }
  const count = (b: string): number => CARDS.filter((c) => c.box === b).length;
  const doneIn = (b: string): number => CARDS.filter((c) => c.box === b && progress.done.includes(c.id)).length;
</script>

{#snippet tile(b: (typeof BOXES)[number], big: boolean)}
  <svelte:element this={big ? 'div' : 'a'} class="tile" class:big class:soon={!b.ready} href={big ? undefined : href(`box/${b.key}`)} style="background: {b.art}">
    <span class="tag">{b.ready ? lt(b.tag) : tx('COMING SOON', '即將推出')}</span>
    <img src={iconOf(b.icon)} alt="" width="84" height="84" class="ghost" />
    <span class="mn">{lt(b.name)}</span>
    <span class="ms">{lt(b.sub)}</span>
  </svelte:element>
{/snippet}

<div class="page">
  {#if !box}
    <PageHeader back="" title={tx('BOXES', '盒裝與變體')} sub={tx('Scenarios, modules, rules and print files for each', '各自的情境、模組、規則與列印檔')} />
    <main class="page-body">
      <div class="tiles">
        {#each BOXES as b (b.key)}{@render tile(b, false)}{/each}
      </div>
    </main>
  {:else}
    <PageHeader back="box" title={lt(box.name).toUpperCase()} sub={lt(box.tag)} />
    <main class="page-body">
      {@render tile(box, true)}
      {#if !box.ready}<p class="note">{tx('Coming soon in the app. Its rules and files are already linked below.', 'App 即將支援。規則與檔案已列在下方。')}</p>{/if}

      <h2 class="eyebrow">{tx('Scenarios', '情境')}</h2>
      <div class="list">
        {#each box.scenarios as s (s.box)}
          <button class="row" onclick={() => scenarios(s.box)}>
            <span class="rn"><b>{lt(s.name)}</b><span class="small muted">{count(s.box)} {tx('cards', '張卡')} · {doneIn(s.box)} {tx('accomplished', '已達成')}</span></span>
            <span class="chev" aria-hidden="true">›</span>
          </button>
        {:else}
          {#if box.empty}
            {@const ext = box.empty.href.startsWith('http')}
            <a class="row" href={ext ? box.empty.href : href(box.empty.href.slice(2))} target={ext ? '_blank' : undefined} rel={ext ? 'noopener' : undefined}>
              <span class="rn"><b>{lt(box.empty.name)}</b><span class="small muted">{lt(box.empty.desc)}</span></span>
              <span class="chev" aria-hidden="true">{ext ? '↗' : '›'}</span>
            </a>
          {/if}
        {/each}
      </div>

      {#if box.groups.length}
        <h2 class="eyebrow">{tx('Modules', '模組')}</h2>
        <ModuleGrid groups={box.groups} />
      {/if}

      {#each box.rules as sec, si (si)}
        <h2 class="eyebrow">{lt(sec.title)}</h2>
        <div class="list">
          {#each sec.items as it, ii (ii)}
            {#if it.href}
              {@const inApp = it.href.startsWith('#/')}
              <a class="row" href={inApp ? href(it.href.slice(2)) : it.href} target={inApp ? undefined : '_blank'} rel={inApp ? undefined : 'noopener'}>
                <span class="rn"><b>{lt(it.name)}</b><span class="small muted">{lt(it.desc)}</span></span>
                <span class="chev" aria-hidden="true">{inApp ? '›' : '↗'}</span>
              </a>
            {:else}
              <div class="row tip"><span class="rn"><b>{lt(it.name)}</b><span class="small muted">{lt(it.desc)}</span></span></div>
            {/if}
          {/each}
        </div>
      {/each}
      <p class="small muted">{tx('Files stay on their authors’ sites; we only link to them. Page links open the official PDF; our wording is a summary and the rulebook always wins.', '檔案留在作者網站，我們只提供連結。頁碼連結會開啟官方 PDF；此處文字只是摘要，以規則書為準。')}</p>
    </main>
  {/if}
</div>

<style>
  .tiles { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
  .tile { position: relative; overflow: hidden; height: 176px; border-radius: 18px; padding: 12px; color: #fff; text-decoration: none; display: flex; flex-direction: column; justify-content: flex-end; box-shadow: 0 2px 6px #0002; }
  .tile.big { height: 150px; }
  .tile.soon { filter: grayscale(0.85); }
  .tag { position: absolute; top: 10px; left: 10px; padding: 3px 8px; border-radius: 7px; background: #ffffff33; font: 800 0.62rem var(--font); letter-spacing: 0.1em; }
  .ghost { position: absolute; right: 12px; top: 12px; width: 64px; height: 64px; opacity: 0.35; }
  .mn { position: relative; font: italic 900 1.3rem/1 var(--font); text-shadow: 0 1px 3px #0004; }
  .ms { position: relative; font: 600 0.72rem var(--font); }
  .note { padding: 8px 10px; border-radius: 10px; background: #fbefc9; color: #7a5600; font: 700 0.78rem var(--font); }
  .row { width: 100%; display: flex; align-items: center; gap: 10px; padding: 12px; border: 0; background: none; text-align: left; color: var(--ink); text-decoration: none; font: inherit; cursor: pointer; }
  .row + .row { border-top: 1px solid var(--line); }
  .rn { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .tip { cursor: default; }
  .chev { font: 800 1.1rem var(--font); color: var(--muted); }
</style>
