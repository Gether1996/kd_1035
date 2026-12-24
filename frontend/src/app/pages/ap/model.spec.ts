import { clean, forts, number } from './model';

describe('action points for forts', () => {
  const plan = { now: 0, potions: [0, 0, 0, 0], days: 0, bonus: 0, fort: 150, target: 0 };

  it('adds the bar, the potions and the refill', () => {
    expect(forts({ ...plan, now: 1000, potions: [2, 3, 1, 1] })).toEqual({
      fromPotions: 1900,
      fromRefill: 0,
      total: 2900,
      forts: 19,
      left: 50,
      missing: 0,
    });
    // 1 AP in 45 s = 80 an hour = 1920 a day
    expect(forts({ ...plan, days: 1 }).fromRefill).toBe(1920);
    expect(forts({ ...plan, days: 5, bonus: 10 }).fromRefill).toBe(10_560);
    expect(forts({ ...plan, days: 12.5, bonus: 15 }).fromRefill).toBe(27_600);
  });

  it('says what a target still needs', () => {
    expect(forts({ ...plan, now: 1000, fort: 300, target: 10 })).toMatchObject({ forts: 3, left: 100, missing: 2000 });
    expect(forts({ ...plan, now: 3000, fort: 300, target: 10 }).missing).toBe(0);
  });

  it('survives an empty price of a fort', () => {
    expect(forts({ ...plan, now: 500, fort: 0, target: 5 })).toMatchObject({ forts: 0, left: 500, missing: 0 });
  });

  it('keeps only what can be a number', () => {
    expect(['1 200', '-5', 'abc', '1234567'].map((text) => clean(text))).toEqual(['1200', '5', '', '123456']);
    expect(['2,', '2,5', '1.2.3', ',5', '12,345'].map((text) => clean(text, true))).toEqual(['2,', '2,5', '1.23', ',5', '12,34']);
    expect(['2,', '2,5', '', ','].map(number)).toEqual([2, 2.5, 0, 0]);
  });
});
