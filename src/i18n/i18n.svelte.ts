import en from './en.json';
import zhHant from './zh-Hant.json';
import type { LocalText } from '../content/schema';

export type Locale = 'en' | 'zh-Hant';
export const LOCALES: { id: Locale; label: string }[] = [
  { id: 'en', label: 'English' },
  { id: 'zh-Hant', label: '繁體中文' },
];

const dictionaries: Record<Locale, Record<string, string>> = { en, 'zh-Hant': zhHant };
const STORAGE_KEY = 'stc.locale';

function detect(): Locale {
  const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(STORAGE_KEY) : null;
  if (saved === 'en' || saved === 'zh-Hant') return saved;
  const nav = typeof navigator !== 'undefined' ? navigator.language : 'en';
  return nav.toLowerCase().startsWith('zh') ? 'zh-Hant' : 'en';
}

export const i18n = $state<{ locale: Locale }>({ locale: detect() });

export function setLocale(locale: Locale): void {
  i18n.locale = locale;
  localStorage.setItem(STORAGE_KEY, locale);
  document.documentElement.lang = locale;
}

/** UI string by key, with {param} substitution. Falls back to English, then the key. */
export function t(key: string, params?: Record<string, string | number>): string {
  const text = dictionaries[i18n.locale][key] ?? dictionaries.en[key] ?? key;
  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (_, name: string) => {
    const v = params[name];
    if (v === undefined) return `{${name}}`;
    // Direction words inside a sentence are translated too.
    return typeof v === 'string' && (v === 'left' || v === 'right') ? t(`dir.${v}`) : String(v);
  });
}

/** Text from a content file. */
export function lt(text: LocalText | undefined): string {
  if (!text) return '';
  return text[i18n.locale] ?? text.en;
}
