import { armoryIndex } from '../../core/armory';
import { ARMORY } from '../../core/armory-testing';
import { March } from '../../core/kvk-api';
import { alignAccessories, buildRows, closest, commanderRows, statRowsOf } from './compare';

const march = (change: Partial<March> = {}): March => ({
  id: 1,
  position: 1,
  kind: 'cavalry',
  primary: 'Attila',
  secondary: 'Takeda Shingen',
  primary_skills: '5555',
  secondary_skills: '5511',
  ...change,
});
const index = armoryIndex(ARMORY);

describe('two marches compared', () => {
  it('begins with the own march of the same type and primary, then of the type, then the first', () => {
    const first = march({ id: 1, kind: 'archer', primary: 'Ashurbanipal' });
    const type = march({ id: 2, primary: 'Xiang Yu' });
    const both = march({ id: 3 });
    expect(closest([first, type, both], march())?.id).toBe(3);
    expect(closest([first, type], march())?.id).toBe(2);
    expect(closest([first], march())?.id).toBe(1);
    expect(closest([], march())).toBeUndefined();
  });

  it('the same commander with other skills is a difference; a bonus not filled in is not 0', () => {
    expect(commanderRows(march(), march({ secondary_skills: '5555' })).map((r) => r.cells.same)).toEqual([true, false]);
    const stats = statRowsOf(march({ attack: 10, damage: null }), march({ attack: 10, damage: 0 }));
    expect(stats.map((r) => [r.cells.mine, r.cells.other, r.cells.same])).toEqual([
      [10, 10, true],
      [null, null, true],
      [null, null, true],
      [null, 0, false],
    ]);
  });

  it('crit and iconic make an item different; an item the catalog dropped shows as empty, but is not called the same', () => {
    const weapon = (crit: boolean, iconic: number) => ({ weapon: { item: 'sacred-dominion', crit, iconic } });
    const row = (a: Partial<March>, b: Partial<March>) => buildRows(index, march(a), march(b)).gear[0].cells;
    expect(row({ gear: weapon(true, 2) }, { gear: weapon(true, 2) }).same).toBe(true);
    expect(row({ gear: weapon(true, 2) }, { gear: weapon(false, 2) }).same).toBe(false);
    expect(row({ gear: weapon(true, 2) }, { gear: weapon(true, 3) }).same).toBe(false);
    expect(row({ gear: { weapon: { item: 'gone', crit: true, iconic: 0 } } }, {})).toEqual({ mine: null, other: null, same: false });
    expect(row({}, {}).same).toBe(true);
  });

  it('the accessories have no order', () => {
    const ring = { item: 'ring-of-doom', crit: false, iconic: 0 };
    const horn = { item: 'horn', crit: true, iconic: 1 };
    expect(alignAccessories({ accessory1: horn, accessory2: ring }, { accessory1: ring, accessory2: horn })).toEqual({ accessory1: ring, accessory2: horn });
    // one accessory in the other place, the other place empty
    expect(alignAccessories({ accessory2: ring }, { accessory1: ring })).toEqual({ accessory1: ring });
    // nothing in common stays as it is
    expect(alignAccessories({ accessory1: horn }, { accessory2: ring })).toEqual({ accessory1: horn });
  });

  it("counts both for the troops of the other player's march, also when its type names none", () => {
    const gear = { weapon: { item: 'sacred-dominion', crit: false, iconic: 0 } };
    const rows = buildRows(index, march({ kind: 'archer', gear }), march({ kind: 'conquering', gear }));
    expect(rows.troop).toBe('cavalry');
    expect(rows.totals.map((r) => [r.stat, r.cells.mine, r.cells.other])).toEqual([
      ['attack', 25, 25],
      ['defense', 0, 0],
      ['health', 0, 0],
    ]);
  });

  it('a formation the catalog dropped is not called the same as none', () => {
    const same = (a: string, b: string) => buildRows(index, march({ formation: a }), march({ formation: b })).formation.same;
    expect([same('delta', 'delta'), same('delta', ''), same('gone', '')]).toEqual([true, false, false]);
  });

  it('an inscription the catalog dropped is not called the same as none', () => {
    const rows = buildRows(index, march({ inscriptions: ['gone'] }), march({ inscriptions: [] })).inscriptions;
    expect(rows.some((r) => r.cells.same)).toBe(false);
  });

  it('the inscriptions of an armament are the same in any order', () => {
    const rows = (a: string[], b: string[]) =>
      buildRows(index, march({ inscriptions: a }), march({ inscriptions: b })).inscriptions.map((r) => r.cells.same);
    expect(rows(['u-emblem-enduring', 'u-emblem-watchmen'], ['u-emblem-watchmen', 'u-emblem-enduring'])).toEqual([true, true, true, true]);
    expect(rows(['delta-scroll-thrasher'], [])).toEqual([false, true, true, true]);
  });
});
