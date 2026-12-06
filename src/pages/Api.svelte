<script lang="ts">
  /**
   * The Sync API standard for fan developers. One source: the page renders docs/api/README.md,
   * the same file the GitHub repo shows, so the two never differ.
   */
  import { onMount } from 'svelte';
  import doc from '../../docs/api/README.md?raw';
  import { REPO } from '../data/links';
  import { tx } from '../i18n/i18n.svelte';
  import PageHeader from '../components/PageHeader.svelte';

  let html = $state('');
  const DOCS = `${REPO}/tree/main/docs/api`;
  const SPEC = `${REPO}/blob/main/docs/api/openapi.json`;

  onMount(async () => {
    const { marked } = await import('marked');
    // Drop the H1 (the page header has the title); relative links point at the repo copy.
    const body = doc.replace(/^# .*\n/, '').replace(/\]\((?!https?:|#)([^)]+)\)/g, `](${DOCS}/$1)`)
      .replace(/\]\(#([^)]+)\)/g, `](${DOCS}/README.md#$1)`);
    html = await marked.parse(body, { gfm: true });
    // Outside links open in a new tab (the app uses hash routes).
    html = html.replace(/<a href="http/g, '<a target="_blank" rel="noopener" href="http');
  });
</script>

<div class="page wide">
  <PageHeader back="" title={tx('SYNC API', '同步 API')} sub={tx('Standard v1 for fan modules and self-hosted servers', '粉絲模組與自架伺服器的 v1 標準')} />
  <main class="page-body">
    <div class="links">
      <a class="btn" href={DOCS} target="_blank" rel="noopener">{tx('Docs on GitHub', 'GitHub 上的文件')} ↗</a>
      <a class="btn" href={SPEC} target="_blank" rel="noopener">OpenAPI ↗</a>
    </div>
    <p class="small muted">{tx('The developer guide is in English.', '開發者文件為英文。')}</p>
    <article class="md">{@html html}</article>
  </main>
</div>

<style>
  .links { display: flex; flex-wrap: wrap; gap: 8px; }
  .links .btn { min-height: 44px; background: #fff; color: var(--accent); box-shadow: inset 0 0 0 1.5px var(--line-2); text-decoration: none; }
  .md { font: 400 0.92rem/1.55 var(--font); color: var(--ink); overflow-wrap: anywhere; }
  .md :global(h2) { font: 900 1.15rem var(--font); margin: 22px 0 8px; padding-top: 14px; border-top: 1px solid var(--line); }
  .md :global(h3) { font: 800 1rem var(--font); margin: 16px 0 6px; }
  .md :global(p), .md :global(ul) { margin: 6px 0; }
  .md :global(ul) { padding-left: 20px; }
  .md :global(hr) { display: none; }
  .md :global(a) { color: var(--accent); }
  .md :global(code) { font: 600 0.82em var(--mono); background: #f1ece0; padding: 1px 5px; border-radius: 5px; }
  .md :global(pre) { background: #0e1420; color: #dce6f0; padding: 12px; border-radius: 12px; overflow-x: auto; }
  .md :global(pre code) { background: none; padding: 0; color: inherit; font-size: 0.78rem; line-height: 1.5; }
  .md :global(table) { overflow-wrap: normal; display: block; overflow-x: auto; border-collapse: collapse; font-size: 0.82rem; margin: 8px 0; }
  .md :global(th), .md :global(td) { text-align: left; vertical-align: top; padding: 6px 8px; border-bottom: 1px solid var(--line); }
  .md :global(td code) { white-space: nowrap; }
  .md :global(td) { min-width: 64px; }
  .md :global(th) { font-weight: 800; background: #f6f2e7; white-space: nowrap; }
  @media (min-width: 760px) {
    .page-body { padding: 8px 32px 32px; }
    .md { font-size: 0.98rem; }
    .md :global(table) { display: table; width: 100%; }
    .md :global(pre code) { font-size: 0.85rem; }
  }
</style>
