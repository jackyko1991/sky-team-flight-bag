<script lang="ts">
  import { href } from '../app/router.svelte';
  import { REPO_URL } from '../app/links';
  import { tx } from '../i18n/i18n.svelte';
  import PageHeader from '../components/PageHeader.svelte';

  let { tab = 'official' }: { tab?: string } = $props();

  const R1 = 'https://www.scorpionmasque.com/sites/scorpionmasque.com/files/st_rules01_en_06jun2023.pdf';
  const R2 = 'https://www.scorpionmasque.com/sites/scorpionmasque.com/files/st_rules02_en_06jun2023.pdf';
  const TB = 'https://www.scorpionmasque.com/sites/scorpionmasque.com/files/st-ex_rules_en_21aug2024.pdf';
  const PP = 'https://www.scorpionmasque.com/Skyteam/documents/ST_Print%26Play_EN.pdf';
  const RTP = 'https://www.scorpionmasque.com/Skyteam/documents/ST_ReadyToPlay_EN.pdf';
  const SITE = 'https://www.scorpionmasque.com/Skyteam/';
  const CS = 'https://guthrieallen.itch.io/clear-skies';
  /** Sylvain Couture's solo variant: the file page on BoardGameGeek. */
  const SOLO = 'https://boardgamegeek.com/filepage/268672/solo-variant';
  const MODS = href('modules');
  const REPO = REPO_URL || 'https://github.com/jackyko1991/sky-team-flight-bag';
  const FORMAT = `${REPO}/blob/main/content/scenarios/README.md`;

  type Item = { page?: number; name: [string, string]; desc: [string, string]; href?: string };
  type Section = { title: string; href?: string; cta?: [string, string]; items: Item[] };
  const row = (base: string, page: number, name: [string, string], desc: [string, string]): Item => ({ page, name, desc, href: `${base}#page=${page}` });
  const tip = (name: [string, string], desc: [string, string]): Item => ({ name, desc });
  const link = (h: string, name: [string, string], desc: [string, string]): Item => ({ name, desc, href: h });

  const DATA: Record<string, { sections: Section[]; foot?: [string, string] }> = {
    official: {
      sections: [
        { title: 'BASE GAME · RULEBOOK', href: R1, items: [
          row(R1, 3, ['Setup', '設置'], ['Board, tokens, approach track, altitude', '板塊、標記、進場軌、高度']),
          row(R1, 4, ['Round & rerolls', '回合與重擲'], ['Phases, communication, reroll tokens', '階段、溝通、重擲標記']),
          row(R1, 5, ['Axis', 'Axis'], ['Balance the plane; crash at the X', '保持平衡；到 X 墜機']),
          row(R1, 6, ['Engines', '引擎'], ['Speed vs. approach, collision, overshoot', '速度與進場、碰撞、衝過頭']),
          row(R1, 7, ['Landing gear · Radio', '起落架 · 無線電'], ['Gear switches, clearing planes', '起落架開關、清除飛機']),
          row(R1, 8, ['Flaps · Concentration', '襟翼 · 專注'], ['Flap order, coffee tokens', '襟翼順序、咖啡標記']),
          row(R1, 9, ['Brakes · End of round', '煞車 · 回合結束'], ['Brake strength, altitude drop', '煞車力、高度下降']),
          row(R1, 10, ['Special cases', '特殊情況'], ['Holding pattern, last round', '盤旋等待、最後回合']),
          row(R1, 11, ['Winning the game', '勝利條件'], ['All six landing checks', '六項降落檢查']),
        ] },
        { title: 'FLIGHT LOG · IN THE BOX', href: R2, items: [
          row(R2, 2, ['Special abilities · difficulty', '特殊能力 · 難度'], ['Colour levels from Routine to Heroic', '由例行到英雄的顏色等級']),
          row(R2, 3, ['Traffic · Turns · Kerosene', '航空交通 · 轉彎 · 燃油'], ['Track effects and fuel', '進場軌效果與燃油']),
          row(R2, 4, ['Intern · Wind', '實習生 · 風'], ['Training tokens, wind ring', '訓練標記、風環']),
          row(R2, 5, ['Leak · Real-time · Ice brakes', '洩漏 · 即時 · 冰面煞車'], ['Three more modules', '另外三個模組']),
          row(R2, 6, ['Scenarios', '情境'], ['Airport, modules and difficulty per flight', '每次飛行的機場、模組與難度']),
        ] },
        { title: 'TURBULENCE · EXPANSION', href: TB, items: [
          row(TB, 2, ['Alarms · Altitude 5000 · Total trust', '警報 · 高度 5000 · 完全信任'], ['Shorting panel, late clearance, no talking', '面板短路、延遲許可、不可討論']),
          row(TB, 3, ['Altitudes A–D', '高度軌 A–D'], ['Turbulence and bad-visibility rounds', '亂流與低能見度回合']),
          row(TB, 3, ['Scenario-specific rules', '情境專屬規則'], ['Gliding, belly landing, penguins', '滑翔、機腹著陸、企鵝']),
          row(TB, 4, ['Scenarios', '情境'], ['New airports and their setups', '新機場與設置']),
        ] },
        { title: 'PRINT & PLAY · OFFICIAL', href: SITE, cta: ['Publisher site ↗', '出版社網站 ↗'], items: [
          link(RTP, ['Ready to Play', 'Ready to Play'], ['2 pages · 4 scenarios that revisit the base-box airports', '2 頁 · 重訪基本遊戲機場的 4 個情境']),
          link(PP, ['Print & Play', 'Print & Play'], ['14 pages · promotional scenarios and extra airports', '14 頁 · 推廣情境與額外機場']),
        ] },
      ],
      foot: ['Links open the official PDF at the page. Wording here is ours: the rulebook always wins.', '連結會開啟官方 PDF 對應頁。此處文字為我們自行撰寫，以規則書為準。'],
    },
    fan: {
      sections: [
        { title: 'CLEAR SKIES · FAN EXPANSION', items: [
          link(CS, ['Get Clear Skies', '取得 Clear Skies'], ['Free PDF from Guthrie Allen · support the author', 'Guthrie Allen 的免費 PDF · 支持作者']),
          tip(['Seatbelt sign · Flak', '安全帶燈號 · 高射砲'], ['Fix a die with coffee; phase 0 damage roll', '用咖啡鎖定骰子；第 0 階段損傷擲骰']),
          tip(['Cruising altitude · Flight data recorder', '巡航高度 · 飛行記錄器'], ['The en-route track and the black die', '航路軌與黑骰']),
          tip(['Planes', '機型'], ['Special flight rules and landing requirements', '特殊飛行規則與降落條件']),
          tip(['Pilots · Takeoff mode', '機師 · 起飛模式'], ['Seat abilities; turn any approach outbound', '座位能力；任何進場軌都可反向起飛']),
        ] },
        { title: 'SOLO VARIANT · S. COUTURE v1.0', items: [
          link(SOLO, ['Get the solo variant', '取得單人變體'], ['Free PDF on BoardGameGeek · by Sylvain Couture', 'BoardGameGeek 免費 PDF · Sylvain Couture 製作']),
          tip(['Setup and rounds', '設置與回合'], ['Base-game setup; you swap seats each round', '基本設置；每回合換座位']),
          tip(['Dice rolls · placement', '擲骰 · 放置'], ['Roll 4 of one colour, then alternate one die at a time', '擲一種顏色 4 顆，之後輪流一次一顆']),
          tip(['Reroll token', '重擲標記'], ['Only dice already rolled can be rerolled', '只能重擲已擲出的骰子']),
          tip(['Solo helper · coming soon', '單人助手 · 即將推出'], ['Partner dice roller in this app', 'App 內的夥伴擲骰器']),
        ] },
        { title: 'HOMEBREW · THIS APP', href: MODS, cta: ['Modules ›', '模組 ›'], items: [
          link(MODS, ['Heading v0.1 · coming soon', '航向 v0.1 · 即將推出'], ['Runway alignment and crosswind on top of Wind; still being play-tested', '在風模組上加入對準跑道與側風；仍在試玩中']),
          link(FORMAT, ['Make your own scenario', '自製情境'], ['Card format (JSON or YAML) and how to share it', '卡片格式（JSON 或 YAML）與分享方式']),
          link(REPO, ['Suggest or share homebrew', '建議或分享自製規則'], ['Open an issue or pull request on GitHub', '在 GitHub 開 issue 或 pull request']),
        ] },
      ],
      foot: ['Fan-made rules. Clear Skies is by Guthrie Allen and the solo variant by Sylvain Couture: get the PDFs from their pages; we only summarise. Homebrew rules are this app’s own and not official.', '粉絲規則。Clear Skies 由 Guthrie Allen 製作，單人變體由 Sylvain Couture 製作：請從作者頁面取得 PDF，我們只做摘要。自製規則為本 App 自創，非官方。'],
    },
    print: {
      sections: [
        { title: 'FILES TO PRINT', href: SITE, cta: ['Publisher site ↗', '出版社網站 ↗'], items: [
          link(RTP, ['Ready to Play', 'Ready to Play'], ['2 pages · 4 scenarios that revisit the base-box airports', '2 頁 · 重訪基本遊戲機場的 4 個情境']),
          link(PP, ['Print & Play', 'Print & Play'], ['14 pages · promotional scenarios and extra airports', '14 頁 · 推廣情境與額外機場']),
        ] },
        { title: 'PRINTING TIPS', items: [
          tip(['Print at actual size', '以實際大小列印'], ['Turn off “fit to page”', '關閉「符合頁面大小」']),
          tip(['Heavy paper for tiles', '板塊用厚紙'], ['160–250 g/m² card stock', '160–250 g/m² 卡紙']),
          tip(['Double-sided pages', '雙面頁'], ['Flip on the long edge', '沿長邊翻頁']),
        ] },
      ],
    },
  };
  const cur = $derived(DATA[tab] ?? DATA.official!);
  const TABS: [string, [string, string]][] = [['official', ['Official', '官方']], ['fan', ['Fan', '粉絲']], ['print', ['Printing', '列印']]];
  const ext = (h?: string): boolean => !!h?.startsWith('http');
</script>

<div class="page">
  <PageHeader title={tx('RULES', '規則')} sub={tx('Rulebooks, fan rules and printing', '規則書、粉絲規則與列印')} />
  <div class="seg tabs" role="tablist">
    {#each TABS as [key, name] (key)}
      <a role="tab" aria-selected={tab === key || (key === 'official' && !DATA[tab])} href={href(`rules/${key}`)}>{tx(...name)}</a>
    {/each}
  </div>
  <main class="page-body">
    {#each cur.sections as g (g.title)}
      <section>
        <div class="sh">
          <h2 class="eyebrow">{g.title}</h2>
          {#if g.href}<a class="small" href={g.href} target={ext(g.href) ? '_blank' : undefined} rel="noopener">{g.cta ? tx(...g.cta) : tx('Open PDF ↗', '開啟 PDF ↗')}</a>{/if}
        </div>
        <div class="list">
          {#each g.items as it, i (i)}
            <svelte:element this={it.href ? 'a' : 'div'} class="item" href={it.href} target={ext(it.href) ? '_blank' : undefined} rel={it.href ? 'noopener' : undefined}>
              {#if it.page}<span class="pg mono">p.{it.page}</span>{/if}
              <span class="tx"><b>{tx(...it.name)}</b><span class="small muted">{tx(...it.desc)}</span></span>
              {#if it.href}<span class="chev" aria-hidden="true">{ext(it.href) ? '↗' : '›'}</span>{/if}
            </svelte:element>
          {/each}
        </div>
      </section>
    {/each}
    {#if cur.foot}<p class="small muted">{tx(...cur.foot)}</p>{/if}
  </main>
</div>

<style>
  .tabs { margin: 0 16px 8px; }
  .tabs a { flex: 1; display: flex; align-items: center; justify-content: center; text-decoration: none; }
  section { display: flex; flex-direction: column; gap: 6px; }
  .sh { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; }
  .item { display: flex; align-items: center; gap: 10px; padding: 10px 12px; text-decoration: none; color: var(--ink); }
  .pg { flex: none; min-width: 38px; padding: 3px 6px; border-radius: 7px; background: var(--accent); color: #fff; font: 700 0.72rem var(--mono); text-align: center; }
  .tx { flex: 1; min-width: 0; display: flex; flex-direction: column; font-size: 0.9rem; }
  .chev { color: var(--muted); }
</style>
