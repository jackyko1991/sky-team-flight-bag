<script lang="ts">
  import TopBar from '../components/TopBar.svelte';
  import { href } from '../app/router.svelte';
  import { joinFlight, type JoinResult } from '../app/flight.svelte';
  import { t } from '../i18n/i18n.svelte';

  let { code: initial }: { code?: string } = $props();

  // svelte-ignore state_referenced_locally
  let code = $state(initial ?? '');
  let result = $state<JoinResult | null>(null);
  let joinedCode = $state('');

  function submit(e?: Event) {
    e?.preventDefault();
    result = joinFlight(code);
    if (result === 'ok') joinedCode = code.trim().toUpperCase();
  }

  // Opened from a QR code: join straight away.
  // svelte-ignore state_referenced_locally
  if (initial) submit();
</script>

<main class="page">
  <TopBar title={t('join.title')} />

  {#if result !== 'ok'}
    <form class="stack" onsubmit={submit}>
      <label for="code" class="muted">{t('join.hint')}</label>
      <input
        id="code"
        class="code mono"
        bind:value={code}
        autocomplete="off"
        autocapitalize="characters"
        spellcheck="false"
        maxlength="64"
        placeholder="K7M2Q9"
      />
      {#if result === 'invalid'}<p class="c-red">{t('join.invalid')}</p>{/if}
      {#if result === 'unknown'}<p class="c-amber">{t('join.unknown')}</p>{/if}
      <button class="btn-primary" type="submit" disabled={code.trim().length < 6}>{t('join.go')}</button>
    </form>
  {:else}
    <section class="stack">
      <p class="c-green">{t('join.joined', { code: joinedCode.length > 8 ? joinedCode.slice(0, 8) + '…' : joinedCode })}</p>
      <h2>{t('join.pickRole')}</h2>
      <a class="btn role pilot" href={href('pilot')}>{t('home.pilot')}</a>
      <a class="btn role copilot" href={href('copilot')}>{t('home.copilot')}</a>
      <a class="btn role" href={href('info')}>{t('home.info')}</a>
      <a class="btn role" href={href('console')}>{t('home.console')}</a>
    </section>
  {/if}
</main>

<style>
  .code {
    font-size: 2rem; letter-spacing: 0.2em; text-align: center; text-transform: uppercase;
    background: var(--panel); color: var(--green); border: 1px solid var(--line); border-radius: var(--radius); padding: 10px;
  }
  .code:focus { outline: 2px solid var(--cyan); }
  .role { min-height: 56px; font-size: 1.1rem; justify-content: flex-start; border-left-width: 5px; }
  .pilot { border-left-color: var(--pilot); }
  .copilot { border-left-color: var(--copilot); }
</style>
