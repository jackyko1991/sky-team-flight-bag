<script lang="ts">
  import { route } from './app/router.svelte';
  import Home from './pages/Home.svelte';
  import NewFlight from './pages/NewFlight.svelte';
  import Join from './pages/Join.svelte';
  import Console from './pages/Console.svelte';
  import Seat from './pages/Seat.svelte';
  import Info from './pages/Info.svelte';
  import GuidePage from './pages/GuidePage.svelte';
  import Settings from './pages/Settings.svelte';
  import About from './pages/About.svelte';
  import PwaToast from './components/PwaToast.svelte';

  const page = $derived(route.parts[0] ?? '');
</script>

{#if page === 'console'}
  <Console />
{:else if page === 'new'}
  <NewFlight />
{:else if page === 'join'}
  <Join code={route.parts[1]} />
{:else if page === 'pilot' || page === 'copilot'}
  <Seat seat={page} />
{:else if page === 'info'}
  <Info />
{:else if page === 'guide'}
  <GuidePage id={route.parts[1] ?? ''} />
{:else if page === 'settings'}
  <Settings />
{:else if page === 'about'}
  <About />
{:else}
  <Home />
{/if}

<PwaToast />
