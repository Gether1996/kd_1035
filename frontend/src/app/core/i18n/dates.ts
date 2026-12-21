/** "23. 12." in Slovak and Czech, "23 Dec" in English (23/12 means nothing to an American); with a year "23. 12. 2026" */
export function dayMonth(day: number, month: number, locale: string, year?: number): string {
  if (!locale.startsWith('en')) return `${day}. ${month}.${year ? ` ${year}` : ''}`;
  const name = new Intl.DateTimeFormat(locale, { month: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, month - 1, 1)));
  return `${day} ${name}${year ? ` ${year}` : ''}`;
}

/** the month of a full date in Intl.DateTimeFormat: "23. 12. 2026", in English "23 Dec 2026" */
export const monthStyle = (locale: string): 'numeric' | 'short' => (locale.startsWith('en') ? 'short' : 'numeric');

/** dayMonth() of a moment in the visitor's own time zone */
export const dayMonthOf = (date: Date, locale: string, withYear = false): string =>
  dayMonth(date.getDate(), date.getMonth() + 1, locale, withYear ? date.getFullYear() : undefined);

/** dayMonth() of an ISO day, 2026-12-23 */
export function dayMonthOfIso(iso: string, locale: string, withYear = false): string {
  const [year, month, day] = iso.slice(0, 10).split('-').map(Number);
  return dayMonth(day, month, locale, withYear ? year : undefined);
}
