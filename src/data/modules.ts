import type { LocalText } from '../i18n/i18n.svelte';

export type ModuleGroup = 'official' | 'turbulence' | 'clear' | 'homebrew';

export interface ModuleDef {
  id: string;
  group: ModuleGroup;
  /** Rules version. The room match check refuses a device with an older version. */
  version: number;
  /** Has a digital panel (otherwise the app only reminds you). */
  panel: boolean;
  /** Route of its panel page, if it has its own screen. */
  page?: string;
  name: LocalText;
  short: LocalText;
  long: LocalText;
  ref: string;
  /** The printed component works better at the table: New flight picks Board by default. */
  boardFirst?: boolean;
  /** Shown for homebrew rules that are still being play-tested. */
  label?: string;
}

/** Descriptions are our own words. The rulebook always wins. */
export const MODULES: ModuleDef[] = [
  { id: 'kerosene', group: 'official', version: 1, panel: true, page: 'kerosene', ref: 'Flight log p.3',
    name: { en: 'Kerosene', 'zh-Hant': '燃油' },
    short: { en: 'Fuel from 20 down to empty', 'zh-Hant': '燃油由 20 用到 0' },
    long: { en: 'Track fuel from 20. Each round, spend the die you place on kerosene; with no die, lose 6. At 0 the flight is lost.', 'zh-Hant': '燃油由 20 開始。每回合扣除放在燃油格的骰子點數；沒放骰子就扣 6。歸零即失敗。' } },
  { id: 'intern', group: 'official', version: 1, panel: true, boardFirst: true, ref: 'Flight log p.4',
    name: { en: 'Intern', 'zh-Hant': '實習生' },
    short: { en: 'Train every token before landing', 'zh-Hant': '降落前完成所有訓練' },
    long: { en: 'Train the intern by covering their tokens with dice before you land.', 'zh-Hant': '降落前用骰子蓋滿實習生的標記來完成訓練。' } },
  { id: 'wind', group: 'official', version: 1, panel: true, page: 'wind', ref: 'Flight log p.4',
    name: { en: 'Wind', 'zh-Hant': '風' },
    short: { en: 'The plane turns with the Axis', 'zh-Hant': '飛機隨 Axis 轉向' },
    long: { en: 'After the Axis phase the plane token turns one space per Axis step off centre. The number it points at is added to your engines.', 'zh-Hant': 'Axis 階段後，飛機依 Axis 偏離中央的格數轉向；所指的數字加到引擎總和。' } },
  { id: 'leak', group: 'official', version: 1, panel: true, page: 'kerosene', ref: 'Flight log p.5',
    name: { en: 'Kerosene leak', 'zh-Hant': '燃油洩漏' },
    short: { en: 'Lose fuel from the engine gap', 'zh-Hant': '依引擎差值扣燃油' },
    long: { en: 'You lose the difference between your two engine dice, plus 1, each round.', 'zh-Hant': '每回合扣除兩顆引擎骰的差值再加 1。' } },
  { id: 'realtime', group: 'official', version: 1, panel: true, page: 'realtime', ref: 'Flight log p.5',
    name: { en: 'Real-time', 'zh-Hant': '即時' },
    short: { en: '60 seconds per round', 'zh-Hant': '每回合 60 秒' },
    long: { en: 'A timer limits each round: place your dice before time runs out.', 'zh-Hant': '每回合限時，時間到前放好骰子。' } },
  { id: 'ice', group: 'official', version: 1, panel: false, ref: 'Flight log p.5',
    name: { en: 'Ice brakes', 'zh-Hant': '冰面煞車' },
    short: { en: 'Pairs move the brakes', 'zh-Hant': '成對骰子才推進煞車' },
    long: { en: 'Brakes need matched pairs of dice before they move.', 'zh-Hant': '煞車需要一對相同點數的骰子才會推進。' } },
  { id: 'alarms', group: 'turbulence', version: 1, panel: true, ref: 'Turbulence p.2',
    name: { en: 'Alarms', 'zh-Hant': '警報' },
    short: { en: 'Actions short out until reset', 'zh-Hant': '動作失效直到重設' },
    long: { en: 'An alarm blocks an action until a matching die resets it. You can still land with alarms on.', 'zh-Hant': '警報會封鎖某個動作，直到用對應骰子重設。警報亮著仍可降落。' } },
  { id: 'alt5000', group: 'turbulence', version: 1, panel: false, ref: 'Turbulence p.2',
    name: { en: 'Altitude 5000', 'zh-Hant': '高度 5000' },
    short: { en: 'Start lower, one round less', 'zh-Hant': '較低起始，少一回合' },
    long: { en: 'Begin at 5000 feet: no starting reroll and one less round.', 'zh-Hant': '由 5000 呎開始：沒有起始重擲，少一回合。' } },
  { id: 'trust', group: 'turbulence', version: 1, panel: false, ref: 'Turbulence p.2',
    name: { en: 'Total trust', 'zh-Hant': '完全信任' },
    short: { en: 'No strategy talk on marked rounds', 'zh-Hant': '標記回合不可討論' },
    long: { en: 'After rounds marked with the muted symbol, skip the strategy discussion.', 'zh-Hant': '有靜音標記的回合跳過策略討論。' } },
  { id: 'altitudes', group: 'turbulence', version: 1, panel: false, ref: 'Turbulence p.3',
    name: { en: 'Altitudes A–D', 'zh-Hant': '高度軌 A–D' },
    short: { en: 'Turbulence and fog rounds', 'zh-Hant': '亂流與低能見度回合' },
    long: { en: 'Swap in altitude track A–D. Turbulence rerolls your dice after each placement; bad visibility leaves you only two dice.', 'zh-Hant': '換上高度軌 A–D。亂流：每放一顆骰後重擲；低能見度：只剩兩顆骰。' } },
  { id: 'scenario', group: 'turbulence', version: 1, panel: false, ref: 'Turbulence p.3',
    name: { en: 'Scenario rules', 'zh-Hant': '情境規則' },
    short: { en: 'Gliding, belly landing, penguins', 'zh-Hant': '滑翔、機腹著陸、企鵝' },
    long: { en: 'Special rules printed for a single scenario, such as gliding with dead engines.', 'zh-Hant': '個別情境的特殊規則，例如引擎失效滑翔。' } },
  { id: 'planes', group: 'clear', version: 1, panel: false, ref: 'Clear Skies p.3',
    name: { en: 'Planes', 'zh-Hant': '機型' },
    short: { en: 'One plane card, its own rules', 'zh-Hant': '一張機型卡及其規則' },
    long: { en: 'Fly a specific plane with its own landing rules.', 'zh-Hant': '駕駛指定機型，有自己的降落條件。' } },
  { id: 'pilots', group: 'clear', version: 1, panel: false, ref: 'Clear Skies p.4',
    name: { en: 'Pilots', 'zh-Hant': '機師' },
    short: { en: 'An ability for each seat', 'zh-Hant': '每個座位一個能力' },
    long: { en: 'Each seat gets a pilot with a special ability.', 'zh-Hant': '每個座位有一位具特殊能力的機師。' } },
  { id: 'seatbelt', group: 'clear', version: 1, panel: true, ref: 'Clear Skies p.2',
    name: { en: 'Seatbelt sign', 'zh-Hant': '安全帶燈號' },
    short: { en: 'Coffee + die to fix a die', 'zh-Hant': '咖啡加骰子鎖定點數' },
    long: { en: 'Spend coffee with a die to lock a value. The panel has a SEAT BELT key.', 'zh-Hant': '花咖啡和骰子鎖定點數。儀表板有 SEAT BELT 按鍵。' } },
  { id: 'flak', group: 'clear', version: 1, panel: false, ref: 'Clear Skies p.2',
    name: { en: 'Flak', 'zh-Hant': '高射砲' },
    short: { en: 'Phase 0 damage roll', 'zh-Hant': '第 0 階段損傷擲骰' },
    long: { en: 'A variant with a damage roll before each round.', 'zh-Hant': '每回合開始前擲損傷骰的變體。' } },
  { id: 'heading', group: 'homebrew', version: 1, panel: true, ref: 'This app', label: 'v0.1',
    name: { en: 'Heading', 'zh-Hant': '航向' },
    short: { en: 'Runway alignment + crosswind', 'zh-Hant': '對準跑道與側風' },
    long: { en: 'Adds 16 bearings to Wind: the Axis turns the plane, crosswind drifts it, and you must line up with the runway to land.', 'zh-Hant': '為風模組加入 16 個方位：Axis 轉向、側風飄移，降落時須對準跑道。' } },
];

export const GROUPS: { id: ModuleGroup; name: LocalText; art: string }[] = [
  { id: 'official', name: { en: 'Official', 'zh-Hant': '官方' }, art: 'linear-gradient(160deg, #8cc0ee, #3f6fc0 55%, #1d3f7e)' },
  { id: 'turbulence', name: { en: 'Turbulence', 'zh-Hant': '亂流擴充' }, art: 'linear-gradient(160deg, #a7b4c4, #56657a 50%, #222a36)' },
  { id: 'clear', name: { en: 'Clear Skies', 'zh-Hant': 'Clear Skies' }, art: 'linear-gradient(160deg, #a6e6f5, #2aa6cf 55%, #0d5878)' },
  { id: 'homebrew', name: { en: 'Homebrew', 'zh-Hant': '自製' }, art: 'linear-gradient(160deg, #ffd29a, #f08a24 55%, #8a3d06)' },
];

export const moduleById = (id: string): ModuleDef | undefined => MODULES.find((m) => m.id === id);
export const iconOf = (id: string): string => `${import.meta.env.BASE_URL}icons/${id}.svg`;
