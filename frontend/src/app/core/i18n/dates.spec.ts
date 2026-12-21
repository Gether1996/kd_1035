import { dayMonth, dayMonthOf, dayMonthOfIso, monthStyle } from './dates';

describe('dates', () => {
  it('numbers in Slovak and Czech, the month as a word in English', () => {
    expect(dayMonth(23, 12, 'sk-SK')).toBe('23. 12.');
    expect(dayMonth(2, 1, 'cs-CZ', 2027)).toBe('2. 1. 2027');
    expect(dayMonth(2, 1, 'en-GB', 2027)).toBe('2 Jan 2027');
    expect(dayMonthOfIso('2026-12-23', 'en-GB')).toBe('23 Dec');
    expect(dayMonthOf(new Date(2026, 11, 23, 5), 'sk-SK', true)).toBe('23. 12. 2026');
    expect([monthStyle('cs-CZ'), monthStyle('en-GB')]).toEqual(['numeric', 'short']);
  });
});
