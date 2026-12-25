import { PAIRS as SKIN_PAIRS } from '../skins/model';
import { ROSTER } from '../skins/roster';
import { EQUIPMENT, NO_BONUSES, PAIRS, compare, pairOf, parseBonuses, parsePercent, score, writeBonuses, commandersOf } from './model';

describe('armament bonuses', () => {
  const gang = pairOf('achilles-gang-gamchan')!;

  it("turns every bonus into attack by Davor's weights", () => {
    // 1% all damage = 2.05% health = 2.31% defense = 2.47% attack
    expect(score(gang.worth.top, { ...NO_BONUSES, damage: 1 })).toBeCloseTo(2.47);
    expect(score(gang.worth.top, { ...NO_BONUSES, health: 2.05 })).toBeCloseTo(2.47);
    expect(score(gang.worth.top, { ...NO_BONUSES, defense: 2.31 })).toBeCloseTo(2.47);
    expect(score(gang.worth.top, { ...NO_BONUSES, attack: 2.47 })).toBeCloseTo(2.47);
    expect(score(gang.worth.budget, { ...NO_BONUSES, damage: 1 })).toBeCloseTo(2.26);
  });

  it('names the better one, or nobody when they are too close', () => {
    const attack = { ...NO_BONUSES, attack: 3.5 };
    const damage = { ...NO_BONUSES, damage: 1.5 };
    expect(compare(gang.worth.top, attack, damage)).toMatchObject({ better: 'b' });
    expect(compare(gang.worth.top, damage, attack)).toMatchObject({ better: 'a' });
    expect(compare(gang.worth.top, attack, { ...attack, attack: 3.6 }).better).toBeNull();
  });

  it('has sane weights and its own id for every pair', () => {
    for (const pair of PAIRS) {
      for (const set of EQUIPMENT) {
        const { defense, health, damage } = pair.worth[set];
        expect(defense, pair.id).toBeGreaterThan(0.7);
        expect(defense, pair.id).toBeLessThan(1.45);
        expect(health, pair.id).toBeGreaterThan(0.85);
        expect(health, pair.id).toBeLessThan(1.7);
        expect(damage, pair.id).toBeGreaterThan(1.5);
        expect(damage, pair.id).toBeLessThan(3.5);
      }
    }
    expect(new Set(PAIRS.map((pair) => pair.id)).size).toBe(PAIRS.length);
  });

  it('agrees with the weights the skin comparator got from battles', () => {
    // its marches wear full legendary equipment, so they lie between the two sets here
    const same: Record<string, string> = {
      'arthur-ivan': 'arthur-ivan',
      'achilles-gang': 'achilles-gang-gamchan',
      'attila-achilles': 'attila-achilles',
      'suntzu-ivar': 'sun-tzu-prime-ivar',
      'baiqi-liuche': 'bai-qi-liu-che',
      'baiqi-vercingetorix': 'bai-qi-vercingetorix',
      'suntzu-liuche': 'sun-tzu-prime-liu-che',
      'qin-yiss': 'qin-shi-huang-yi-seong-gye',
      'qin-zhuge': 'qin-shi-huang-zhuge-liang',
    };
    for (const [skinId, id] of Object.entries(same)) {
      const { attack, ...rest } = SKIN_PAIRS.find((pair) => pair.id === skinId)!.worth;
      for (const stat of ['defense', 'health'] as const) {
        const ours = EQUIPMENT.map((set) => pairOf(id)!.worth[set][stat]);
        expect(rest[stat] / attack, `${id} ${stat}`).toBeGreaterThan(Math.min(...ours) * 0.93);
        expect(rest[stat] / attack, `${id} ${stat}`).toBeLessThan(Math.max(...ours) * 1.07);
      }
    }
  });

  it('reads what players type and the address', () => {
    expect(parsePercent('2,5')).toBe(2.5);
    expect(parsePercent(' 3.25 %')).toBe(3.25);
    for (const bad of ['', 'abc', '1.2.3', '.']) expect(parsePercent(bad), bad).toBe(0);
    expect(parsePercent('999')).toBe(30);
    const bonuses = { attack: 2.5, defense: 0, health: 1.8, damage: 0 };
    expect(writeBonuses(bonuses)).toBe('2.5__1.8');
    expect(parseBonuses('2.5__1.8')).toEqual(bonuses);
    expect(writeBonuses(NO_BONUSES)).toBeUndefined();
    for (const bad of [undefined, 'x', '1_2_3_4_5', '-1']) expect(parseBonuses(bad)).toEqual(NO_BONUSES);
  });

  it('knows every commander by the name the marches use', () => {
    const roster = new Set<string>(Object.values(ROSTER).flat());
    expect(PAIRS.flatMap(commandersOf).filter((name) => !roster.has(name))).toEqual([]);
  });
});
