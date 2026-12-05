/**
 * Two UI languages. Strings live next to the code that shows them, as tx('English', '中文'),
 * so a missing translation is visible in review. The app name stays "Flight Bag" in both.
 */
export type Locale = 'en' | 'zh-Hant';
export interface LocalText { en: string; 'zh-Hant'?: string }

const STORAGE_KEY = 'fb.locale';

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

/** Pick the string for the current language. */
export function tx(en: string, zh?: string): string {
  return i18n.locale === 'zh-Hant' && zh ? zh : en;
}

/** Text from a content file (falls back to English). */
export function lt(text: LocalText | undefined): string {
  if (!text) return '';
  return (i18n.locale === 'zh-Hant' ? text['zh-Hant'] : undefined) ?? text.en;
}
