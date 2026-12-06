import { Scenario, type SetupStep } from '../content/schema';
import { moduleById } from './modules';

export type Difficulty = 'green' | 'yellow' | 'red' | 'black' | 'cs';
export type Box = 'base' | 'rtp' | 'turbulence' | 'promo' | 'cs';

export interface Card {
  id: string;
  box: Box;
  code: string;
  name: string;
  difficulty: Difficulty;
  abilities: number;
  modules: string[];
  altitudeTrack?: string;
  /** Altitude Track side named by the card (Ready to Play); otherwise it follows the track colour. */
  altitudeSide?: 'greenYellow' | 'redBlack';
  /** ADDITIONAL SETUP on the card. */
  setup?: SetupStep[];
  /** Real event behind the card (content/stories/). */
  story?: string;
  /** Approach Track ref of the landing leg ("base/TGU-red@1"). */
  track?: string;
  blurb: string;
  ref: string;
  /** Clear Skies routes. */
  dep?: string;
  arr?: string;
}

const files = import.meta.glob('/content/scenarios/*/*.json', { eager: true, import: 'default' });

/** Montréal-Trudeau green is the rulebook's first flight: listed first and marked Tutorial. */
export const TUTORIAL = 'base/YUL-green';
const BOX_ORDER: Box[] = ['base', 'rtp', 'promo', 'turbulence'];
const DIFF_ORDER = ['green', 'yellow', 'red', 'black'];

const official: Card[] = Object.values(files)
  .map((raw) => Scenario.parse(raw))
  .map((s) => ({
    id: s.id,
    box: s.id.split('/')[0] as Box,
    code: s.code,
    name: s.name.en,
    difficulty: s.difficulty,
    abilities: s.abilities,
    modules: s.modules.map((m) => m.split('@')[0] as string),
    altitudeTrack: s.altitudeTrack,
    altitudeSide: s.altitudeSide,
    setup: s.setup,
    story: s.story,
    track: s.legs.find((l) => l.phase === 'landing')?.track,
    blurb: s.blurb.en,
    ref: s.rulesRef.page,
  }))
  .sort((a, b) =>
    Number(b.id === TUTORIAL) - Number(a.id === TUTORIAL) ||
    BOX_ORDER.indexOf(a.box) - BOX_ORDER.indexOf(b.box) ||
    DIFF_ORDER.indexOf(a.difficulty) - DIFF_ORDER.indexOf(b.difficulty) ||
    a.code.localeCompare(b.code));

/** Sample Clear Skies routes; any two airport cards make a custom route. */
export const CS_ROUTES: Card[] = [
  { id: 'cs/YUL-KEF', box: 'cs', code: 'YUL-KEF', dep: 'YUL', arr: 'KEF', name: 'Montréal → Keflavík', difficulty: 'cs', abilities: 0,
    modules: ['planes', 'pilots'], blurb: 'Climb out over the river, cruise the North Atlantic, land on the snowy peninsula.', ref: 'Clear Skies' },
  { id: 'cs/OSL-LHR', box: 'cs', code: 'OSL-LHR', dep: 'OSL', arr: 'LHR', name: 'Oslo → Heathrow', difficulty: 'cs', abilities: 0,
    modules: ['planes', 'pilots', 'seatbelt'], blurb: 'Out over the fjords, across the North Sea, into London.', ref: 'Clear Skies' },
];

/** City for each airport code (EN, 繁中), for search. */
export const CITY: Record<string, [string, string]> = {
  ATL: ['Atlanta', '亞特蘭大'], BLQ: ['Bologna', '波隆那'], BUD: ['Budapest', '布達佩斯'], CDG: ['Paris', '巴黎'],
  CPT: ['Cape Town', '開普敦'], DUS: ['Düsseldorf', '杜塞道夫'], GIG: ['Rio de Janeiro', '里約熱內盧'], HND: ['Tokyo', '東京'],
  KBP: ['Kyiv', '基輔'], KEF: ['Reykjavík', '雷克雅維克'], KUL: ['Kuala Lumpur', '吉隆坡'], LGA: ['New York', '紐約'],
  LHR: ['London', '倫敦'], MAD: ['Madrid', '馬德里'], NZIR: ['Antarctica McMurdo', '南極 麥克默多'], OSL: ['Oslo', '奧斯陸'],
  PBH: ['Paro Bhutan', '帕羅 不丹'], PEK: ['Beijing', '北京'], PRG: ['Prague', '布拉格'], SXM: ['Sint Maarten', '聖馬丁'],
  SYD: ['Sydney', '悉尼 雪梨'], TER: ['Terceira Azores', '亞速爾 特塞拉'], TGU: ['Tegucigalpa', '德古西加巴'], WAW: ['Warsaw', '華沙'],
  YUL: ['Montreal', '蒙特婁'],
};

/** Playable in the app now: the Flight Log, Ready to Play and Print & Play scenarios. */
export const isReady = (c: Card): boolean =>
  c.box === 'base' || c.box === 'rtp' || c.box === 'promo';

export const CARDS: Card[] = [...official, ...CS_ROUTES];
export const cardById = (id: string): Card | undefined => CARDS.find((c) => c.id === id);

/** Every airport code with its name, for Clear Skies custom routes. */
export const AIRPORTS: [string, string][] = [...new Map(official.map((c) => [c.code, c.name])).entries()].sort((a, b) => a[0].localeCompare(b[0]));

export const DIFF_COLOUR: Record<Difficulty, string> = {
  green: '#7fbf3f', yellow: '#e2a514', red: '#d8262c', black: '#15181c', cs: '#1d8fb8',
};
export const DIFF_NAME: Record<Difficulty, [string, string]> = {
  green: ['Routine', '例行'], yellow: ['Exceptional', '特殊'], red: ['Elite', '精英'], black: ['Heroic', '英雄'], cs: ['Full flight', '完整航程'],
};
export const BOX_NAME: Record<Box, [string, string]> = {
  base: ['Base game', '基本遊戲'], rtp: ['Ready to Play', 'Ready to Play'], turbulence: ['Turbulence', '亂流擴充'], promo: ['Print & Play', 'Print & Play'], cs: ['Clear Skies', 'Clear Skies'],
};

/** The canonical JSON of a scenario card, for export. */
export function rawCard(id: string): unknown {
  return Object.values(files).find((raw) => (raw as { id?: string }).id === id);
}

/** Minimal YAML writer for plain JSON data (strings, numbers, booleans, arrays, objects). */
export function toYaml(v: unknown, indent = ''): string {
  const scalar = (x: unknown): string =>
    typeof x === 'string' ? (/^[\w .,'()/@→-]*$/.test(x) && x.trim() === x && x !== '' && !/^(true|false|null|[\d.-]+)$/.test(x) ? x : JSON.stringify(x)) : String(x);
  if (Array.isArray(v)) {
    if (v.length === 0) return '[]';
    return v.map((x) => {
      if (x && typeof x === 'object') {
        const body = toYaml(x, indent + '  ');
        return `${indent}- ${body.trimStart()}`;
      }
      return `${indent}- ${scalar(x)}`;
    }).join('\n');
  }
  if (v && typeof v === 'object') {
    return Object.entries(v).map(([k, x]) => {
      if (x && typeof x === 'object' && (Array.isArray(x) ? x.length : Object.keys(x).length)) {
        return `${indent}${k}:\n${toYaml(x, indent + '  ')}`;
      }
      return `${indent}${k}: ${x && typeof x === 'object' ? (Array.isArray(x) ? '[]' : '{}') : scalar(x)}`;
    }).join('\n');
  }
  return scalar(v);
}
