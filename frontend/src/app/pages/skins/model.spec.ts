import { DEFAULT_LINEUP, PAIRS, SKINS, improvement, overall, pairFor, pairOf, skinOf, troopFor } from './model';

/** what Davor's City Skin Comparator showed (B vs A, percent) in the videos of WarDaddyChadski (22. 8. and 20. 11. 2026) and
 * ROK with Cao (12/2026) */
const MARCHES: [pair: string, a: string, b: string, shown: number][] = [
  ['arthur-ivan', 'd8', 'a16', 5.25],
  ['arthur-ivan', 'a16', 'd16', 0.01],
  ['arthur-ivan', 'a16', 'cd20', 2.5],
  ['arthur-ivan', 'd8', 'id20', -5.27],
  ['arthur-ivan', 'd8', 'cd10', 1.31],
  ['arthur-ivan', 'd8', 'ch20', 8.42],
  ['arthur-ivan', 'cd20', 'ch20', 0.5],
  ['arthur-ivan', 'ch15', 'ch20', 3.26],
  ['arthur-ivan', 'ca20', 'ch20', 0.51],
  ['achilles-gang', 'd8', 'd16', 5.74],
  ['achilles-gang', 'a12', 'ch20', 7.8],
  ['achilles-gang', 'cd20', 'ch20', 1.7],
  ['attila-david', 'd8', 'ch20', 11.89],
  ['attila-david', 'cd20', 'ch20', 2.99],
  ['attila-david', 'a16', 'd16', 0.61],
  ['gang-ivan', 'd8', 'ch20', 8.99],
  ['gang-ivan', 'cd20', 'ch20', 2.36],
  ['attila-achilles', 'a16', 'd16', 3.44],
  ['suntzu-ivar', 'd8', 'id20', 8.57],
  ['suntzu-ivar', 'a16', 'cd20', -10.74],
  ['baiqi-liuche', 'd8', 'd16', 6.51],
  ['baiqi-liuche', 'a12', 'ch20', -9.39],
  ['baiqi-vercingetorix', 'd8', 'id20', 9.42],
  ['scipio-liuche', 'd8', 'id20', 9.11],
  ['suntzu-liuche', 'a12', 'd16', 1.91],
  ['qin-yiss', 'd8', 'a16', 7.14],
  ['qin-yiss', 'a16', 'd16', -0.55],
  ['qin-zhuge', 'a12', 'id20', -10.06],
  ['alp-hermann', 'd8', 'd16', 7.52],
  ['alp-hermann', 'a12', 'd16', 4.44],
];

const D = DEFAULT_LINEUP;
const LINEUPS: [pairs: readonly string[], a: string, b: string, shown: number][] = [
  [D, 'd8', 'ch20', 0.21],
  [D, 'd8', 'a16', 5.88],
  [D, 'a16', 'd16', 0.19],
  [D, 'a12', 'ch20', -2.6],
  [D.slice(0, 5), 'd8', 'ch20', 1.33],
  [D.slice(0, 5), 'ch15', 'ch20', 1.81],
  [[...D, 'attila-david'], 'd8', 'd16', 6.06],
  [['arthur-ivan', 'qin-zhuge', 'suntzu-ivar', 'baiqi-vercingetorix', 'scipio-liuche'], 'd8', 'id20', 2.61],
  [['arthur-ivan', 'achilles-gang', 'attila-david', 'suntzu-liuche', 'qin-yiss'], 'a16', 'cd20', -2.04],
  // the two worst: one weight per troop type cannot hit every lineup, close to 0 even the sign can differ
  [['arthur-ivan', 'achilles-gang', 'baiqi-liuche', 'alp-hermann', 'qin-yiss'], 'd8', 'ch20', 1.43],
  [['arthur-ivan', 'qin-zhuge', 'suntzu-ivar', 'baiqi-vercingetorix', 'scipio-liuche', 'achilles-gang', 'alp-hermann'], 'd8', 'id20', 0.1],
];

describe('city skin comparator', () => {
  it('gives the results Davor’s tool shows for a march', () => {
    for (const [pair, a, b, shown] of MARCHES) {
      const ours = improvement(pairOf(pair)!, skinOf(a), skinOf(b)) * 100;
      expect(Math.abs(ours - shown), `${pair} ${a} → ${b}: ${ours.toFixed(2)} vs ${shown}`).toBeLessThan(0.25);
    }
  });

  it('gives the results Davor’s tool shows for a whole lineup', () => {
    for (const [pairs, a, b, shown] of LINEUPS) {
      const ours = overall(pairs.map((id) => pairOf(id)!), skinOf(a), skinOf(b)) * 100;
      expect(Math.abs(ours - shown), `${a} → ${b}: ${ours.toFixed(2)} vs ${shown}`).toBeLessThan(0.35);
    }
  });

  it('no skin is the reference, an empty lineup and the same skin make no difference', () => {
    const pair = pairOf('arthur-ivan')!;
    expect(improvement(pair, undefined, skinOf('ca20'))).toBeCloseTo(0.1386, 4);
    expect(improvement(pair, undefined, skinOf('ia20'))).toBe(0);
    expect(improvement(pair, skinOf('d16'), skinOf('d16'))).toBe(0);
    expect(overall([], skinOf('d8'), skinOf('d16'))).toBe(0);
  });

  it('has every kind of skin the game had on 24. 12. 2026, from 8% up', () => {
    const inGame = SKINS.filter((s) => !s.future).map((s) => `${s.troop ?? 'all'} ${s.stat} ${s.value}`);
    const all = ['attack 12', 'attack 16', 'defense 8', 'defense 12', 'defense 16'].map((s) => `all ${s}`);
    const cavalry = ['attack', 'defense'].flatMap((stat) => [10, 15, 20].map((v) => `cavalry ${stat} ${v}`));
    const foot = ['infantry', 'archer'].flatMap((troop) => ['attack', 'defense'].flatMap((stat) => [10, 15, 20].map((v) => `${troop} ${stat} ${v}`)));
    const health = ['cavalry health 10', 'cavalry health 15', 'cavalry health 20', 'infantry health 10', 'infantry health 15', 'archer health 10', 'archer health 15'];
    expect(inGame.sort()).toEqual([...all, ...cavalry, ...foot, ...health, 'engineering attack 10', 'engineering attack 20'].sort());
  });

  it('has unique ids that fit in the address and a sensible worth for every pair', () => {
    for (const list of [SKINS, PAIRS]) {
      const ids = list.map((x) => x.id);
      expect(new Set(ids).size).toBe(ids.length);
      for (const id of ids) expect(id).toMatch(/^[a-z0-9-]+$/);
    }
    for (const pair of PAIRS) for (const worth of Object.values(pair.worth)) {
      expect(worth, pair.id).toBeGreaterThan(0.5);
      expect(worth, pair.id).toBeLessThan(1.5);
    }
  });

  it('finds the pair of a player’s march in either order, else the average of its troops', () => {
    expect(pairFor('cavalry', 'Ivan IV', 'Arthur Pendragon').id).toBe('arthur-ivan');
    expect(pairFor('infantry', 'Sun Tzu Prime', 'Ivar the Boneless').id).toBe('suntzu-ivar');
    expect(pairFor('infantry', 'Arthur Pendragon', 'Ivan IV').worth).toEqual(pairOf('other-infantry')!.worth);
    expect(pairFor('archer', 'Qin Shi Huang', '').id).toBe('archer--qin-shi-huang');
    expect(pairFor('infantry', '', '').id).toBe('other-infantry');
    expect(pairFor('cavalry', 'Somebody New', 'Achilles').id).toBe('other-cavalry');
  });

  it('knows Caesar behind anyone, and every other pair by its commanders', () => {
    const marshal = pairFor('cavalry', 'William Marshal', 'Julius Caesar Prime');
    expect(marshal.id).toBe('cavalry--william-marshal--julius-caesar-prime');
    expect(marshal.commanders!.map((c) => c.name)).toEqual(['Marshal', 'Caesar Prime']);
    expect(marshal.measured).toBe(false);
    expect(marshal.worth).toEqual(pairOf('other-cavalry')!.worth);
    expect(PAIRS).toContain(marshal);
    // not in the select, made from the names; the address alone brings it back
    const rare = pairFor('cavalry', 'Jan Žižka', 'Julius Caesar Prime');
    expect(rare.commanders!.map((c) => c.slug)).toEqual(['jan-zizka', 'julius-caesar-prime']);
    expect(pairOf(rare.id)).toEqual(rare);
    expect(pairFor('cavalry', 'Hector', 'Julius Caesar Prime').troop).toBe('cavalry');
    for (const id of ['cavalry--nobody--achilles', 'cavalry--achilles--achilles', 'siege--achilles--attila', 'cavalry', 'cavalry--', 'cavalry--achilles--attila--hector', '--'])
      expect(pairOf(id), id).toBeUndefined();
  });

  it('a mixed march has the troops of its commanders', () => {
    expect(troopFor('leadership', 'William Marshal', 'Julius Caesar Prime')).toBe('cavalry');
    expect(troopFor('', 'Julius Caesar Prime', 'Yi To')).toBe('infantry');
    expect(troopFor('leadership', 'Hector', 'Julius Caesar Prime')).toBe('mixed');
    expect(troopFor('conquering', 'Attila', 'William Marshal')).toBe('cavalry');
    expect(troopFor('garrison', 'Gajah Mada', '')).toBe('engineering');
    expect(troopFor('engineering', '', '')).toBe('engineering');
    expect(troopFor('archer', 'Hector', '')).toBe('archer');
  });

  it('a skin of one troop type leaves siege alone and helps a mix by a third', () => {
    const [siege, mix] = [pairOf('other-engineering')!, pairOf('other-mixed')!];
    expect(improvement(siege, undefined, skinOf('ca20'))).toBe(0);
    expect(improvement(siege, undefined, skinOf('sa20'))).toBeCloseTo(0.148, 4);
    expect(improvement(mix, undefined, skinOf('sa20'))).toBe(0);
    expect(improvement(pairOf('arthur-ivan')!, undefined, skinOf('sa20'))).toBe(0);
    expect(improvement(siege, undefined, skinOf('a16'))).toBeCloseTo(0.1184, 4);
    expect(improvement(mix, undefined, skinOf('ca20'))).toBeCloseTo(0.16 / 3, 4);
    expect(improvement(mix, undefined, skinOf('a16'))).toBeCloseTo(0.128, 4);
    // in a whole lineup siege weighs 0.8 of a cavalry march
    const cavalry = pairOf('arthur-ivan')!;
    const [ofSiege, ofCavalry] = [siege, cavalry].map((pair) => improvement(pair, undefined, skinOf('a16')));
    expect(overall([siege, cavalry], undefined, skinOf('a16'))).toBeCloseTo((0.8 * ofSiege + ofCavalry) / 1.8, 3);
  });
});
