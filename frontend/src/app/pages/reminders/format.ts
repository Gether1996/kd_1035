import { Dict } from '../../core/i18n/sk';
import { KINGDOM_ZONE } from '../../core/kingdom-zone';

type Texts = Dict['reminders'];

/** Not minutes: 18:00 our time on the day before the start – 7 h before a game event (00:00 UTC) in winter, 8 h in
 * summer. Same as EVENING_BEFORE in backend/kingdom/models.py. */
export const EVENING_BEFORE = -18 * 60;

/** Sort key of reminder times: the evening before goes where it falls for a game event (7–8 h). */
export function leadOrder(minutes: number): number {
  return minutes === EVENING_BEFORE ? 7 * 60 + 30 : minutes;
}

/** Slovak and Czech plural: 1 → one, 2–4 → few, 5+ → many ("{n}" is replaced by the number). */
export function plural(n: number, [one, few, many]: string[]): string {
  return (n === 1 ? one : n >= 2 && n <= 4 ? few : many).replace('{n}', String(n));
}

/** Days, hours and minutes without the zero parts: 90 → "1 h 30 min", 1800 → "1 deň 6 h", 2880 → "2 dni".
 * The backend writes the same in its messages (accounts/reminders.py duration()). */
export function duration(minutes: number, t: Texts): string {
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const rest = minutes % 60;
  const parts = [days ? plural(days, t.days) : '', hours ? `${hours} h` : '', rest ? `${rest} min` : ''];
  return parts.filter(Boolean).join(' ') || '0 min';
}

/** "CET/CEST": whose 18:00 it is, in winter and in summer (the event may be after the change) – only the English label
 * says it */
const zone = () => {
  const names = [0, 6].map(
    (month) =>
      new Intl.DateTimeFormat('en-GB', { timeZone: KINGDOM_ZONE, timeZoneName: 'short' })
        .formatToParts(new Date(Date.UTC(2026, month, 15)))
        .find((part) => part.type === 'timeZoneName')!.value,
  );
  return [...new Set(names)].join('/');
};

/** 0 → "pri začiatku", 10 → "10 min vopred", 1500 → "1 deň 1 h vopred", 2880 → "2 dni vopred",
 * EVENING_BEFORE → "deň vopred o 18:00". */
export function reminderLabel(minutes: number, t: Texts): string {
  if (minutes === EVENING_BEFORE) return t.evening.replace('{zone}', zone());
  return minutes ? t.before.replace('{time}', duration(minutes, t)) : t.atStart;
}

/** 0 → "jednorazovo", 1 → "denne", 7 → "každý týždeň", 14 → "každé 2 týždne", 10 → "každých 10 dní". */
export function repeatLabel(days: number, t: Texts): string {
  if (!days) return t.repeat.once;
  if (days === 1) return t.repeat.daily;
  if (days === 7) return t.repeat.weekly;
  if (days % 7 === 0) return plural(days / 7, t.repeat.weeks);
  return plural(days, t.repeat.every);
}
