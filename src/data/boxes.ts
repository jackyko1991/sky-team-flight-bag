import type { LocalText } from '../i18n/i18n.svelte';
import type { ModuleGroup } from './modules';
import type { Box } from './scenarios';
import { CS, FORMAT, PP, R1, R2, REPO, RTP, SOLO, TB } from './links';

export type BoxKey = 'base' | 'turbulence' | 'cs' | 'solo' | 'homebrew';

export interface BoxLink { name: LocalText; desc: LocalText; href: string }
export interface BoxDef {
  key: BoxKey;
  name: LocalText;
  sub: LocalText;
  tag: LocalText;
  icon: string;
  art: string;
  /** Playable in the app now (otherwise "Coming soon"; its rules and links still work). */
  ready: boolean;
  /** Module groups shown on its page. */
  groups: ModuleGroup[];
  /** Scenario filters in the catalogue that belong to it. */
  scenarios: { box: Box; name: LocalText }[];
  links: BoxLink[];
  /** Row shown under Scenarios when the box has no scenario filters of its own. */
  empty?: { name: LocalText; desc: LocalText; href: string };
}

const t = (en: string, zh: string): LocalText => ({ en, 'zh-Hant': zh });

/** The games and variants the app covers: each page gathers its scenarios, modules, rules and print files. */
export const BOXES: BoxDef[] = [
  { key: 'base', name: t('Base game', '基本遊戲'), sub: t('Flight Log scenarios', '飛行日誌情境'), tag: t('OFFICIAL', '官方'), icon: 'kerosene',
    art: 'linear-gradient(160deg, #8cc0ee, #3f6fc0 55%, #1d3f7e)', ready: true, groups: ['official'],
    scenarios: [
      { box: 'base', name: t('Flight Log', '飛行日誌') },
      { box: 'rtp', name: t('Ready to Play', 'Ready to Play') },
      { box: 'promo', name: t('Print & Play', '列印遊玩') },
    ],
    links: [
      { name: t('Rulebook', '規則書'), desc: t('Setup, a round, the tutorial at YUL', '設置、回合流程、YUL 教學'), href: R1 },
      { name: t('Flight Log', '飛行日誌'), desc: t('Scenarios and modules', '情境與模組'), href: R2 },
      { name: t('Ready to Play', 'Ready to Play'), desc: t('Print and play without the box', '不用盒子也能列印遊玩'), href: RTP },
      { name: t('Print & Play', '列印遊玩'), desc: t('Promo scenarios and extra airports', '推廣情境與額外機場'), href: PP },
    ] },
  { key: 'turbulence', name: t('Turbulence', '亂流'), sub: t('Storms, alarms, new airports', '風暴、警報、新機場'), tag: t('EXPANSION', '擴充'), icon: 'altitudes',
    art: 'linear-gradient(160deg, #a7b4c4, #56657a 50%, #222a36)', ready: false, groups: ['turbulence'],
    scenarios: [{ box: 'turbulence', name: t('Turbulence scenarios', '亂流情境') }],
    links: [{ name: t('Turbulence rules', '亂流規則'), desc: t('Modules, altitude tracks A–D, scenario rules', '模組、高度軌 A–D、情境規則'), href: TB }] },
  { key: 'cs', name: t('Clear Skies', 'Clear Skies'), sub: t('Takeoff to landing, planes, pilots', '起飛到降落、機型、機師'), tag: t('FAN', '粉絲'), icon: 'planes',
    art: 'linear-gradient(160deg, #a6e6f5, #2aa6cf 55%, #0d5878)', ready: false, groups: ['clear'],
    scenarios: [{ box: 'cs', name: t('Routes', '航線') }],
    links: [{ name: t('Get Clear Skies', '取得 Clear Skies'), desc: t('Free PDF from Guthrie Allen · support the author', 'Guthrie Allen 的免費 PDF · 支持作者'), href: CS }] },
  { key: 'solo', name: t('Solo', '單人'), sub: t('One pilot, partner dice', '一人駕駛，夥伴骰'), tag: t('FAN', '粉絲'), icon: 'pilots',
    art: 'linear-gradient(160deg, #ffd29a, #f08a24 55%, #8a3d06)', ready: false, groups: [],
    scenarios: [],
    empty: { name: t('Fly any scenario solo', '任何情境都可單人飛'), desc: t('Pick Solo as the crew in Pre-flight (coming soon)', '在飛行前準備選擇單人機組（即將推出）'), href: '#/new' },
    links: [{ name: t('Get the solo variant', '取得單人變體'), desc: t('Free PDF on BoardGameGeek · by Sylvain Couture', 'BoardGameGeek 免費 PDF · Sylvain Couture 製作'), href: SOLO }] },
  { key: 'homebrew', name: t('Homebrew', '自製'), sub: t('This app’s own rules, play-testing', '本 App 自創規則，試玩中'), tag: t('THIS APP', '本 App'), icon: 'heading',
    art: 'linear-gradient(160deg, #c9b8f5, #7a5cd0 55%, #3a2378)', ready: false, groups: ['homebrew'],
    scenarios: [],
    empty: { name: t('Scenario designer · coming soon', '情境設計器 · 即將推出'), desc: t('Build your own card; for now, write it by hand', '自己做卡片；目前可先手寫'), href: FORMAT },
    links: [
      { name: t('Make your own scenario', '自製情境'), desc: t('Card format (JSON or YAML) and how to share it', '卡片格式（JSON 或 YAML）與分享方式'), href: FORMAT },
      { name: t('Suggest or share homebrew', '建議或分享自製規則'), desc: t('Open an issue or pull request on GitHub', '在 GitHub 開 issue 或 pull request'), href: REPO },
    ] },
];

export const boxByKey = (k: string): BoxDef | undefined => BOXES.find((b) => b.key === k);
