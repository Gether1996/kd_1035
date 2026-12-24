import { ITEMS, blueprints, parsePieces, pieceCost, stepsOf, writePieces } from './items';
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

  const KVK = ['hammer-of-the-sun-and-moon', 'the-hydras-blast', 'sacred-dominion', 'ancestral-mask-of-night', 'helm-of-the-conqueror', 'pride-of-the-khan'];

  it('a KvK piece takes most of the material its Iconic tiers take', () => {
    for (const item of ITEMS.filter(({ id }) => KVK.includes(id))) {
      const main = TYPES.reduce((a, b) => (item.iconic![0][a] >= item.iconic![0][b] ? a : b));
      expect(item.cost![main], item.id).toBe(item.slot === 'weapon' ? 70 : 50);
    }
  });

  it('lists every piece once, with costs that make sense', () => {
    for (const { id, slot, cost, gold, iconic } of ITEMS) {
      const sum = (c: Cost) => TYPES.reduce((n, type) => n + c[type], 0);
      if (cost) {
        expect([15, 25, 35, 40, 60, 80, 90, 100, 120], id).toContain(sum(cost));
        expect([15, 20, 30, 50], id).toContain(gold);
      }
      expect(cost ?? iconic, id).not.toBeNull();
      if (!iconic) continue;
      const kvk = KVK.includes(id);
      const sums = { weapon: kvk ? [30, 55, 75, 120] : [20, 35, 50, 80], helmet: kvk ? [25, 30, 55, 90] : [15, 20, 35, 60] };
      const expected = { ...sums, chest: [15, 20, 35, 60], legs: [15, 20, 35, 60], gloves: [10, 15, 20, 40], boots: [10, 15, 20, 40], accessory: [35, 50, 70, 100] };
      expect(iconic.map(sum), id).toEqual(expected[slot]);
    }
    expect(new Set(ITEMS.map((item) => item.id)).size).toBe(ITEMS.length);
  });

  it('adds up crafting and Iconic tiers', () => {
    const [craftHorn, hornAll, hammer, one] = parsePieces('horn-of-fury.horn-of-fury~15.hammer-of-the-sun-and-moon~23.hope-cloak~12');
    expect(pieceCost(craftHorn)).toEqual(cost({ leather: 40, iron: 40, ebony: 40 }));
    // II 10/10/15, III 15/15/20, IV 20/30/20, V 40/30/30
    expect(pieceCost(hornAll)).toEqual(cost({ leather: 85, iron: 85, ebony: 85 }));
    expect(pieceCost(hammer)).toEqual(cost({ leather: 5, iron: 45, ebony: 5 }));
    expect(pieceCost(one)).toEqual(cost({ iron: 15 }));
    expect([craftHorn, hornAll, hammer, one].map(blueprints)).toEqual([1, 4, 1, 1]);
  });

  it('offers only the steps whose cost is known and keeps them in the address', () => {
    const steps = (id: string) => stepsOf(ITEMS.find((item) => item.id === id)!);
    expect(steps('hope-cloak')).toEqual(['craft', '12', '13', '14', '15', '23', '24', '25', '34', '35', '45']);
    expect(steps('sacred-dominion')).toContain('craft');
    expect(steps('timeless-amber')).toEqual(['craft']);
    expect(writePieces(parsePieces('hope-cloak.horn-of-fury~14'))).toBe('hope-cloak.horn-of-fury~14');
    // nonsense: unknown pieces skipped, impossible steps the first possible one
    expect(writePieces(parsePieces('x~14.hope-cloak~41.sacred-dominion.timeless-amber~12'))).toBe('hope-cloak.sacred-dominion.timeless-amber');
    expect(writePieces(parsePieces(''))).toBeUndefined();
  });
});
