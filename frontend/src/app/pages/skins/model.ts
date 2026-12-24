/**
 * The arithmetic of the city skin comparator (/tools/skins, Gether 23. 12. 2026). Our own code; the numbers are Davor's.
 *
 * Combat Effectiveness (damage dealt and damage taken together) of a march grows linearly with each stat, and the
 * stats multiply: +1% attack is worth `attack` percent of the march without a skin, and so on. `measured` pairs are
 * fitted to the results Davor's City Skin Comparator 1.1 showed in WarDaddyChadski's and Cao's videos (model.spec.ts
 * holds them, a march within 0.25 of a point, a whole lineup within 0.35); the other pairs and the health of infantry and archers come from the ratios
 * of his Stats Weighting (codexhelper.com/tools/davor_toolkit, 11/2026) on the average level of the troop type.
 */
import { ROSTER } from './roster';

export type Troop = 'cavalry' | 'infantry' | 'archer';
export type Stat = 'attack' | 'defense' | 'health';

export const TROOPS: readonly Troop[] = ['cavalry', 'infantry', 'archer'];

/** the troops of a march: one type, siege, or a mix = a third of each of the three */
export type Army = Troop | 'engineering' | 'mixed';
export const ARMIES: readonly Army[] = [...TROOPS, 'engineering', 'mixed'];

/** whose skins there are; siege has only attack */
export const SKIN_TROOPS = [...TROOPS, 'engineering'] as const;
export type SkinTroop = (typeof SKIN_TROOPS)[number];

export interface Skin {
  id: string;
  /** null = the whole army */
  troop: SkinTroop | null;
  stat: Stat;
  /** in percent */
  value: number;
  /** a Zenith skin that is about to come: the day of its event */
  from?: string;
  /** announced by nobody yet, Davor's tool counts with it as well */
  future?: boolean;
}

const skin = (id: string, troop: SkinTroop | null, stat: Stat, value: number, more: Partial<Skin> = {}): Skin => ({
  id,
  troop,
  stat,
  value,
  ...more,
});

/** every bonus of 8% and more a skin of the game has (app.rokstats.online/city-skins, read 24. 12. 2026); the skins of 3 and
 * 5% are left out */
export const SKINS: readonly Skin[] = [
  skin('d8', null, 'defense', 8),
  skin('d12', null, 'defense', 12),
  skin('d16', null, 'defense', 16),
  skin('a12', null, 'attack', 12),
  skin('a16', null, 'attack', 16),
  skin('a20', null, 'attack', 20, { future: true }),
  skin('cd10', 'cavalry', 'defense', 10),
  skin('cd15', 'cavalry', 'defense', 15),
  skin('cd20', 'cavalry', 'defense', 20),
  skin('ca10', 'cavalry', 'attack', 10),
  skin('ca15', 'cavalry', 'attack', 15),
  skin('ca20', 'cavalry', 'attack', 20),
  skin('ch10', 'cavalry', 'health', 10),
  skin('ch15', 'cavalry', 'health', 15),
  skin('ch20', 'cavalry', 'health', 20, { from: '2026-12-27' }),
  skin('id10', 'infantry', 'defense', 10),
  skin('id15', 'infantry', 'defense', 15),
  skin('id20', 'infantry', 'defense', 20),
  skin('ia10', 'infantry', 'attack', 10),
  skin('ia15', 'infantry', 'attack', 15),
  skin('ia20', 'infantry', 'attack', 20),
  skin('ih10', 'infantry', 'health', 10),
  skin('ih15', 'infantry', 'health', 15),
  skin('ih20', 'infantry', 'health', 20, { future: true }),
  skin('rd10', 'archer', 'defense', 10),
  skin('rd15', 'archer', 'defense', 15),
  skin('rd20', 'archer', 'defense', 20),
  skin('ra10', 'archer', 'attack', 10),
  skin('ra15', 'archer', 'attack', 15),
  skin('ra20', 'archer', 'attack', 20),
  skin('rh10', 'archer', 'health', 10),
  skin('rh15', 'archer', 'health', 15),
  skin('rh20', 'archer', 'health', 20, { future: true }),
  skin('sa10', 'engineering', 'attack', 10),
  skin('sa20', 'engineering', 'attack', 20),
];

/** a commander of a pair: what players call him and the file of his portrait (backend/guides/roster.py) */
export interface Commander {
  name: string;
  slug: string;
}

const C = {
  achilles: { name: 'Achilles', slug: 'achilles' },
  alexander: { name: 'Alexander the Great', slug: 'alexander-the-great' },
  alp: { name: 'Alp Arslan', slug: 'alp-arslan' },
  arthur: { name: 'Arthur', slug: 'arthur-pendragon' },
  ashurbanipal: { name: 'Ashurbanipal', slug: 'ashurbanipal' },
  attila: { name: 'Attila', slug: 'attila' },
  baiqi: { name: 'Bai Qi', slug: 'bai-qi' },
  belisarius: { name: 'Belisarius Prime', slug: 'belisarius-prime' },
  caesar: { name: 'Caesar Prime', slug: 'julius-caesar-prime' },
  cheok: { name: 'Cheok Jun-gyeong', slug: 'cheok-jun-gyeong' },
  david: { name: 'David IV', slug: 'david-iv' },
  gang: { name: 'Gang Gamchan', slug: 'gang-gamchan' },
  hector: { name: 'Hector', slug: 'hector' },
  hermann: { name: 'Hermann Prime', slug: 'hermann-prime' },
  huo: { name: 'Huo Qubing', slug: 'huo-qubing' },
  ivan: { name: 'Ivan IV', slug: 'ivan-iv' },
  ivar: { name: 'Ivar', slug: 'ivar-the-boneless' },
  joan: { name: 'Joan of Arc Prime', slug: 'joan-of-arc-prime' },
  liuche: { name: 'Liu Che', slug: 'liu-che' },
  marshal: { name: 'Marshal', slug: 'william-marshal' },
  nevsky: { name: 'Alexander Nevsky', slug: 'alexander-nevsky' },
  philip: { name: 'Philip II', slug: 'philip-ii' },
  qin: { name: 'Qin Shi Huang', slug: 'qin-shi-huang' },
  ragnar: { name: 'Ragnar Prime', slug: 'ragnar-lodbrok-prime' },
  scipio: { name: 'Scipio Prime', slug: 'scipio-africanus-prime' },
  shajar: { name: 'Shajar al-Durr', slug: 'shajar-al-durr' },
  suntzu: { name: 'Sun Tzu Prime', slug: 'sun-tzu-prime' },
  vercingetorix: { name: 'Vercingetorix', slug: 'vercingetorix' },
  wallace: { name: 'William Wallace', slug: 'william-wallace' },
  william: { name: 'William I', slug: 'william-i' },
  yiss: { name: 'Yi Seong-Gye', slug: 'yi-seong-gye' },
  yito: { name: 'Yi To', slug: 'yi-to' },
  zhuge: { name: 'Zhuge Liang', slug: 'zhuge-liang' },
} satisfies Record<string, Commander>;
type Key = keyof typeof C;

export interface Pair {
  id: string;
  troop: Army;
  /** null = "another pair" of the troop type, with a commander this page does not know */
  commanders: readonly Commander[] | null;
  /** what +1% of the stat adds to the march, in percent */
  worth: Record<Stat, number>;
  /** fitted to published results; false = estimated from the ratios of the stats, or the average of the troop type */
  measured: boolean;
}

/** the average worth of attack and defense (geometric) of the measured pairs, per troop type */
const LEVEL: Record<Troop, number> = { cavalry: 0.71, infantry: 0.8, archer: 0.93 };

function measured(troop: Troop, a: Key, b: Key, attack: number, defense: number, health: number): Pair {
  return { id: `${a}-${b}`, troop, commanders: [C[a], C[b]], worth: { attack, defense, health }, measured: true };
}

/** defense and health relative to attack (= 1), as Davor weighs them */
function estimated(troop: Troop, a: Key, b: Key, defense: number, health: number): Pair {
  const attack = LEVEL[troop] / Math.sqrt(defense);
  return {
    id: `${a}-${b}`,
    troop,
    commanders: [C[a], C[b]],
    worth: { attack, defense: attack * defense, health: attack * health },
    measured: false,
  };
}

function other(troop: Army, attack: number, defense: number, health: number): Pair {
  return { id: `other-${troop}`, troop, commanders: null, worth: { attack, defense, health }, measured: false };
}

/** pairs nobody has published numbers for count as the average of their troops */
const AVERAGE: Record<Army, Pair> = {
  cavalry: other('cavalry', 0.68, 0.72, 0.81),
  infantry: other('infantry', 0.8, 0.8, 1.1),
  archer: other('archer', 0.93, 0.94, 1.1),
  // the ratios of his siege pair (Gajah Mada + Gonzalo de Cordoba) on the average level of the other troops
  engineering: other('engineering', 0.74, 0.89, 0.98),
  mixed: other('mixed', 0.8, 0.82, 1),
};

/** "Jan Žižka" → "jan-zizka", "Siyaj K'ak'" → "siyaj-kak": the file of the portrait (backend/guides/meta/render.py) */
const slugify = (name: string) =>
  name
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[\u0300-\u036f'’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

const COMMANDERS = new Map<string, Commander>([
  ...Object.values(ROSTER)
    .flat()
    .map((name): [string, Commander] => [slugify(name), { name, slug: slugify(name) }]),
  ...Object.values(C).map((c): [string, Commander] => [c.slug, c]),
]);
const ARMY_BY_SLUG = new Map(
  ([...TROOPS, 'engineering'] as const).flatMap((army) => ROSTER[army].map((name): [string, Army] => [slugify(name), army])),
);

/** any two commanders (Gether 24. 12. 2026: Caesar can stand behind anyone) or one; the id says it all, so it can be shared */
function anyPair(troop: Army, ...commanders: Commander[]): Pair {
  return { ...AVERAGE[troop], id: [troop, ...commanders.map((c) => c.slug)].join('--'), commanders };
}

/** Julius Caesar Prime behind the usual primaries – in the select for everybody; any other pair comes with own marches */
const withCaesar = (troop: Troop, ...slugs: string[]) => slugs.map((slug) => anyPair(troop, COMMANDERS.get(slug)!, C.caesar));

export const PAIRS: readonly Pair[] = [
  measured('cavalry', 'arthur', 'ivan', 0.693, 0.694, 0.722),
  measured('cavalry', 'achilles', 'gang', 0.724, 0.761, 0.859),
  measured('cavalry', 'attila', 'david', 0.722, 0.764, 0.936),
  measured('cavalry', 'gang', 'ivan', 0.696, 0.564, 0.695),
  measured('cavalry', 'attila', 'achilles', 0.588, 0.823, 0.847),
  estimated('cavalry', 'arthur', 'achilles', 1.2, 1.28),
  estimated('cavalry', 'arthur', 'gang', 1.03, 1.12),
  estimated('cavalry', 'arthur', 'vercingetorix', 1.28, 1.07),
  estimated('cavalry', 'arthur', 'hector', 1.06, 1.1),
  estimated('cavalry', 'arthur', 'william', 1.25, 1.3),
  estimated('cavalry', 'arthur', 'philip', 1.33, 1.25),
  estimated('cavalry', 'achilles', 'ivan', 1.05, 1.14),
  estimated('cavalry', 'ivan', 'hector', 0.82, 0.98),
  estimated('cavalry', 'attila', 'philip', 1.38, 1.47),
  estimated('cavalry', 'huo', 'arthur', 1.16, 1.21),
  estimated('cavalry', 'huo', 'joan', 1.12, 1.23),
  estimated('cavalry', 'huo', 'belisarius', 1.04, 1.24),
  estimated('cavalry', 'joan', 'arthur', 1.26, 1.18),
  estimated('cavalry', 'joan', 'belisarius', 1.16, 1.23),
  estimated('cavalry', 'nevsky', 'joan', 1.03, 1),
  ...withCaesar(
    'cavalry',
    ...['achilles', 'ivan-iv', 'arthur-pendragon', 'william-marshal', 'attila', 'gang-gamchan', 'huo-qubing', 'joan-of-arc-prime'],
  ),
  AVERAGE.cavalry,
  measured('infantry', 'suntzu', 'ivar', 0.752, 0.758, 1.043),
  measured('infantry', 'baiqi', 'liuche', 0.864, 0.871, 1.308),
  measured('infantry', 'baiqi', 'vercingetorix', 0.776, 0.838, 1.028),
  measured('infantry', 'scipio', 'liuche', 0.793, 0.805, 1.16),
  measured('infantry', 'suntzu', 'liuche', 0.793, 0.725, 1.025),
  estimated('infantry', 'suntzu', 'yito', 0.96, 1.26),
  estimated('infantry', 'suntzu', 'baiqi', 1.04, 1.32),
  estimated('infantry', 'yito', 'liuche', 0.93, 1.33),
  estimated('infantry', 'yito', 'baiqi', 1.05, 1.36),
  estimated('infantry', 'baiqi', 'wallace', 0.88, 1.44),
  estimated('infantry', 'baiqi', 'cheok', 1.16, 1.57),
  estimated('infantry', 'ragnar', 'scipio', 0.88, 1.36),
  estimated('infantry', 'liuche', 'alexander', 0.85, 1.53),
  estimated('infantry', 'liuche', 'philip', 0.77, 1.46),
  ...withCaesar(
    'infantry',
    ...['sun-tzu-prime', 'yi-to', 'bai-qi', 'liu-che', 'scipio-africanus-prime', 'ivar-the-boneless', 'ragnar-lodbrok-prime'],
  ),
  AVERAGE.infantry,
  measured('archer', 'qin', 'yiss', 0.917, 0.877, 1.062),
  measured('archer', 'qin', 'zhuge', 0.931, 0.92, 0.897),
  measured('archer', 'alp', 'hermann', 0.944, 1.017, 1.179),
  estimated('archer', 'alp', 'zhuge', 1.13, 1.07),
  estimated('archer', 'zhuge', 'hermann', 1.08, 1.24),
  estimated('archer', 'zhuge', 'philip', 1.04, 0.98),
  estimated('archer', 'ashurbanipal', 'yiss', 1.02, 1.54),
  estimated('archer', 'ashurbanipal', 'hermann', 1.02, 1.55),
  estimated('archer', 'shajar', 'yiss', 1.05, 1.2),
  ...withCaesar('archer', 'cleopatra-prime', 'qin-shi-huang', 'zhuge-liang', 'alp-arslan', 'ashurbanipal', 'shajar-al-durr'),
  AVERAGE.archer,
  anyPair('engineering', COMMANDERS.get('gajah-mada')!, COMMANDERS.get('gonzalo-de-cordoba')!),
  AVERAGE.engineering,
  AVERAGE.mixed,
];

/** Davor's default lineup */
export const DEFAULT_LINEUP: readonly string[] = [
  'arthur-ivan',
  'achilles-gang',
  'suntzu-ivar',
  'baiqi-liuche',
  'qin-yiss',
  'alp-hermann',
];
/** as many as a player may have on /marches (MAX_MARCHES in backend/accounts/models.py) */
export const MAX_MARCHES = 10;

/** how much a march of the troop type weighs in the whole lineup (fitted to the overall results of Davor's tool; siege
 * and a mix: the average of the three) */
const WEIGHT: Record<Army, number> = { cavalry: 1, infantry: 0.744, archer: 0.661, engineering: 0.8, mixed: 0.8 };

const PAIR_BY_ID = new Map(PAIRS.map((pair) => [pair.id, pair]));
const SKIN_BY_ID = new Map(SKINS.map((s) => [s.id, s]));

/** undefined = no skin */
export const skinOf = (id: string | undefined): Skin | undefined => SKIN_BY_ID.get(id ?? '');
export function pairOf(id: string): Pair | undefined {
  const known = PAIR_BY_ID.get(id);
  if (known) return known;
  const [army, ...slugs] = id.split('--');
  const commanders = slugs.flatMap((slug) => COMMANDERS.get(slug) ?? []);
  const fine = commanders.length === slugs.length && new Set(slugs).size === slugs.length && slugs.length > 0 && slugs.length < 3;
  return fine && ARMIES.includes(army as Army) ? anyPair(army as Army, ...commanders) : undefined;
}

/** the march with the skin, relative to the march without any (1) */
function effect(pair: Pair, s: Skin | undefined): number {
  const part = !s?.troop || s.troop === pair.troop ? 1 : pair.troop === 'mixed' && s.troop !== 'engineering' ? 1 / 3 : 0;
  return s ? 1 + (part * pair.worth[s.stat] * s.value) / 100 : 1;
}

/** by how much (0.05 = 5%) the march is better with `b` than with `a` */
export function improvement(pair: Pair, a: Skin | undefined, b: Skin | undefined): number {
  return effect(pair, b) / effect(pair, a) - 1;
}

/** the same for the whole lineup */
export function overall(pairs: readonly Pair[], a: Skin | undefined, b: Skin | undefined): number {
  const sum = (s: Skin | undefined) => pairs.reduce((total, pair) => total + WEIGHT[pair.troop] * effect(pair, s), 0);
  return pairs.length ? sum(b) / sum(a) - 1 : 0;
}

/** the troops of a player's march: its type; a mixed one, a rally, a garrison or one without a type goes by its commanders */
export function troopFor(kind: string, primary: string, secondary: string): Army {
  if (ARMIES.includes(kind as Army)) return kind as Army;
  return ARMY_BY_SLUG.get(slugify(primary)) ?? ARMY_BY_SLUG.get(slugify(secondary)) ?? 'mixed';
}

/** a player's own march (the full names of its commanders, either way round) → its pair here */
export function pairFor(troop: Army, primary: string, secondary: string): Pair {
  const wanted = [slugify(primary), slugify(secondary)].filter(Boolean);
  const same = (pair: Pair) => !!pair.commanders?.every((c) => wanted.includes(c.slug));
  return PAIRS.find((pair) => pair.troop === troop && same(pair)) ?? pairOf([troop, ...wanted].join('--')) ?? AVERAGE[troop];
}
