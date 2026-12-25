/**
 * Which of two armaments helps a march more, by their bonuses alone (/tools/armaments). Everything is turned into
 * one unit – percent of attack – with Davor's Stats Weighting (codexhelper.com/tools/davor_toolkit, read 24. 12. 2026):
 * how much health, defense and attack 1% of all damage is worth for the pair, in his cheapest and dearest equipment set.
 * Inscriptions are not in it: a good one is worth more than a better roll.
 */
export const STATS = ['attack', 'defense', 'health', 'damage'] as const;
export type Stat = (typeof STATS)[number];
/** the bonuses of one armament in percent */
export type Bonuses = Record<Stat, number>;

export const TROOPS = ['infantry', 'cavalry', 'archer', 'engineering'] as const;
export type Troop = (typeof TROOPS)[number];

export const EQUIPMENT = ['budget', 'top'] as const;
export type Equipment = (typeof EQUIPMENT)[number];

/** health, defense, attack: the percent of each that equals 1% of all damage */
type Weights = readonly [number, number, number];

export interface Pair {
  id: string;
  troop: Troop;
  name: string;
  /** 1% of the stat = so many percent of attack, by the equipment the march wears */
  worth: Record<Equipment, Bonuses>;
  /** the source has one set of weights for the pair, whatever the equipment */
  single?: boolean;
}

function worth([health, defense, attack]: Weights): Bonuses {
  return { attack: 1, defense: attack / defense, health: attack / health, damage: attack };
}

function pair(troop: Troop, primary: string, secondary: string, top: Weights, budget: Weights): Pair {
  return {
    id: `${primary}-${secondary}`.toLowerCase().replace(/[^a-z]+/g, '-'),
    troop,
    name: `${primary} + ${secondary}`,
    worth: { budget: worth(budget), top: worth(top) },
  };
}

/**
 * Pairs with Yi To ("Yi Do" there) are only in Davor's Score my Armaments (read 25. 12. 2026): one set of weights, what
 * 1% of the stat is worth in percent of attack.
 */
function single(troop: Troop, primary: string, secondary: string, defense: number, health: number, damage: number): Pair {
  const weights = { attack: 1, defense, health, damage };
  return { ...pair(troop, primary, secondary, [1, 1, 1], [1, 1, 1]), worth: { budget: weights, top: weights }, single: true };
}

export const PAIRS: readonly Pair[] = [
  pair('infantry', 'Bai Qi', 'Liu Che', [2, 2.7, 3.15], [2.2, 2.75, 2.7]),
  pair('infantry', 'Bai Qi', 'Vercingetorix', [2.25, 2.5, 3.15], [2.45, 2.6, 2.7]),
  pair('infantry', 'Bai Qi', 'William Wallace', [2.05, 2.5, 3.2], [2.25, 2.55, 2.8]),
  pair('infantry', 'Liu Che', 'Alexander the Great', [1.85, 2.9, 3.05], [2.05, 2.95, 2.6]),
  pair('infantry', 'Liu Che', 'Philip II', [1.45, 2.35, 2.15], [1.6, 2.4, 1.8]),
  pair('infantry', 'Ragnar Prime', 'Scipio Prime', [2.1, 2.9, 3.1], [2.3, 2.95, 2.6]),
  pair('infantry', 'Sun Tzu Prime', 'Bai Qi', [2.25, 2.7, 3.25], [2.45, 2.75, 2.8]),
  pair('infantry', 'Sun Tzu Prime', 'Ivar', [2.15, 2.7, 3.15], [2.35, 2.75, 2.7]),
  pair('infantry', 'Sun Tzu Prime', 'Liu Che', [2.15, 2.8, 2.95], [2.35, 2.95, 2.6]),
  single('infantry', 'Sun Tzu Prime', 'Yi To', 0.96, 1.26, 2.94),
  single('infantry', 'Yi To', 'Bai Qi', 1.05, 1.36, 3.03),
  single('infantry', 'Yi To', 'Liu Che', 0.93, 1.33, 2.84),
  pair('cavalry', 'Achilles', 'Gang Gamchan', [2.05, 2.31, 2.47], [2.04, 2.4, 2.26]),
  pair('cavalry', 'Achilles', 'Ivan', [2.55, 2.75, 2.9], [2.55, 2.8, 2.7]),
  pair('cavalry', 'Alexander Nevsky', 'Joan of Arc Prime', [2.35, 2.3, 2.6], [2.3, 2.35, 2.35]),
  pair('cavalry', 'Arthur', 'Achilles', [2.47, 2.29, 3.11], [2.46, 2.39, 2.87]),
  pair('cavalry', 'Arthur', 'Gang Gamchan', [2.13, 2.31, 2.39], [2.12, 2.4, 2.18]),
  pair('cavalry', 'Arthur', 'Hector', [2.26, 2.36, 2.49], [2.25, 2.44, 2.28]),
  pair('cavalry', 'Arthur', 'Ivan', [2.65, 2.8, 2.85], [2.65, 2.8, 2.6]),
  pair('cavalry', 'Arthur', 'Philip II', [1.85, 1.8, 2.4], [1.85, 1.85, 2.2]),
  pair('cavalry', 'Arthur', 'Vercingetorix', [2.65, 2.3, 2.9], [2.6, 2.3, 2.7]),
  pair('cavalry', 'Arthur', 'William I', [2.2, 2.25, 2.8], [2.15, 2.35, 2.65]),
  pair('cavalry', 'Attila', 'Achilles', [2.1, 2.15, 2.9], [2.05, 2.2, 2.7]),
  pair('cavalry', 'Attila', 'Philip II', [1.6, 1.7, 2.35], [1.55, 1.75, 2.1]),
  pair('cavalry', 'Huo Qubing', 'Arthur', [2.4, 2.65, 3.1], [2.4, 2.75, 2.9]),
  pair('cavalry', 'Huo Qubing', 'Belisarius Prime', [2, 2.6, 2.8], [1.95, 2.65, 2.55]),
  pair('cavalry', 'Huo Qubing', 'Joan of Arc Prime', [2.3, 2.6, 3], [2.3, 2.75, 2.8]),
  pair('cavalry', 'Ivan', 'Hector', [2.35, 2.8, 2.3], [2.3, 2.8, 2.1]),
  pair('cavalry', 'Joan of Arc Prime', 'Arthur', [2.45, 2.3, 2.9], [2.5, 2.4, 2.7]),
  pair('archer', 'Ashurbanipal', 'Hermann Prime', [1.95, 2.8, 2.9], [1.9, 2.9, 2.75]),
  pair('archer', 'Hermann Prime', 'Alp Arslan', [2.2, 2.65, 2.85], [2.15, 2.7, 2.65]),
  pair('archer', 'Qin Shi Huang', 'Yi Seong-Gye', [1.4, 1.8, 1.7], [1.4, 1.8, 1.6]),
  pair('archer', 'Qin Shi Huang', 'Zhuge Liang', [2.1, 2.2, 2.2], [2.1, 2.25, 2.05]),
  pair('archer', 'Shajar al-Durr', 'Yi Seong-Gye', [2.3, 2.6, 2.7], [2.25, 2.7, 2.55]),
  pair('archer', 'Zhuge Liang', 'Alp Arslan', [2.5, 2.45, 2.75], [2.45, 2.5, 2.6]),
  pair('archer', 'Zhuge Liang', 'Hermann Prime', [2.25, 2.65, 2.8], [2.2, 2.7, 2.65]),
  pair('archer', 'Zhuge Liang', 'Philip II', [2, 1.9, 2], [2, 1.95, 1.9]),
  pair('engineering', 'Gajah Mada', 'Gonzalo de Cordoba', [2, 2.2, 2.65], [2, 2.1, 2.45]),
];

/** the names of the marches (backend/guides/roster.py) of who is shorter here */
const ROSTER_NAMES: Record<string, string> = {
  Arthur: 'Arthur Pendragon',
  Ivan: 'Ivan IV',
  Ivar: 'Ivar the Boneless',
  'Ragnar Prime': 'Ragnar Lodbrok Prime',
  'Scipio Prime': 'Scipio Africanus Prime',
};
export const commandersOf = (pair: Pair): string[] => pair.name.split(' + ').map((name) => ROSTER_NAMES[name] ?? name);

export const pairOf = (id: string | undefined): Pair | undefined => PAIRS.find((p) => p.id === id);

export const NO_BONUSES: Bonuses = { attack: 0, defense: 0, health: 0, damage: 0 };
/** more than any armament has (rolls end at 3.5% a line, honing on top) */
export const MAX_BONUS = 30;

/** the armament in percent of attack */
export function score(weights: Bonuses, bonuses: Bonuses): number {
  return STATS.reduce((sum, stat) => sum + bonuses[stat] * weights[stat], 0);
}

/** closer than this the weights cannot tell them apart */
export const EVEN = 0.2;

export function compare(weights: Bonuses, a: Bonuses, b: Bonuses): { a: number; b: number; better: 'a' | 'b' | null; by: number } {
  const [scoreA, scoreB] = [score(weights, a), score(weights, b)];
  const by = Math.abs(scoreB - scoreA);
  return { a: scoreA, b: scoreB, better: by < EVEN ? null : scoreB > scoreA ? 'b' : 'a', by };
}

/** a bonus as the player types it: "2,5", "2.5 %"; empty = 0, undefined = not a number or more than an armament can have */
export function readPercent(text: string): number | undefined {
  const plain = text.replace(/[\s%+]/g, '').replace(',', '.');
  if (!plain) return 0;
  if (!/^(\d+\.?\d*|\.\d+)$/.test(plain) || Number(plain) > MAX_BONUS) return undefined;
  return Math.round(Number(plain) * 100) / 100;
}

/** a bonus from an address: "2.5" → 2.5; anything else 0 */
export function parsePercent(text: string): number {
  const value = Number(text.replace(',', '.').replace(/[^\d.]/g, ''));
  return Number.isFinite(value) ? Math.min(Math.round(value * 100) / 100, MAX_BONUS) : 0;
}

/** "2.5_0_1.8_1" ↔ attack, defense, health, all damage */
export function parseBonuses(text: string | undefined): Bonuses {
  if (!text || !/^[\d.]*(_[\d.]*){0,3}$/.test(text)) return NO_BONUSES;
  const values = text.split('_');
  return Object.fromEntries(STATS.map((stat, i) => [stat, parsePercent(values[i] ?? '')])) as unknown as Bonuses;
}

export function writeBonuses(bonuses: Bonuses): string | undefined {
  return STATS.some((stat) => bonuses[stat]) ? STATS.map((stat) => bonuses[stat] || '').join('_').replace(/_+$/, '') : undefined;
}
