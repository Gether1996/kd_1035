import { Lang } from '../core/i18n/langs';

/** "5,6" in Slovak and Czech, "5.6" in English – a number in a form field or a short text */
export const decimalText = (n: number | string, lang: Lang): string => (lang === 'en' ? String(n) : String(n).replace('.', ','));

/** "27 %" in Slovak and Czech, "27%" in English */
export const percentText = (n: number | string, lang: Lang): string => `${decimalText(n, lang)}${lang === 'en' ? '%' : '\u00a0%'}`;
