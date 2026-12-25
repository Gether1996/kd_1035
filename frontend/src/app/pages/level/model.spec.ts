import { STEPS, TARGETS, reached, stars, targetFor, xpBetween, xpOf } from './model';

describe('levels of a commander', () => {
  it('has the totals of the sources', () => {
    expect(STEPS.legendary).toHaveLength(59);
    const totals = (rarity: 'legendary' | 'epic') => [10, 20, 30, 37, 40, 50, 60].map((level) => xpBetween(rarity, 1, level));
    expect(totals('legendary')).toEqual([56_400, 561_000, 1_794_600, 3_768_600, 5_442_600, 22_482_600, 50_682_600]);
    expect(totals('epic')).toEqual([47_000, 467_500, 1_495_500, 3_140_500, 4_535_500, 18_735_500, 42_235_500]);
    expect([STEPS.legendary[0], STEPS.legendary[58], STEPS.epic[0], STEPS.epic[58]]).toEqual([120, 2_820_000, 100, 2_350_000]);
    expect(STEPS.epic.every(Number.isInteger)).toBe(true);
  });

  it('says how far the XP goes: one short, exact, more than the target', () => {
    expect(xpBetween('legendary', 59, 60)).toBe(2_820_000);
    expect(reached('legendary', 59, 60, 2_819_999)).toBe(59);
    expect(reached('legendary', 59, 60, 2_820_000)).toBe(60);
    expect(reached('legendary', 1, 20, 1e12)).toBe(20);
    expect(reached('epic', 1, 20, 100)).toBe(2);
    expect(reached('legendary', 40, 50, 0)).toBe(40);
  });

  it('adds up the tomes', () => {
    expect(xpOf([1, 1, 1, 1, 1, 1, 1])).toBe(86_600);
    expect(xpOf([])).toBe(0);
  });

  it('takes the next target when the wanted one is not over the level', () => {
    expect(targetFor(37, 50)).toBe(50);
    expect(targetFor(50, 50)).toBe(60);
    expect(targetFor(37, 45)).toBe(40);
    expect(targetFor(60, 60)).toBeNull();
    expect(TARGETS.map(stars)).toEqual([2, 3, 4, 5, 6]);
  });
});
