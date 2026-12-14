<script lang="ts">
  import { go, route } from './app/router.svelte';
  import Menu from './components/Menu.svelte';
  import RoomModal from './components/RoomModal.svelte';
  import PwaToast from './components/PwaToast.svelte';
  import Home from './pages/Home.svelte';
  import PreFlight from './pages/PreFlight.svelte';
  import Join from './pages/Join.svelte';
  import Panel from './pages/Panel.svelte';
  import Tracks from './pages/Tracks.svelte';
  import { settings } from './app/settings.svelte';
  import Boxes from './pages/Boxes.svelte';
  import Scenarios from './pages/Scenarios.svelte';
  import Kerosene from './pages/Kerosene.svelte';
  import Wind from './pages/Wind.svelte';
  import Realtime from './pages/Realtime.svelte';
  import Settings from './pages/Settings.svelte';
  import Api from './pages/Api.svelte';

  const page = $derived(route.parts[0] ?? '');
  // Old Boarding links: the room is a modal over the panel now.
  $effect(() => { if (page === 'boarding') go('panel', { room: true }); });
  // #/tracks and #/cockpit open that view and make it this device's choice for #/panel.
  $effect(() => { if (page === 'tracks' || page === 'cockpit') settings.panelView = page; });
  const cockpit = $derived(page === 'cockpit' || (page !== 'tracks' && settings.panelView === 'cockpit'));
</script>

{#if page === 'new' && route.parts[1]}
  <PreFlight id={route.parts[1]} />
{:else if page === 'new'}
  <Scenarios initial="todo" />
{:else if page === 'boarding'}
  <!-- Old Boarding links: the room is a modal now. -->
  {#if cockpit}<Panel />{:else}<Tracks />{/if}
{:else if page === 'join'}
  <Join code={route.parts[1] ?? ''} />
{:else if page === 'panel' || page === 'tracks' || page === 'cockpit'}
  {#if cockpit}<Panel />{:else}<Tracks />{/if}
{:else if page === 'box' || page === 'modules'}
  <Boxes key={page === 'box' ? route.parts[1] ?? '' : ''} />
{:else if page === 'scenarios'}
  <Scenarios />
{:else if page === 'kerosene'}
  <Kerosene />
{:else if page === 'wind'}
  <Wind />
{:else if page === 'realtime'}
  <Realtime />
{:else if page === 'rules'}
  <!-- Old Rules links: everything now lives on the box pages. -->
  <Boxes key="" />
{:else if page === 'settings'}
  <Settings />
{:else if page === 'api'}
  <Api />
{:else}
  <Home />
{/if}

<Menu />
<RoomModal />
<PwaToast />
