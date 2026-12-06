<script lang="ts">
  /**
   * The real event behind a scenario: one freely licensed photo with its credit, then the facts in our own words.
   * Photos come from Wikimedia Commons (public domain / CC0 / CC BY / CC BY-SA) and always show author and licence.
   */
  import type { Story } from '../content/schema';
  import { lt, tx } from '../i18n/i18n.svelte';
  import Sheet from './Sheet.svelte';

  let { story, open, onclose }: { story: Story | undefined; open: boolean; onclose: () => void } = $props();
  let broken = $state(false);
  $effect(() => { void story?.id; broken = false; });
  const day = (d: string): string => new Date(`${d}T12:00:00Z`).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
</script>

<Sheet {open} {onclose} label={story?.flight ?? tx('Real story', '真實事件')}>
  {#if story}
    <div class="st">
      <span class="eyebrow">{tx('The real story behind this card', '這張卡背後的真實事件')}</span>
      <h2 class="title">{story.flight}</h2>
      <span class="when small muted">{day(story.date)} · {story.aircraft}</span>
      <figure>
        {#if !broken}<img src={story.photo.url} alt={lt(story.photo.subject)} loading="lazy" referrerpolicy="no-referrer" onerror={() => (broken = true)} />
        {:else}<div class="off small muted">{tx('Photo needs a connection', '需要網絡才能顯示相片')}</div>{/if}
        <figcaption class="small muted">{lt(story.photo.subject)} · <a href={story.photo.file} target="_blank" rel="noopener">{story.photo.author}, {story.photo.license}</a>, Wikimedia Commons</figcaption>
      </figure>
      <dl>
        <dt>{tx('Route', '航線')}</dt><dd>{story.route}</dd>
        <dt>{tx('Landed', '降落地點')}</dt><dd>{story.landed}</dd>
        <dt>{tx('Outcome', '結果')}</dt><dd>{lt(story.outcome)}</dd>
      </dl>
      <p>{lt(story.summary)}</p>
      <ul>{#each story.facts as f, i (i)}<li>{lt(f)}</li>{/each}</ul>
      <a class="btn btn-ghost" href={story.wikipedia} target="_blank" rel="noopener">{tx('Read more on Wikipedia ↗', '在 Wikipedia 閱讀更多 ↗')}</a>
    </div>
  {/if}
</Sheet>

<style>
  .st { display: flex; flex-direction: column; gap: 8px; padding: 0 0 8px; }
  .when { margin-top: -6px; }
  figure { margin: 4px 0; }
  figure img { display: block; width: 100%; aspect-ratio: 3 / 2; object-fit: cover; border-radius: 12px; background: #e9e3d4; }
  .off { display: grid; place-items: center; aspect-ratio: 3 / 2; border-radius: 12px; background: #e9e3d4; }
  figcaption { margin-top: 4px; }
  figcaption a { color: inherit; }
  dl { display: grid; grid-template-columns: auto 1fr; gap: 3px 10px; margin: 0; font-size: 0.86rem; }
  dt { font-weight: 800; color: var(--muted); }
  dd { margin: 0; }
  p { margin: 0; }
  ul { margin: 0; padding-left: 18px; display: flex; flex-direction: column; gap: 4px; font-size: 0.9rem; }
</style>
