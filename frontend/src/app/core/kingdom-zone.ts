import { INSTANCE } from './instance';

/** The kingdom's time zone – the days of the calendar and every date and time the web shows (instances/<id>/site.json). */
export const KINGDOM_ZONE = INSTANCE.timeZone;

/** "14:02 CET" on English websites, whose players live in many countries (as the bot writes it); Slovak and Czech do
 *  not say it. Spread into the options of Intl.DateTimeFormat next to `timeZone: KINGDOM_ZONE`. */
export const zoneName = (locale: string): { timeZoneName?: 'short' } =>
  locale.startsWith('en') ? { timeZoneName: 'short' } : {};

/** ", CET" after "our time" on English websites – '' in Slovak and Czech */
export const ourZone = (locale: string, at: Date | string = new Date()): string => {
  if (!locale.startsWith('en')) return '';
  const parts = new Intl.DateTimeFormat(locale, { timeZone: KINGDOM_ZONE, timeZoneName: 'short' }).formatToParts(new Date(at));
  return `, ${parts.find((p) => p.type === 'timeZoneName')?.value}`;
};

const DAY = new Intl.DateTimeFormat('en-CA', { timeZone: KINGDOM_ZONE });

/** the day of a moment on the kingdom's calendar, YYYY-MM-DD */
export const kingdomDay = (date = new Date()): string => DAY.format(date);

/** the year of a moment of another year than this one – "30. 11. 13:00" alone would read as this year's. Spread into
 *  the options of Intl.DateTimeFormat next to the day and month. */
export const otherYear = (date: Date, now = new Date()): { year?: 'numeric' } =>
  DAY.format(date).slice(0, 4) === DAY.format(now).slice(0, 4) ? {} : { year: 'numeric' };

/** is the moment today, on the kingdom's calendar (not the visitor's)? */
export const isKingdomToday = (date: Date, now = new Date()): boolean => DAY.format(date) === DAY.format(now);
