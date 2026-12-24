import { COSTS, Skill, afford, aim, daysFor, income, pairUp, parseLevels, plan, setLevel } from './model';

const skills = (now: string, target: string): Skill[] => pairUp([...now].map(Number), [...target].map(Number));
const heads = (now: string, target: string, rarity: 'legendary' | 'epic' = 'legendary') => {
  const { best, worst } = plan(rarity, skills(now, target));
  return [best.heads, worst.heads];
};

describe('sculptures for skills', () => {
  it('adds up to the published totals', () => {
    expect(COSTS.legendary.length).toBe(16);
    expect(COSTS.epic.length).toBe(16);
    expect(heads('1111', '5555')).toEqual([690, 690]);
    expect(heads('1111', '5555', 'epic')).toEqual([440, 440]);
  });

  it('is exact while only the wanted skills are open', () => {
    expect(heads('1000', '5000')).toEqual([50, 50]);
    expect(heads('1100', '5500')).toEqual([190, 190]);
    expect(heads('5100', '5500')).toEqual([140, 140]);
    expect(heads('5510', '5550')).toEqual([190, 190]);
    expect(heads('5511', '5555')).toEqual([500, 500]);
  });

  it('is exact with the skill lock, however many skills are open; without it luck decides', () => {
    for (const [now, target, price, unlocked] of [
      ['1111', '5511', 190, 690],
      ['1111', '5551', 380, 690],
      // the lock on the first skill until it is at 5, then on the second
      ['1111', '5411', 150, 690],
      // the third skill to 4: without the lock the fourth may be full by then
      ['5511', '5541', 140, 420],
    ] as const) {
      expect(heads(now, target), `${now} → ${target}`).toEqual([price, price]);
      expect(plan('legendary', skills(now, target)).unlocked.heads).toBe(unlocked);
    }
  });

  it('cannot skip an earlier skill: the second one takes upgrades meant for the third', () => {
    const { best, worst } = plan('legendary', skills('1111', '5151'));
    expect([best.upgrades, worst.upgrades]).toEqual([8, 12]);
    // one level more on the second: the first may take it once it is not at 5
    expect(plan('legendary', skills('4111', '4211')).worst.upgrades).toBe(2);
  });

  /** every order in which the game can hand out the upgrades (levels reached in another order are counted once: millions
   * of orders took seconds, too long on a busy computer) */
  function extremes(now: number[], target: number[], known = new Map<string, [number, number]>()): [number, number] {
    const reached = known.get(now.join(''));
    if (reached) return reached;
    if (now.every((level, i) => level >= target[i])) return [0, 0];
    let best = Infinity;
    let worst = 0;
    now.forEach((level, i) => {
      if (!level || level === 5) return;
      const [b, w] = extremes(now.map((l, j) => (j === i ? l + 1 : l)), target, known);
      best = Math.min(best, b + 1);
      worst = Math.max(worst, w + 1);
    });
    known.set(now.join(''), [best, worst]);
    return [best, worst];
  }

  it.each([
    ['1111', '5511'],
    ['3300', '5400'],
    ['4311', '5411'],
    ['4431', '5541'],
    ['5333', '5444'],
    ['2210', '3310'],
    ['5511', '5522'],
  ])('best and worst of %s → %s match trying every order', (now, target) => {
    const { best, unlocked } = plan('legendary', skills(now, target));
    expect([best.upgrades, unlocked.upgrades]).toEqual(extremes([...now].map(Number), [...target].map(Number)));
  });

  it('the price with the lock is the fewest upgrades that always suffice, counted from the target back', () => {
    const levels = [1, 2, 3, 4, 5];
    const states = levels.flatMap((a) => levels.flatMap((b) => levels.flatMap((c) => levels.map((d) => [a, b, c, d]))));
    for (const target of ['5511', '5151', '1515', '4433', '2222', '1115']) {
      const aimed = [...target].map(Number);
      const needs = new Map(states.filter((s) => s.every((l, i) => l >= aimed[i])).map((s) => [s.join(''), 0]));
      // a state is safe within n when some lock leaves only upgrades that lead to a state safe within n - 1
      for (let n = 1; n <= 16; n++) {
        const safe = states.filter((s) => {
          if (needs.has(s.join(''))) return false;
          return [1, 2, 3, 4].some((lock) => {
            const next = s.flatMap((l, i) => (i < lock && l < 5 ? [s.map((x, j) => (j === i ? l + 1 : x)).join('')] : []));
            return next.length > 0 && next.every((key) => needs.has(key));
          });
        });
        safe.forEach((s) => needs.set(s.join(''), n));
      }
      for (const now of ['1111', '2131', '3121', '5211', '4321', '1141'])
        expect(plan('legendary', skills(now, target)).worst.upgrades, `${now} → ${target}`).toBe(
          needs.get(skills(now, target).map((s) => s.now).join('')),
        );
    }
  });

  it('needs nothing at the target', () => {
    expect(heads('5511', '5511')).toEqual([0, 0]);
  });

  it('marks the sixteen steps', () => {
    expect(plan('legendary', skills('5111', '5151')).steps.filter((s) => s.state === 'maybe').length).toBe(4);
    const states = plan('legendary', skills('5110', '5510')).steps.map((s) => s.state);
    expect(states).toEqual([
      ...Array(4).fill('done'),
      ...Array(4).fill('need'),
      ...Array(4).fill('rest'),
      ...Array(4).fill('locked'),
    ]);
  });

  it('counts how far own sculptures reach', () => {
    expect(afford('legendary', skills('5511', '5555'), 200)).toEqual({ upgrades: 4, left: 10 });
    expect(afford('legendary', skills('1000', '5000'), 1000)).toEqual({ upgrades: 4, left: 950 });
    expect(afford('legendary', skills('5511', '5555'), 44)).toEqual({ upgrades: 0, left: 44 });
    // exactly the price of the first one
    expect(afford('legendary', skills('1000', '5000'), COSTS.legendary[0])).toEqual({ upgrades: 1, left: 0 });
  });

  it('counts the days until the heads come together', () => {
    // VIP 14 and 7,000 gems on both days of More Than Gems
    expect(income(3, 10, 0)).toBe(94);
    expect(daysFor(190, 94)).toBe(57);
    expect(daysFor(28, 28)).toBe(28);
    expect(daysFor(0, 28)).toBe(0);
    expect(daysFor(690, 1)).toBeNull();
  });

  it('locking a skill locks the ones after it', () => {
    expect(setLevel(skills('5432', '5555'), 1, 0)).toEqual(skills('5000', '5000'));
    expect(setLevel(skills('5000', '5000'), 2, 3)).toEqual(skills('5130', '5130'));
  });

  it('reads levels from an address and fits targets to them', () => {
    expect(parseLevels('5100')).toEqual([5, 1, 0, 0]);
    expect(parseLevels('0111')).toBeNull();
    expect(parseLevels('5516')).toBeNull();
    expect(parseLevels(undefined)).toBeNull();
    expect(skills('5300', '1155')).toEqual([{ now: 5, target: 5 }, { now: 3, target: 3 }, { now: 0, target: 0 }, { now: 0, target: 0 }]);
    expect(aim(skills('1100', '1100'), '5511')).toEqual(skills('1100', '5500'));
    expect(aim(skills('1100', '1100'), '5551')).toEqual(skills('1110', '5550'));
  });
});
