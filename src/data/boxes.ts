import type { LocalText } from '../i18n/i18n.svelte';
import type { ModuleGroup } from './modules';
import type { Box } from './scenarios';
import { CS, FORMAT, PP, R1, R2, REPO, RTP, SITE, SOLO, TB } from './links';

export type BoxKey = 'base' | 'rtp' | 'pnp' | 'turbulence' | 'cs' | 'solo' | 'homebrew';

/** One line in a box's rules: an official PDF page, an outside link, or (no href) a short tip in our own words. */
export interface BoxItem { name: LocalText; desc: LocalText; href?: string }
export interface BoxSection { title: LocalText; items: BoxItem[] }
export interface BoxDef {
  key: BoxKey;
  name: LocalText;
  sub: LocalText;
  tag: LocalText;
  /** Who made it, for the menu tag: the publisher, fans, or this app. */
  kind: 'official' | 'fan' | 'homebrew';
  icon: string;
  art: string;
  /** Playable in the app now (otherwise "Coming soon"; its rules and links still work). */
  ready: boolean;
  /** Module groups shown on its page. */
  groups: ModuleGroup[];
  /** Scenario filters in the catalogue that belong to it. */
  scenarios: { box: Box; name: LocalText }[];
  /** Rules, files and tips: everything that used to live on the Rules pages. */
  rules: BoxSection[];
  /** Row shown under Scenarios when the box has no scenario filters of its own. */
  empty?: { name: LocalText; desc: LocalText; href: string };
}

const t = (en: string, zh: string): LocalText => ({ en, 'zh-Hant': zh });
const page = (pdf: string, n: number, name: LocalText, desc: LocalText): BoxItem => ({ name: { en: `${name.en} · p.${n}`, 'zh-Hant': `${name['zh-Hant']} · p.${n}` }, desc, href: `${pdf}#page=${n}` });
const link = (href: string, name: LocalText, desc: LocalText): BoxItem => ({ name, desc, href });
const tip = (name: LocalText, desc: LocalText): BoxItem => ({ name, desc });

const PRINT_TIPS: BoxSection = { title: t('If you print', '如要列印'), items: [
  tip(t('Print at actual size', '以實際大小列印'), t('Turn off “fit to page”', '關閉「符合頁面大小」')),
  tip(t('Heavy paper for tiles', '板塊用厚紙'), t('160–250 g/m² card stock', '160–250 g/m² 卡紙')),
  tip(t('Double-sided pages', '雙面頁'), t('Flip on the long edge', '沿長邊翻頁')),
] };

/** The games and variants the app covers: each page gathers its scenarios, modules, rules and print files. */
export const BOXES: BoxDef[] = [
  { key: 'base', kind: 'official', name: t('Base game', '基本遊戲'), sub: t('Flight Log scenarios', '飛行日誌情境'), tag: t('OFFICIAL', '官方'), icon: 'kerosene',
    art: 'linear-gradient(160deg, #8cc0ee, #3f6fc0 55%, #1d3f7e)', ready: true, groups: ['official'],
    scenarios: [{ box: 'base', name: t('Flight Log', '飛行日誌') }],
    rules: [
      { title: t('Rulebook', '規則書'), items: [
        page(R1, 3, t('Setup', '設置'), t('Board, tokens, approach track, altitude', '板塊、標記、進場軌、高度')),
        page(R1, 4, t('Round & rerolls', '回合與重擲'), t('Phases, communication, reroll tokens', '階段、溝通、重擲標記')),
        page(R1, 5, t('Axis', 'Axis'), t('Balance the plane; crash at the X', '保持平衡；到 X 墜機')),
        page(R1, 6, t('Engines', '引擎'), t('Speed vs. approach, collision, overshoot', '速度與進場、碰撞、衝過頭')),
        page(R1, 7, t('Landing gear · Radio', '起落架 · 無線電'), t('Gear switches, clearing planes', '起落架開關、清除飛機')),
        page(R1, 8, t('Flaps · Concentration', '襟翼 · 專注'), t('Flap order, coffee tokens', '襟翼順序、咖啡標記')),
        page(R1, 9, t('Brakes · End of round', '煞車 · 回合結束'), t('Brake strength, altitude drop', '煞車力、高度下降')),
        page(R1, 10, t('Special cases', '特殊情況'), t('Holding pattern, last round', '盤旋等待、最後回合')),
        page(R1, 11, t('Winning the game', '勝利條件'), t('The four landing checks (A–D)', '四項降落檢查（A–D）')),
      ] },
      { title: t('Flight Log', '飛行日誌'), items: [
        page(R2, 2, t('Special abilities · difficulty', '特殊能力 · 難度'), t('Colour levels from Routine to Heroic', '由例行到英雄的顏色等級')),
        page(R2, 3, t('Traffic · Turns · Kerosene', '航空交通 · 轉彎 · 燃油'), t('Track effects and fuel', '進場軌效果與燃油')),
        page(R2, 4, t('Intern · Wind', '實習生 · 風'), t('Training tokens, wind ring', '訓練標記、風環')),
        page(R2, 5, t('Leak · Real-time · Ice brakes', '洩漏 · 即時 · 冰面煞車'), t('Three more modules', '另外三個模組')),
        page(R2, 6, t('Scenarios', '情境'), t('Airport, modules and difficulty per flight', '每次飛行的機場、模組與難度')),
      ] },
    ] },
  { key: 'rtp', kind: 'official', name: t('Ready to Play', 'Ready to Play'), sub: t('Revisit the base-box airports', '重訪基本遊戲的機場'), tag: t('OFFICIAL', '官方'), icon: 'scenario',
    art: 'linear-gradient(160deg, #a8e0b0, #3f9f5a 55%, #1d5a2e)', ready: true, groups: [],
    scenarios: [{ box: 'rtp', name: t('Ready to Play', 'Ready to Play') }],
    rules: [
      { title: t('How it works', '玩法'), items: [
        tip(t('Needs the base game', '需要基本遊戲'), t('Each card names an Approach Track from the box, plus its modules and changes', '每張卡指定盒中的一條進場軌，以及模組與調整')),
        tip(t('Same airports, new challenge', '同樣機場，新挑戰'), t('PRG, ATL, YUL and LHR, played differently from their original track', 'PRG、ATL、YUL、LHR，玩法與原進場軌不同')),
        tip(t('No printing needed', '不必列印'), t('The app sets up each card: green Approach Track, red/black Altitude side, modules and extra planes', 'App 會設定好每張卡：綠色進場軌、紅黑高度軌面、模組與額外飛機')),
      ] },
      { title: t('Official file', '官方檔案'), items: [
        link(RTP, t('Ready to Play PDF', 'Ready to Play PDF'), t('2 pages · 4 scenarios', '2 頁 · 4 個情境')),
        link(SITE, t('Publisher site', '出版社網站'), t('All official files', '所有官方檔案')),
      ] },
    ] },
  { key: 'pnp', kind: 'official', name: t('Print & Play', 'Print & Play'), sub: t('Promo scenarios and extra airports', '推廣情境與額外機場'), tag: t('OFFICIAL', '官方'), icon: 'scenario',
    art: 'linear-gradient(160deg, #f5b8c8, #c8506e 55%, #6e1f36)', ready: true, groups: [],
    scenarios: [{ box: 'promo', name: t('Print & Play', 'Print & Play') }],
    rules: [
      { title: t('How it works', '玩法'), items: [
        tip(t('Needs the base game', '需要基本遊戲'), t('Seven extra airports, each with two sides of a new Approach Track', '七個額外機場，每個都有雙面的新進場軌')),
        tip(t('No printing needed', '不必列印'), t('The panel shows the new Approach Track; any tile on the board can hold the tokens', '面板會顯示新進場軌；棋盤上任一板塊都可用來放標記')),
        tip(t('Head-on wind', '逆風'), t('NZIR puts the Wind Ring on upside down: the app reverses every wind value', 'NZIR 把風環倒過來放：App 會把每個風值反轉')),
        tip(t('Gliding', '滑翔'), t('TER has no engines: the panel greys them out and moves the plane 1 space at the end of every round', 'TER 沒有引擎：面板會把引擎變灰，每回合結束時飛機前進 1 格')),
      ] },
      { title: t('Official file', '官方檔案'), items: [
        link(PP, t('Print & Play PDF', 'Print & Play PDF'), t('14 pages · promotional scenarios and extra airports', '14 頁 · 推廣情境與額外機場')),
        link(SITE, t('Publisher site', '出版社網站'), t('All official files', '所有官方檔案')),
      ] },
      PRINT_TIPS,
    ] },
  { key: 'turbulence', kind: 'official', name: t('Turbulence', '亂流'), sub: t('Storms, alarms, new airports', '風暴、警報、新機場'), tag: t('EXPANSION', '擴充'), icon: 'altitudes',
    art: 'linear-gradient(160deg, #a7b4c4, #56657a 50%, #222a36)', ready: false, groups: ['turbulence'],
    scenarios: [{ box: 'turbulence', name: t('Turbulence scenarios', '亂流情境') }],
    rules: [{ title: t('Turbulence rules', '亂流規則'), items: [
      page(TB, 2, t('Alarms · Altitude 5000 · Total trust', '警報 · 高度 5000 · 完全信任'), t('Shorting panel, late clearance, no talking', '面板短路、延遲許可、不可討論')),
      page(TB, 3, t('Altitudes A–D', '高度軌 A–D'), t('Turbulence and bad-visibility rounds', '亂流與低能見度回合')),
      page(TB, 3, t('Scenario-specific rules', '情境專屬規則'), t('Gliding, belly landing, penguins', '滑翔、機腹著陸、企鵝')),
      page(TB, 4, t('Scenarios', '情境'), t('New airports and their setups', '新機場與設置')),
    ] }] },
  { key: 'cs', kind: 'fan', name: t('Clear Skies', 'Clear Skies'), sub: t('Takeoff to landing, planes, pilots', '起飛到降落、機型、機師'), tag: t('FAN', '粉絲'), icon: 'planes',
    art: 'linear-gradient(160deg, #a6e6f5, #2aa6cf 55%, #0d5878)', ready: false, groups: ['clear'],
    scenarios: [{ box: 'cs', name: t('Routes', '航線') }],
    rules: [{ title: t('Clear Skies · Guthrie Allen', 'Clear Skies · Guthrie Allen'), items: [
      link(CS, t('Get Clear Skies', '取得 Clear Skies'), t('Free PDF from Guthrie Allen · support the author', 'Guthrie Allen 的免費 PDF · 支持作者')),
      tip(t('Seatbelt sign · Flak', '安全帶燈號 · 高射砲'), t('Fix a die with coffee; phase 0 damage roll', '用咖啡鎖定骰子；第 0 階段損傷擲骰')),
      tip(t('Cruising altitude · Flight data recorder', '巡航高度 · 飛行記錄器'), t('The en-route track and the black die', '航路軌與黑骰')),
      tip(t('Planes', '機型'), t('Special flight rules and landing requirements', '特殊飛行規則與降落條件')),
      tip(t('Pilots · Takeoff mode', '機師 · 起飛模式'), t('Seat abilities; turn any approach outbound', '座位能力；任何進場軌都可反向起飛')),
    ] }] },
  { key: 'solo', kind: 'fan', name: t('Solo', '單人'), sub: t('One player flies both seats', '一人兼任兩個座位'), tag: t('FAN', '粉絲'), icon: 'pilots',
    art: 'linear-gradient(160deg, #ffd29a, #f08a24 55%, #8a3d06)', ready: true, groups: [],
    scenarios: [],
    empty: { name: t('Fly any scenario solo', '任何情境都可單人飛'), desc: t('Pick any ready card, then Solo as the crew in Pre-flight', '選任何可玩的卡，再在飛行前準備選擇單人機組'), href: '#/new' },
    rules: [{ title: t('Solo variant · S. Couture v1.0', '單人變體 · S. Couture v1.0'), items: [
      link(SOLO, t('Get the solo variant', '取得單人變體'), t('Free PDF on BoardGameGeek · by Sylvain Couture', 'BoardGameGeek 免費 PDF · Sylvain Couture 製作')),
      tip(t('Setup and rounds', '設置與回合'), t('Base-game setup; you swap seats each round', '基本設置；每回合換座位')),
      tip(t('Dice rolls · placement', '擲骰 · 放置'), t('Roll 4 of one colour, then alternate one die at a time', '擲一種顏色 4 顆，之後輪流一次一顆')),
      tip(t('Reroll token', '重擲標記'), t('Only dice already rolled can be rerolled', '只能重擲已擲出的骰子')),
      tip(t('In the app', 'App 內'), t('The panel tracks the 8 dice of each round and shows what a Reroll may affect', '面板追蹤每回合 8 顆骰，並顯示重擲可影響哪些骰')),
    ] }] },
  { key: 'homebrew', kind: 'homebrew', name: t('Homebrew', '自製'), sub: t('This app’s own rules, play-testing', '本 App 自創規則，試玩中'), tag: t('THIS APP', '本 App'), icon: 'heading',
    art: 'linear-gradient(160deg, #c9b8f5, #7a5cd0 55%, #3a2378)', ready: false, groups: ['homebrew'],
    scenarios: [],
    empty: { name: t('Scenario designer · coming soon', '情境設計器 · 即將推出'), desc: t('Build your own card; for now, write it by hand', '自己做卡片；目前可先手寫'), href: FORMAT },
    rules: [{ title: t('Make and share', '製作與分享'), items: [
      link(FORMAT, t('Make your own scenario', '自製情境'), t('Card format (JSON or YAML) and how to share it', '卡片格式（JSON 或 YAML）與分享方式')),
      link(REPO, t('Suggest or share homebrew', '建議或分享自製規則'), t('Open an issue or pull request on GitHub', '在 GitHub 開 issue 或 pull request')),
      link('#/api', t('Sync API standard', '同步 API 標準'), t('Make your module sync with the flight panel', '讓你的模組與飛行儀表同步')),
    ] }] },
];

export const boxByKey = (k: string): BoxDef | undefined => BOXES.find((b) => b.key === k);
