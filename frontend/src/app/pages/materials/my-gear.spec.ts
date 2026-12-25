import { March } from '../../core/kvk-api';
import { nextSteps } from './my-gear';
import { Bag } from './model';

const march = (primary: string, ...items: [string, number][]) =>
  ({ primary, gear: Object.fromEntries(items.map(([item, iconic], i) => [`slot${i}`, { item, iconic, crit: false }])) }) as unknown as March;
const gold = (leather: number, iron: number, ebony: number): Bag => ({ leather: [0, 0, 0, 0, leather], iron: [0, 0, 0, 0, iron], ebony: [0, 0, 0, 0, ebony], bone: [] });

describe('what the bag is enough for', () => {
  it('takes the next tier only, one row for the same piece at the same tier', () => {
    const marches = [march('Attila', ['hope-cloak', 1]), march('Qin', ['hope-cloak', 1], ['hope-cloak', 2])];
    const { enough, closest } = nextSteps(marches, gold(0, 15, 0), []);
    expect(enough.map((s) => [s.item.id, s.step, s.marches])).toEqual([['hope-cloak', '12', ['Attila', 'Qin']]]);
    // I to II took nothing away: each piece against the whole bag; II to III is 5 leather and 5 ebony short
    expect(closest.map((s) => [s.step, s.missing])).toEqual([['23', 10]]);
  });

  it('leaves out what is not awakened, is at V, has no cost of ours or is not known', () => {
    const worn = march('Attila', ['hope-cloak', 0], ['hope-cloak', 5], ['witchs-deadwood-crown', 1], ['something', 2]);
    expect(nextSteps([worn, { primary: 'Qin' } as March], gold(99, 99, 99), [])).toEqual({ enough: [], closest: [] });
  });

  it('counts the chests in and says so; the closest three by what is missing', () => {
    const { enough } = nextSteps([march('Attila', ['hope-cloak', 1])], gold(0, 10, 0), [0, 0, 0, 0, 5]);
    expect(enough[0].chests).toBe(true);
    const many = march('Attila', ['hope-cloak', 4], ['hope-cloak', 3], ['hope-cloak', 2], ['hope-cloak', 1]);
    expect(nextSteps([many], gold(0, 1, 0), []).closest.map((s) => s.step)).toEqual(['12', '23', '34']);
  });
});
