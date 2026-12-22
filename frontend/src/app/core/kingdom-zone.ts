import { INSTANCE } from './instance';

/** The kingdom's time zone – the days of the calendar and every date and time the web shows (instances/<id>/site.json). */
export const KINGDOM_ZONE = INSTANCE.timeZone;

/** "14:02 CET" on English websites, whose players live in many countries (as the bot writes it); Slovak and Czech do
 *  not say it. Spread into the options of Intl.DateTimeFormat next to `timeZone: KINGDOM_ZONE`. */
export const zoneName = (locale: string): { timeZoneName?: 'short' } =>
  locale.startsWith('en') ? { timeZoneName: 'short' } : {};

const DAY = new Intl.DateTimeFormat('en-CA', { timeZone: KINGDOM_ZONE });

/** the day of a moment on the kingdom's calendar, YYYY-MM-DD */
export const kingdomDay = (date = new Date()): string => DAY.format(date);

/** is the moment today, on the kingdom's calendar (not the visitor's)? */
export const isKingdomToday = (date: Date, now = new Date()): boolean => DAY.format(date) === DAY.format(now);
