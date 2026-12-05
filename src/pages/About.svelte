<script lang="ts">
  import TopBar from '../components/TopBar.svelte';
  import { t } from '../i18n/i18n.svelte';

  import { REPO_URL } from '../app/links';

  const version = __APP_VERSION__;
</script>

<main class="page">
  <TopBar title={t('about.title')} />
  <section class="card stack">
    <p>{t('about.body')}</p>
    <p>{t('app.disclaimer')}</p>
    {#if REPO_URL}<p><a href={REPO_URL} target="_blank" rel="noopener">{t('about.contribute')} ↗</a></p>{/if}
  </section>
  <h2>{t('about.credits')}</h2>
  <section class="card stack">
    <p>{t('about.skyteam')} <a href="https://www.scorpionmasque.com/Skyteam/" target="_blank" rel="noopener">scorpionmasque.com</a></p>
    <p>{t('about.clearSkies')} <a href="https://guthrieallen.itch.io/clear-skies" target="_blank" rel="noopener">{t('about.support')} ↗</a></p>
    <p class="small muted">{t('about.font')}</p>
  </section>
  <p class="small muted ver">{t('about.version')} <span class="mono">{version}</span></p>
</main>

<style>
  h2 { margin-top: 22px; }
  .ver { margin-top: 20px; }
</style>
