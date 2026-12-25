import { commanderKey } from '../../core/commander-index';
import { FieldGuide, FieldTroop, lineUp, parseMix, startMix, writeMix } from './solve';

const names = (cell: string) => cell.split(' / ').map((name) => ({ name, icon: `/${commanderKey(name)}.webp` }));
const pair = (text: string) => ({ primary: names(text.split(' + ')[0]), secondary: names(text.split(' + ')[1]) });
const guide = (troop: FieldTroop, pairs: string[], lineups: string[][]): FieldGuide => ({
  troop, slug: `${troop}-pairs`, category: 'commanderi', title_sk: troop, title_cs: troop, pairs: pairs.map(pair), lineups: lineups.map((l) => l.map(pair)),
});
const GUIDES = [
  guide('cavalry', ['Ivan IV + Achilles', 'Arthur + Ivan IV', 'Achilles + Caesar', 'Attila + Achilles', 'Attila / Gang + Marshal'],
    [['Arthur + Ivan IV', 'Achilles + Caesar'], ['Arthur + Ivan IV', 'Attila + Achilles']]),
  guide('infantry', ['Sun Tzu Prime + Yi To', 'Bai Qi + Caesar', 'Bai Qi + Liu Che'], [['Sun Tzu Prime + Yi To', 'Bai Qi + Caesar'], ['Sun Tzu Prime + Yi To', 'Bai Qi + Liu Che']]),
  guide('archer', ['Qin + Yi Seong-Gye', 'Cleopatra + Caesar'], [['Qin + Yi Seong-Gye', 'Cleopatra + Caesar']]),
];
const ALL = ['Ivan IV', 'Achilles', 'Arthur', 'Caesar', 'Attila', 'Gang', 'Marshal', 'Sun Tzu Prime', 'Yi To', 'Bai Qi', 'Liu Che', 'Qin', 'Yi Seong-Gye', 'Cleopatra'];
const has = (...list: string[]) => new Set(list.map(commanderKey));
const without = (...list: string[]) => has(...ALL.filter((n) => !list.includes(n)));
const run = (cavalry: number, infantry: number, archer: number, owned: Set<string>) => lineUp(GUIDES, { cavalry, infantry, archer }, owned);
const keys = (plan: ReturnType<typeof run>) => plan.map((p) => p.marches.map((m) => m.key));

describe('line-up', () => {
  it('uses nobody twice, whatever is owned and wanted', () => {
    for (let seed = 0; seed < 60; seed++) {
      const owned = has(...ALL.filter((_, i) => (seed * 7919 + i * 104729) % 5 > 0));
      const used = run(seed % 4, (seed >> 2) % 4, (seed >> 4) % 4, owned).flatMap((p) => p.marches.flatMap((m) => m.key.split('+')));
      expect(new Set(used).size).toBe(used.length);
      expect(used.every((k) => owned.has(k))).toBe(true);
    }
  });

  it('gives the one Caesar where he fills a place, over all troop types at once', () => {
    // archers get no second march without him; cavalry and infantry have a line-up without him
    expect(keys(run(2, 2, 2, has(...ALL)))).toEqual([
      ['arthur+ivan-iv', 'attila+achilles'],
      ['sun-tzu-prime+yi-to', 'bai-qi+liu-che'],
      ['qin+yi-seong-gye', 'cleopatra+caesar'],
    ]);
  });

  it('takes a line-up of the guide before the order of the table, and the first pair for a single march', () => {
    expect(keys(run(2, 0, 0, without('Caesar')))[0]).toEqual(['arthur+ivan-iv', 'attila+achilles']);
    expect(keys(run(1, 0, 0, has(...ALL)))[0]).toEqual(['ivan-iv+achilles']);
  });

  it('either of two alternatives makes the pair', () => {
    expect(keys(run(1, 0, 0, has('Gang', 'Marshal')))[0]).toEqual(['gang+marshal']);
  });

  it('names one commander who would fill an empty place, or nobody', () => {
    const [, infantry] = run(0, 2, 0, has('Sun Tzu Prime', 'Yi To', 'Bai Qi'));
    expect([infantry.empty, infantry.wanted?.name]).toEqual([1, 'Caesar']);
    const [cavalry] = run(2, 0, 0, has('Qin'));
    expect([cavalry.empty, cavalry.wanted]).toEqual([2, null]);
  });

  it('names him also when the same commander could fill a place of another troop type instead', () => {
    // with Sun Tzu Prime two plans fill four places: a second infantry march, or Caesar behind Cleopatra
    const guides = [
      guide('infantry', ['Yi To + Caesar', 'Sun Tzu Prime + Ivar'], []),
      guide('archer', ['Qin + Zhuge Liang', 'Cleopatra + Caesar'], []),
    ];
    const [infantry] = lineUp(guides, { cavalry: 0, infantry: 2, archer: 1 }, has('Yi To', 'Caesar', 'Ivar', 'Cleopatra'));
    expect([infantry.marches.length, infantry.empty, infantry.wanted?.name]).toEqual([1, 1, 'Sun Tzu Prime']);
  });

  it('names also who sets a shared commander free in another troop type', () => {
    const guides = [guide('cavalry', ['Achilles + Caesar'], []), guide('infantry', ['Bai Qi + Caesar', 'Bai Qi + Liu Che'], [])];
    const plan = lineUp(guides, { cavalry: 1, infantry: 1, archer: 0 }, has('Achilles', 'Caesar', 'Bai Qi'));
    const [part] = plan.filter((p) => p.empty);
    expect([part.empty, part.wanted?.name]).toEqual([1, 'Liu Che']);
    // the place of the cavalry is empty, an infantry commander helps
    const other = lineUp([guides[1], guides[0]], { cavalry: 1, infantry: 1, archer: 0 }, has('Achilles', 'Caesar', 'Bai Qi'));
    expect(other.filter((p) => p.empty).map((p) => p.wanted?.name)).toEqual(['Liu Che']);
  });

  it('keeps the order of the line-up, not of the table', () => {
    const guides = [guide('infantry', ['Yi To + Liu Che', 'Sun Tzu Prime + Ivar'], [['Sun Tzu Prime + Ivar', 'Yi To + Liu Che']])];
    const plan = lineUp(guides, { cavalry: 0, infantry: 2, archer: 0 }, has('Yi To', 'Liu Che', 'Sun Tzu Prime', 'Ivar'));
    expect(keys(plan)[0]).toEqual(['sun-tzu-prime+ivar', 'yi-to+liu-che']);
  });

  it('reads the numbers of the address only as the buttons could set them', () => {
    expect(parseMix('3.0.1')).toEqual({ cavalry: 3, infantry: 0, archer: 1 });
    expect(writeMix(parseMix('3.0.1'))).toBe('3.0.1');
    for (const bad of [undefined, '', '0.0.0', '3.3.3', '4.1.1', '1.1', 'x']) expect(parseMix(bad), bad).toBeNull();
  });

  it('starts from the own field marches, else from two, two and one', () => {
    expect(startMix(['cavalry', 'cavalry', 'garrison', 'archer'])).toEqual({ cavalry: 2, infantry: 0, archer: 1 });
    expect(startMix(['cavalry', 'conquering'])).toEqual({ cavalry: 2, infantry: 2, archer: 1 });
    const many = startMix(['cavalry', 'infantry', 'archer'].flatMap((k) => [k, k, k, k]));
    expect(many.cavalry + many.infantry + many.archer).toBe(7);
  });
});
