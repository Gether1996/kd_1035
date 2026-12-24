import { EVENTS, EventId, GAINS, Gains, Stop, WORTH } from './data';
import { digits, gainsOf, plan, rate, worth } from './model';

const event = (id: EventId) => EVENTS.find((e) => e.id === id)!;
const stopsOf = (budget: number, each: Gains = WORTH, runs = {}) =>
  Object.fromEntries(plan(budget, each, runs).picks.map((pick) => [pick.event.id, pick.stops.map((stop) => stop.at)]));

describe('gem planner', () => {
  it('every stop costs more and gives more than the one before', () => {
    for (const { id, stops } of EVENTS)
      stops.slice(1).forEach((stop, i) => {
        expect(stop.cost, `${id} ${stop.at}`).toBeGreaterThan(stops[i].cost);
        for (const gain of GAINS) expect(stop.gains[gain], `${id} ${stop.at} ${gain}`).toBeGreaterThanOrEqual(stops[i].gains[gain]);
      });
  });

  it('ten Wheel spins need a whole stack of tickets', () => {
    expect(stopsOf(4399, { heads: 1000, materials: 0, fragments: 0, hours: 0 })).toEqual({});
    expect(stopsOf(4400, { heads: 1000, materials: 0, fragments: 0, hours: 0 })).toEqual({ wheel: [10] });
  });

  it('counts only the hammers that have to be bought', () => {
    const [five, ten] = event('hunt').stops;
    expect(five.cost).toBeCloseTo(7500);
    expect(ten.cost).toBeCloseTo(21_000);
    // the free ones make no difference to how good the bought ones are
    expect(rate(five, WORTH)).toBeCloseTo(rate(ten, WORTH));
  });

  it('a further stop can be better than the one in between', () => {
    const [ten, seventy, hundred] = event('egg').stops;
    const step = (a: Stop, b: Stop) => (worth(b.gains, WORTH) - worth(a.gains, WORTH)) / (b.cost - a.cost);
    expect(step(ten, seventy)).toBeLessThan(step(seventy, hundred));
    expect(stopsOf(60_000, { ...WORTH, heads: 0 })['egg']).toEqual([100, 10]);
  });

  it('spends little gems on the first stops', () => {
    // 300 a day for 8 weeks
    expect(stopsOf(16_800, WORTH, { wheel: 1 })).toEqual({ egg: [10, 10], box: [1], wheel: [10] });
    expect(stopsOf(3599, WORTH, { wheel: 0 })).toEqual({ box: [1] });
    expect(stopsOf(2000)).toEqual({});
  });

  it('leaves out what the player does not want or what is not worth its gems', () => {
    expect(stopsOf(500_000, { heads: 0, materials: 0, fragments: 0, hours: 0 })).toEqual({});
    expect(Object.keys(stopsOf(500_000, { heads: 1000, materials: 0, fragments: 0, hours: 0 }))).toEqual(['wheel']);
    expect(stopsOf(500_000, WORTH, { wheel: 0 })['wheel']).toBeUndefined();
    // a head for 300 gems: only the first stop costs less
    expect(stopsOf(500_000, { heads: 300, materials: 0, fragments: 0, hours: 25 })['wheel']).toEqual([10, 10, 10, 10]);
  });

  it.each([5000, 9999, 16_800, 40_000, 77_400, 117_600, 200_000, 400_000])('finds the best of all combinations for %i gems', (budget) => {
    for (const each of [WORTH, { heads: 600, materials: 1500, fragments: 400, hours: 20 }, { heads: 2000, materials: 0, fragments: 0, hours: 0 }]) {
      const small = { wheel: 2, egg: 2, hunt: 1, box: 1 };
      let best = 0;
      const runs = EVENTS.flatMap((e) => Array.from({ length: small[e.id] }, () => e.stops));
      const go = (i: number, cost: number, extra: number): void => {
        if (cost > budget) return;
        best = Math.max(best, extra);
        if (i === runs.length) return;
        go(i + 1, cost, extra);
        for (const stop of runs[i]) go(i + 1, cost + stop.cost, extra + worth(stop.gains, each) - stop.cost);
      };
      go(0, 0, 0);
      const found = plan(budget, each, small);
      expect(found.extra).toBeCloseTo(best, 4);
      expect(found.cost).toBeLessThanOrEqual(budget);
      expect(worth(gainsOf(found.picks), each) - found.cost).toBeCloseTo(best, 4);
    }
  });

  it('is quick enough to count on every key', () => {
    const start = performance.now();
    for (let i = 0; i < 20; i++) plan(400_000 + i, WORTH);
    expect(performance.now() - start).toBeLessThan(2000);
  });

  it('reads a whole number', () => {
    expect(['1 000x', '007', '-5', '', undefined, '0', '123456789'].map(digits)).toEqual(['1000', '7', '5', '', '', '0', '1234567']);
  });
});
