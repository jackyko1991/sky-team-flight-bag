<script lang="ts">
  import { route } from './app/router.svelte';
  import Menu from './components/Menu.svelte';
  import PwaToast from './components/PwaToast.svelte';
  import Home from './pages/Home.svelte';
  import NewFlight from './pages/NewFlight.svelte';
  import Boarding from './pages/Boarding.svelte';
  import Join from './pages/Join.svelte';
  import Panel from './pages/Panel.svelte';
  import Modules from './pages/Modules.svelte';
  import Scenarios from './pages/Scenarios.svelte';
  import Kerosene from './pages/Kerosene.svelte';
  import Wind from './pages/Wind.svelte';
  import Realtime from './pages/Realtime.svelte';
  import Rules from './pages/Rules.svelte';
  import Solo from './pages/Solo.svelte';
  import Settings from './pages/Settings.svelte';

  const page = $derived(route.parts[0] ?? '');
</script>

{#if page === 'new'}
  <NewFlight preset={route.parts[1] ?? ''} />
{:else if page === 'boarding'}
  <Boarding />
{:else if page === 'join'}
  <Join code={route.parts[1] ?? ''} />
{:else if page === 'panel'}
  <Panel />
{:else if page === 'modules'}
  <Modules />
{:else if page === 'scenarios'}
  <Scenarios />
{:else if page === 'kerosene'}
  <Kerosene />
{:else if page === 'wind'}
  <Wind />
{:else if page === 'realtime'}
  <Realtime />
{:else if page === 'rules'}
  <Rules tab={route.parts[1] ?? 'official'} />
{:else if page === 'solo'}
  <Solo />
{:else if page === 'settings'}
  <Settings />
{:else}
  <Home />
{/if}

<Menu />
<PwaToast />
