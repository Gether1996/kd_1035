/**
 * Every language the code base supports (docs/multi-kd-plan.md). Which of them a website shows, and which one lives
 * at the root of its URLs, is the kingdom's choice (instances/<id>/site.json → core/instance.ts).
 * A new language = a row here, its dictionary (core/i18n/<code>.ts) and the texts kept outside the dictionaries.
 */
export type Lang = 'sk' | 'cs' | 'en';

export interface LangInfo {
  /** URL segment when the language is not the default one: /cz/…, /en/… (Czech keeps the /cz the web started with) */
  segment: string;
  /** Intl locale of dates and numbers */
  locale: string;
  /** Open Graph locale */
  og: string;
  /** label of the language switch */
  label: string;
  /** the language's name in itself (the picker on /account) */
  name: string;
}

export const LANGS: Record<Lang, LangInfo> = {
  sk: { segment: 'sk', locale: 'sk-SK', og: 'sk_SK', label: 'SK', name: 'Slovenčina' },
  cs: { segment: 'cz', locale: 'cs-CZ', og: 'cs_CZ', label: 'CZ', name: 'Čeština' },
  en: { segment: 'en', locale: 'en-GB', og: 'en_GB', label: 'EN', name: 'English' },
};

export const SUPPORTED_LANGS = Object.keys(LANGS) as Lang[];

export function isLang(value: unknown): value is Lang {
  return typeof value === 'string' && value in LANGS;
}
