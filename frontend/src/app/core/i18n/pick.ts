import { DEFAULT_LANG } from './i18n';
import { Lang, SUPPORTED_LANGS } from './langs';

/**
 * A text from the database in `lang`: `<field>_<lang>` (title_sk, name_cs, html_en…), else the website's default
 * language, else any language filled in – content written in one language only still shows everywhere.
 */
export function pick(item: object | null | undefined, field: string, lang: Lang): string {
  if (!item) return '';
  const value = (code: Lang) => (item as Record<string, unknown>)[`${field}_${code}`];
  for (const code of [lang, DEFAULT_LANG, ...SUPPORTED_LANGS]) {
    const text = value(code);
    if (typeof text === 'string' && text) return text;
  }
  return '';
}
