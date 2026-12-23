import { COSTS, Skill, afford, aim, pairUp, parseLevels, plan } from './model';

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

  it('has a worst case once an upgrade can land elsewhere', () => {
    expect(heads('1111', '5511')).toEqual([190, 690]);
    // the third skill to 4: at worst the fourth is full by then and only one level of the third is left
    expect(heads('5511', '5541')).toEqual([140, 420]);
    expect(plan('legendary', skills('5511', '5541')).worst.upgrades).toBe(7);
  });

  /** every order in which the game can hand out the upgrades */
  function extremes(now: number[], target: number[]): [number, number] {
    if (now.every((level, i) => level >= target[i])) return [0, 0];
    let best = Infinity;
    let worst = 0;
    now.forEach((level, i) => {
      if (!level || level === 5) return;
      const [b, w] = extremes(now.map((l, j) => (j === i ? l + 1 : l)), target);
      best = Math.min(best, b + 1);
      worst = Math.max(worst, w + 1);
    });
    return [best, worst];
  }

  it.each([
    ['3300', '5400'],
    ['4311', '5411'],
    ['4431', '5541'],
    ['5333', '5444'],
    ['2210', '3310'],
    ['5511', '5522'],
  ])('best and worst of %s → %s match trying every order', (now, target) => {
    const { best, worst } = plan('legendary', skills(now, target));
    expect([best.upgrades, worst.upgrades]).toEqual(extremes([...now].map(Number), [...target].map(Number)));
  });

  it('needs nothing at the target', () => {
    expect(heads('5511', '5511')).toEqual([0, 0]);
  });

  it('marks the sixteen steps', () => {
    const states = plan('legendary', skills('5110', '5510')).steps.map((s) => s.state);
    expect(states).toEqual([
      ...Array(4).fill('done'),
      ...Array(4).fill('need'),
      ...Array(4).fill('maybe'),
      ...Array(4).fill('locked'),
    ]);
  });

  it('counts how far own sculptures reach', () => {
    expect(afford('legendary', skills('5511', '5555'), 200)).toEqual({ upgrades: 4, left: 10 });
    expect(afford('legendary', skills('1000', '5000'), 1000)).toEqual({ upgrades: 4, left: 950 });
    expect(afford('legendary', skills('5511', '5555'), 44)).toEqual({ upgrades: 0, left: 44 });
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
