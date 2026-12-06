<script lang="ts">
  import { settings } from '../app/settings.svelte';
  import { applyKeepAwakeSetting } from '../app/wakeLock.svelte';
  import { flight } from '../app/flight.svelte';
  import { route } from '../app/router.svelte';
  import { MODULES } from '../data/modules';
  import { REPO_URL } from '../app/links';
  import { OFFICIAL_SYNC } from '../app/sync.svelte';
  import { checkHealth, normalizeServer, type HealthResult, type SyncMode } from '../app/sync-core';
  import { tx } from '../i18n/i18n.svelte';
  import PageHeader from '../components/PageHeader.svelte';

  type BoolKey = 'keepAwake' | 'confirmEnd' | 'sound' | 'vibration' | 'touchLock';
  const homebrew = MODULES.filter((m) => m.group === 'homebrew');
  const version = __APP_VERSION__;
  let confirmReset = $state(false);

  /* Sync server: Official (VITE_SYNC_URL) / Custom / Off. Without an official server, Official acts as Off. */
  const syncMode = $derived<SyncMode>(settings.syncMode === 'official' && !OFFICIAL_SYNC ? 'off' : settings.syncMode);
  let urlTyped = $state(settings.syncUrl);
  let health = $state<HealthResult | 'checking' | null>(null);
  const customServer = $derived(normalizeServer(settings.syncUrl));
  $effect(() => {
    const server = syncMode === 'custom' ? customServer : null;
    health = null;
    if (!server) return;
    let gone = false;
    health = 'checking';
    const t = setTimeout(() => { void checkHealth(fetch, server).then((h) => { if (!gone) health = h; }); }, 400);
    return () => { gone = true; clearTimeout(t); };
  });
  function setUrl(): void {
    settings.syncUrl = normalizeServer(urlTyped) ?? urlTyped.trim();
    urlTyped = settings.syncUrl;
  }

  $effect(() => {
    if (route.parts[1] === 'about') document.getElementById('about')?.scrollIntoView();
  });

  function toggle(k: BoolKey): void {
    settings[k] = !settings[k];
    if (k === 'keepAwake') applyKeepAwakeSetting(settings.keepAwake);
  }

  function exportLog(): void {
    const blob = new Blob([JSON.stringify({ format: 'flightbag/1', kind: 'save', flight: $state.snapshot(flight), settings: $state.snapshot(settings) }, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'flight-bag-save.flightbag.json';
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function reset(): void {
    if (!confirmReset) { confirmReset = true; return; }
    localStorage.clear();
    location.hash = '';
    location.reload();
  }
</script>

{#snippet sw(k: BoolKey, name: string, desc: string)}
  <div class="row">
    <span class="lbl"><b>{name}</b><span class="muted small">{desc}</span></span>
    <button role="switch" aria-checked={settings[k]} aria-label={name} class="switch" onclick={() => toggle(k)}><span></span></button>
  </div>
{/snippet}

<div class="page">
  <PageHeader title={tx('SETTINGS', '設定')} />
  <main class="page-body">
    <section>
      <h2 class="eyebrow">{tx('At the table', '桌邊')}</h2>
      <div class="list">
        {@render sw('keepAwake', tx('Keep screen on', '保持螢幕常亮'), tx('While a flight panel or module is open', '開著飛行儀表或模組時'))}
        {@render sw('confirmEnd', tx('Ask before ending a round', '結束回合前確認'), tx('END RND asks “End round?” so a stray tap doesn’t count', 'END RND 會先問「結束回合？」，避免誤觸'))}
        {@render sw('sound', tx('Sounds', '音效'), tx('Radio chatter, alarms, gear clunk', '無線電、警報、起落架聲'))}
        {@render sw('vibration', tx('Vibration', '震動'), tx('On warnings and button presses', '警告及按鍵時'))}
      </div>
    </section>

    <section>
      <h2 class="eyebrow">{tx('Dice', '骰子')}</h2>
      <div class="list">
        <div class="row">
          <span class="lbl"><b>{tx('Dice input', '骰子輸入')}</b><span class="muted small">{tx('How you tell the app a die value', '如何輸入骰子點數')}</span></span>
          <div class="seg dark" role="group" aria-label={tx('Dice input', '骰子輸入')}>
            <button aria-pressed={settings.dice === 'buttons'} onclick={() => (settings.dice = 'buttons')}>{tx('Buttons', '按鈕')}</button>
            <button aria-pressed={settings.dice === 'slots'} onclick={() => (settings.dice = 'slots')}>{tx('On-screen', '螢幕骰格')}</button>
          </div>
        </div>
        {#if settings.dice === 'slots'}
          <div class="row">
            <span class="lbl"><b>{tx('Dice slot size', '骰格大小')}</b><span class="muted small">{tx('Set a real die on the square; match it to the die', '把真骰子放在方格上，調到一樣大')}</span></span>
            <div class="size">
              <div class="seg stepper" role="group" aria-label={tx('Dice slot size', '骰格大小')}>
                <button aria-label={tx('Smaller', '縮小')} onclick={() => (settings.dieMm = Math.max(12, settings.dieMm - 1))}>−</button>
                <span class="mono">{settings.dieMm} mm</span>
                <button aria-label={tx('Larger', '放大')} onclick={() => (settings.dieMm = Math.min(22, settings.dieMm + 1))}>+</button>
              </div>
              <span class="box" aria-hidden="true"><span class="die" style="width: {settings.dieMm}mm; height: {settings.dieMm}mm">DIE</span></span>
            </div>
          </div>
        {/if}
        {@render sw('touchLock', tx('Touch lock on slots', '骰格觸控鎖'), tx('A die resting on the glass isn’t a tap', '放在螢幕上的骰子不算點擊'))}
      </div>
    </section>

    <section>
      <h2 class="eyebrow">{tx('Display', '顯示')}</h2>
      <div class="list">
        <div class="row">
          <span class="lbl"><b>{tx('Text size', '文字大小')}</b><span class="muted small">{tx('Pages only; panels keep cockpit sizes', '只影響頁面；儀表維持原尺寸')}</span></span>
          <div class="seg dark" role="group" aria-label={tx('Text size', '文字大小')}>
            {#each [['s', 'S'], ['m', 'M'], ['l', 'L']] as [v, l] (v)}
              <button aria-pressed={settings.text === v} onclick={() => (settings.text = v as 's' | 'm' | 'l')}>{l}</button>
            {/each}
          </div>
        </div>
      </div>
    </section>

    <section>
      <h2 class="eyebrow">{tx('Sync server', '同步伺服器')}</h2>
      <div class="list">
        <div class="row">
          <span class="lbl"><b>{tx('Live sync', '即時同步')}</b><span class="muted small">{tx('Keeps the devices at the table in step. Off: no network use.', '讓桌邊各裝置保持同步。關閉：完全不連網。')}</span></span>
          <div class="seg dark" role="group" aria-label={tx('Sync server', '同步伺服器')}>
            <button aria-pressed={syncMode === 'official'} disabled={!OFFICIAL_SYNC} title={OFFICIAL_SYNC ? '' : tx('This build has no official server', '此版本沒有官方伺服器')} onclick={() => (settings.syncMode = 'official')}>{tx('Official', '官方')}</button>
            <button aria-pressed={syncMode === 'custom'} onclick={() => (settings.syncMode = 'custom')}>{tx('Custom', '自訂')}</button>
            <button aria-pressed={syncMode === 'off'} onclick={() => (settings.syncMode = 'off')}>{tx('Off', '關閉')}</button>
          </div>
        </div>
        {#if syncMode === 'custom'}
          <div class="row col">
            <label class="lbl" for="syncurl"><b>{tx('Server URL', '伺服器網址')}</b><span class="muted small">{tx('Your own Flight Bag sync server (HTTPS)', '你自架的 Flight Bag 同步伺服器（HTTPS）')}</span></label>
            <input id="syncurl" class="url mono" type="url" bind:value={urlTyped} onchange={setUrl} onblur={setUrl} placeholder="https://your.host" autocomplete="off" autocapitalize="off" spellcheck="false" inputmode="url" />
            <span class="health small" data-h={typeof health === 'object' && health ? health.kind : health ?? 'none'} role="status">
              {#if !settings.syncUrl}{tx('Enter the server address', '請輸入伺服器網址')}
              {:else if !customServer}{tx('That isn’t a web address', '這不是有效的網址')}
              {:else if health === 'checking'}{tx('Checking…', '檢查中…')}
              {:else if health?.kind === 'ok'}{tx('Connected', '已連線')} · v{health.version}
              {:else if health?.kind === 'incompatible'}{tx('Incompatible API: this app needs a v1 server', 'API 不相容：此 App 需要 v1 伺服器')}
              {:else if health?.kind === 'unreachable'}{tx('Unreachable', '無法連線')}{/if}
            </span>
          </div>
        {/if}
      </div>
    </section>

    <section>
      <h2 class="eyebrow">{tx('Modules & rules', '模組與規則')}</h2>
      <div class="list">
        <div class="row"><span class="lbl"><b>{tx('Rules data', '規則資料')}</b><span class="muted small">{tx('Used by the room code match check', '加入航班時用來比對')}</span></span><span class="val mono">v{MODULES.length}.{version}</span></div>
        {#each homebrew as m (m.id)}
          <div class="row"><span class="lbl"><b>{tx('Homebrew', '自製')} · {m.name.en}</b><span class="muted small">{tx('Play-test rules', '測試中規則')}</span></span><span class="val mono hb">{m.label}</span></div>
        {/each}
      </div>
    </section>

    <section>
      <h2 class="eyebrow">{tx('Saved data', '儲存資料')}</h2>
      <div class="list">
        <div class="row"><span class="lbl"><b>{tx('Export save', '匯出存檔')}</b><span class="muted small">{tx('Current flight and settings as a file', '目前航班及設定存成檔案')}</span></span><button class="act" onclick={exportLog}>{tx('Export', '匯出')}</button></div>
        <div class="row"><span class="lbl"><b>{tx('Reset the app', '重設 App')}</b><span class="muted small">{tx('Clears the flight and settings on this device', '清除此裝置上的航班和設定')}</span></span><button class="act red" onclick={reset}>{confirmReset ? tx('Tap again', '再按一次') : tx('Reset', '重設')}</button></div>
      </div>
    </section>

    <section id="about">
      <h2 class="eyebrow">{tx('About', '關於')}</h2>
      <div class="list">
        <div class="row"><span class="lbl"><b>Flight Bag</b><span class="muted small">{tx('Open source · MIT code, CC BY-SA content', '開源 · 程式 MIT，內容 CC BY-SA')}</span></span><span class="val mono">{version}</span></div>
        {#if REPO_URL}<a class="row link" href={REPO_URL} target="_blank" rel="noopener"><span class="lbl"><b>{tx('Source code', '原始碼')}</b><span class="muted small">GitHub</span></span><span class="val">↗</span></a>{/if}
        <a class="row link" href="https://www.scorpionmasque.com/en/skyteam" target="_blank" rel="noopener"><span class="lbl"><b>Sky Team</b><span class="muted small">Luc Rémond · Le Scorpion Masqué</span></span><span class="val">↗</span></a>
        <a class="row link" href="https://guthrieallen.itch.io/clear-skies" target="_blank" rel="noopener"><span class="lbl"><b>Clear Skies</b><span class="muted small">{tx('Guthrie Allen · support the author', 'Guthrie Allen · 支持作者')}</span></span><span class="val">↗</span></a>
        <div class="row"><span class="lbl"><b>{tx('Solo variant', '單人變體')}</b><span class="muted small">Sylvain Couture · v1.0</span></span></div>
      </div>
    </section>
    <p class="small muted">{tx('Flight Bag is an unofficial fan project and needs a copy of the game. Settings stay on this device.', 'Flight Bag 是非官方粉絲專案，需要實體遊戲。設定只存在此裝置。')}</p>
  </main>
</div>

<style>
  section { display: flex; flex-direction: column; gap: 6px; }
  .row { display: flex; align-items: center; gap: 12px; padding: 8px 12px; min-height: 52px; color: var(--ink); text-decoration: none; }
  .lbl { flex: 1; min-width: 0; display: flex; flex-direction: column; font-size: 0.88rem; }
  .switch { flex: none; width: 50px; height: 30px; border-radius: 15px; border: 0; padding: 3px; background: #cfc7b3; cursor: pointer; display: flex; transition: background .2s; }
  .switch span { width: 24px; height: 24px; border-radius: 12px; background: #fff; box-shadow: 0 1px 3px #0004; transition: transform .2s; }
  .switch[aria-checked='true'] { background: var(--accent); }
  .switch[aria-checked='true'] span { transform: translateX(20px); }
  .seg { flex: none; }
  .seg button { flex: none; }
  .size { display: flex; align-items: center; gap: 8px; flex: none; }
  .stepper { align-items: center; }
  .stepper button { width: 30px; background: #fff; }
  .stepper span { min-width: 50px; text-align: center; font-size: 0.78rem; }
  .box { width: 96px; height: 96px; display: flex; align-items: center; justify-content: center; }
  .die { border-radius: 22%; background: linear-gradient(135deg, var(--accent) 0 50%, var(--orange) 50% 100%); box-shadow: inset 0 0 0 2px #fff6, 0 1px 3px #0003; display: flex; align-items: center; justify-content: center; font: 700 0.7rem var(--mono); color: #fff; }
  .val { flex: none; font: 700 0.8rem var(--mono); }
  .hb { color: #e07a1a; }
  .act { flex: none; height: 34px; padding: 0 12px; border-radius: 10px; border: 1.5px solid var(--accent); background: transparent; color: var(--accent); font: 800 0.75rem var(--font); cursor: pointer; }
  .act.red { border-color: var(--red); color: var(--red); }
  .col { flex-direction: column; align-items: stretch; gap: 6px; }
  .url { height: 44px; border-radius: 12px; border: 1.5px solid var(--line-2); background: #fff; padding: 0 12px; font: 600 0.9rem var(--mono); color: var(--ink); }
  .url:focus { outline: 3px solid var(--amber); }
  .health { font-weight: 700; color: var(--muted); }
  .health[data-h='ok'] { color: #2c8a3a; }
  .health[data-h='incompatible'], .health[data-h='unreachable'] { color: var(--red); }
  .seg button:disabled { opacity: 0.4; cursor: not-allowed; }
</style>
