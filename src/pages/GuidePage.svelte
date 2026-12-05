<script lang="ts">
  import TopBar from '../components/TopBar.svelte';
  import { getGuide } from '../content';
  import { lt, t } from '../i18n/i18n.svelte';

  let { id }: { id: string } = $props();
  const guide = $derived(getGuide(id));

  // Checklist ticks are per session only: a new game starts unticked.
  let ticked = $state<Record<string, boolean>>({});
  const whoClass: Record<string, string> = { pilot: 'pilot', copilot: 'copilot', app: 'app', both: '' };
</script>

<main class="page">
  {#if guide}
    <TopBar title={lt(guide.title)} />
    <p class="muted">{lt(guide.summary)}</p>
    {#each guide.sections as section, si}
      <section>
        <h2>{lt(section.title)}</h2>
        {#if section.intro}<p class="muted small">{lt(section.intro)}</p>{/if}
        <ol class="steps">
          {#each section.steps as step, i}
            {@const key = `${si}.${i}`}
            <li class="card step {whoClass[step.who ?? 'both']}" class:done={ticked[key]}>
              {#if guide.checklist}
                <label class="tick">
                  <input type="checkbox" bind:checked={ticked[key]} />
                  <span class="title">{lt(step.title)}</span>
                </label>
              {:else}
                <span class="title">{lt(step.title)}</span>
              {/if}
              <p>{lt(step.body)}</p>
              {#if step.ref}<p class="ref small">📖 {lt(step.ref)}</p>{/if}
            </li>
          {/each}
        </ol>
        {#each section.links as link}
          <a class="card link" href={link.url} target="_blank" rel="noopener">
            <span class="title">{lt(link.label)} ↗</span>
            {#if link.note}<span class="muted small">{lt(link.note)}</span>{/if}
          </a>
        {/each}
      </section>
    {/each}
    <p class="muted small foot">{t('app.disclaimer')}</p>
  {:else}
    <TopBar title="404" />
  {/if}
</main>

<style>
  section { margin-top: 20px; }
  .steps { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 10px; }
  .step { border-left: 4px solid var(--line); }
  .step.pilot { border-left-color: var(--pilot); }
  .step.copilot { border-left-color: var(--copilot); }
  .step.app { border-left-color: var(--green); }
  .step.done { opacity: 0.55; }
  .step p { margin: 6px 0 0; }
  .title { font-weight: 700; }
  .tick { display: flex; gap: 10px; align-items: center; min-height: var(--tap); cursor: pointer; }
  .tick input { width: 24px; height: 24px; accent-color: var(--green); }
  .ref { color: var(--cyan); }
  .link { display: flex; flex-direction: column; gap: 2px; margin-top: 10px; text-decoration: none; color: var(--text); }
  .foot { margin-top: 28px; }
</style>
