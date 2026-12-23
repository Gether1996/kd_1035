import { ITEMS } from './items';
import { Bag, Cost, TYPES, add, craft, goal, parseCounts, spare, total, writeCounts } from './model';

const none = [0, 0, 0, 0, 0];
const bag = (part: Partial<Record<keyof Bag, number[]>>): Bag => ({ leather: none, iron: none, ebony: none, bone: none, ...part });
const cost = (part: Partial<Cost>): Cost => ({ leather: 0, iron: 0, ebony: 0, bone: 0, ...part });

/** every way to hand the chests out: each one opened for one of the needs (or left), then 4 : 1 – the slow truth */
function bruteMissing(chests: number[], needs: number[]): number {
  const open = chests.flatMap((n, tier) => Array<number>(n).fill(4 ** tier));
  let best = Infinity;
  const walk = (i: number, given: number[]) => {
    if (i === open.length) {
      best = Math.min(best, needs.reduce((sum, need, t) => sum + Math.max(0, Math.ceil((need - given[t]) / 256)), 0));
      return;
    }
    needs.forEach((_, t) => walk(i + 1, given.map((g, j) => (j === t ? g + open[i] : g))));
  };
  walk(0, needs.map(() => 0));
  return best;
}

describe('equipment materials', () => {
  it("counts Gether's bag of 9. 11. 2026 like /mats-count", () => {
    const types = bag({ leather: [857, 40, 23, 2, 23], iron: [99, 40, 18, 4, 34], ebony: [122, 34, 20, 7, 25] });
    const chests = [300, 405, 153, 67, 27];
    expect([types.leather, types.iron, types.ebony, chests].map((c) => craft(c).gold)).toEqual([28, 37, 29, 60]);
    expect(total(types, chests)).toBe(155);
  });

  it('crafts up tier by tier and keeps the rest', () => {
    expect(craft([5, 3, 3, 3, 0])).toEqual({ gold: 1, left: [1, 0, 0, 0] });
    expect(craft([3, 3, 3, 3, 2])).toEqual({ gold: 2, left: [3, 3, 3, 3] });
  });

  it('never mixes types and never opens a chest twice', () => {
    expect(total(bag({ leather: [0, 0, 0, 2, 0], iron: [0, 0, 0, 2, 0] }), none)).toBe(0);
    // two purple chests finish one of the two, not both
    expect(total(bag({ leather: [0, 0, 0, 2, 0], iron: [0, 0, 0, 2, 0] }), [0, 0, 0, 2, 0])).toBe(1);
    expect(total(bag({ leather: [0, 0, 0, 2, 0], iron: [0, 0, 0, 2, 0] }), [0, 0, 0, 4, 0])).toBe(2);
    expect(goal(bag({}), [0, 0, 0, 0, 1], cost({ leather: 1, iron: 1 })).missing).toBe(1);
  });

  it('says what a goal lacks, with the chests and without them', () => {
    const own = bag({ leather: [0, 0, 0, 0, 8], iron: [0, 0, 0, 0, 40], ebony: [0, 0, 0, 2, 9] });
    const hope = cost({ leather: 10, iron: 40, ebony: 10 });
    expect(goal(own, none, hope)).toEqual({ lacks: cost({ leather: 2, ebony: 1 }), missing: 3 });
    expect(goal(own, [0, 0, 0, 2, 2], hope)).toEqual({ lacks: cost({ leather: 2, ebony: 1 }), missing: 0 });
    // a spare legendary of another type does not help
    expect(goal(bag({ bone: [0, 0, 0, 0, 99] }), none, hope).missing).toBe(60);
  });

  it('hands the chests out as well as trying every way does', () => {
    let seed = 7;
    const random = (n: number) => (seed = (seed * 48271) % 2147483647) % n;
    for (let round = 0; round < 150; round++) {
      const chests = [random(3), random(3), random(2), random(2), random(2)];
      const needs = [random(700), random(300), random(60)];
      expect(Math.max(0, -spare(chests, needs)), JSON.stringify({ chests, needs })).toBe(bruteMissing(chests, needs));
    }
  });

  it('adds costs up and reads the address back', () => {
    expect(add([cost({ leather: 10, iron: 40 }), cost({ iron: 5 })])).toEqual(cost({ leather: 10, iron: 45 }));
    expect(writeCounts([857, 0, 23, 0, 0])).toBe('857..23');
    expect(parseCounts('857..23')).toEqual([857, 0, 23, 0, 0]);
    expect(writeCounts(none)).toBeUndefined();
    for (const bad of [undefined, 'abc', '-5', '1.2.3.4.5.6', '99999999', '1e5']) expect(parseCounts(bad), bad).toEqual(none);
  });

  it('every piece on the list has a whole cost', () => {
    for (const item of ITEMS) {
      const sum = TYPES.reduce((n, type) => n + item.cost[type], 0);
      expect([40, 60, 90, 120], item.id).toContain(sum);
      expect([15, 20, 50], item.id).toContain(item.gold);
    }
    expect(new Set(ITEMS.map((item) => item.id)).size).toBe(ITEMS.length);
  });
});
