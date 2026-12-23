import { describe, expect, it } from 'vitest';
import { KINGDOM_ZONE, isKingdomToday, ourZone, zoneName } from './kingdom-zone';

const clock = (iso: string, locale: string) =>
  new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', timeZone: KINGDOM_ZONE, ...zoneName(locale) }).format(
    new Date(iso),
  );

describe('the kingdom\'s time zone', () => {
  it('is said in English only – its players live in many countries', () => {
    expect(clock('2026-12-22T13:02:00Z', 'en-GB')).toBe('14:02 CET');
    expect(clock('2026-12-22T13:02:00Z', 'sk-SK')).toBe('14:02');
  });

  it('names "our time" of the day it is about, in English only', () => {
    expect(ourZone('en-GB', '2026-12-22T13:02:00Z')).toBe(' (CET)');
    expect(ourZone('en-GB', '2027-07-01T13:02:00Z')).toBe(' (CEST)');
    expect(ourZone('sk-SK', '2026-12-22T13:02:00Z')).toBe('');
  });

  it('decides what is today, whatever the visitor\'s own zone', () => {
    const now = new Date('2026-12-22T23:30:00Z'); // 0:30 on the 23rd in the kingdom
    expect(isKingdomToday(new Date('2026-12-22T23:10:00Z'), now)).toBe(true);
    expect(isKingdomToday(new Date('2026-12-22T22:50:00Z'), now)).toBe(false);
  });
});
