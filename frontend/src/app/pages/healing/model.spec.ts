import { COSTS, HELP_SECONDS, KINDS, MAX_HELPS, TIERS, batch, percent } from './model';

describe('healing batch', () => {
  it('is what the helps take off, sped up by the bonus', () => {
    expect(batch(5, 'infantry', 100, 30, 5)).toEqual({ troops: 2700, seconds: 5400, costs: [864_000, 864_000, 0, 432_000] });
    expect(batch(4, 'cavalry', 100, 30, 5)).toEqual({ troops: 3600, seconds: 5400, costs: [432_000, 0, 324_000, 28_800] });
    expect(batch(5, 'archer', 100, 30, 0).troops).toBe(900);
    expect(batch(4, 'infantry', 30, 10, 5).troops).toBe(780);
    // never more than the helps cover
    expect(batch(5, 'infantry', 0, 1, 1).troops).toBe(18);
    expect(batch(5, 'infantry', 0, 0, 5).troops).toBe(0);
  });

  it('1% of the time left is never more than the minimum of a help', () => {
    for (const seconds of HELP_SECONDS) expect((MAX_HELPS * seconds) / 100).toBeLessThanOrEqual(seconds);
  });

  it('keeps a bonus below 1000%', () => {
    expect(['82,5', '82.55', '999999', '1234,5', ',5', 'x'].map(percent)).toEqual(['82,5', '82.55', '999', '123,5', ',5', '']);
  });

  it('has a price for every type of troops', () => {
    for (const tier of TIERS) for (const kind of KINDS) expect(COSTS[tier][kind].filter(Boolean).length, `${tier} ${kind}`).toBeGreaterThanOrEqual(3);
  });
});
