/**
 * Equipment materials (/nastroje/materialy): what the bag makes in legendary ones and what a piece of equipment still
 * misses. 4 of a tier make 1 of the next, only within one type; a material choice chest becomes any type of its tier.
 * Everything is counted in units of the lowest tier (4^tier): crafting up floors at every tier, and floors nested like
 * that equal one floor at the end, so a type's gold is simply floor(units / 256).
 */
export const TYPES = ['leather', 'iron', 'ebony', 'bone'] as const;
export type MaterialType = (typeof TYPES)[number];
/** the lowest tier first: normal, advanced, elite, epic, legendary */
export const TIERS = ['common', 'advanced', 'elite', 'epic', 'legendary'] as const;

export type Counts = readonly number[];
export type Bag = Record<MaterialType, Counts>;
/** legendary materials of each type */
export type Cost = Record<MaterialType, number>;

const GOLD = 4 ** 4;

export const units = (counts: Counts): number => counts.reduce((sum, n, tier) => sum + n * 4 ** tier, 0);

/** legendary materials of one type (or of the chests alone) and what is left over on each lower tier */
export function craft(counts: Counts): { gold: number; left: number[] } {
  const total = units(counts);
  return { gold: Math.floor(total / GOLD), left: [0, 1, 2, 3].map((tier) => Math.floor(total / 4 ** tier) % 4) };
}

/**
 * Chests against what the types still need (`needs` in units): the legendary chests left over once everything is
 * covered – negative = so many legendary materials are missing. Tier by tier: a need that is not filled with chests of
 * the tier takes one of the next, spare chests go up 4 : 1. Which needs to fill is tried in full (at most 2^4 a tier),
 * so the answer is exact.
 */
export function spare(chests: Counts, needs: readonly number[]): number {
  const walk = (tier: number, carried: number, rest: readonly number[]): number => {
    const have = carried + (chests[tier] ?? 0);
    if (tier === 4) return have - rest.reduce((a, b) => a + b, 0);
    const open = rest.flatMap((need, i) => (need % 4 ? [i] : []));
    let best = -Infinity;
    for (let mask = 0; mask < 1 << open.length; mask++) {
      const filled = open.filter((_, bit) => mask & (1 << bit));
      const used = filled.reduce((sum, i) => sum + (rest[i] % 4), 0);
      if (used > have) continue;
      const next = rest.map((need, i) => (filled.includes(i) ? Math.floor(need / 4) : Math.ceil(need / 4)));
      best = Math.max(best, walk(tier + 1, Math.floor((have - used) / 4), next));
    }
    return best;
  };
  return walk(0, 0, needs);
}

/** the most legendary materials altogether: chests also fill up what the types have left over */
export function total(bag: Bag, chests: Counts): number {
  const own = TYPES.map((type) => units(bag[type]));
  const gold = own.reduce((sum, n) => sum + Math.floor(n / GOLD), 0);
  let best = 0;
  for (let mask = 0; mask < 1 << TYPES.length; mask++) {
    const filled = own.filter((_, i) => mask & (1 << i));
    const left = spare(chests, filled.map((n) => GOLD - (n % GOLD)));
    if (left >= 0) best = Math.max(best, filled.length + left);
  }
  return gold + best;
}

export interface Goal {
  /** legendary materials each type lacks without the chests */
  lacks: Cost;
  /** still missing once the chests are used the best way; 0 = it can be crafted */
  missing: number;
}

export function goal(bag: Bag, chests: Counts, cost: Cost): Goal {
  const lacks = Object.fromEntries(TYPES.map((type) => [type, Math.max(0, cost[type] - craft(bag[type]).gold)])) as Cost;
  const needs = TYPES.map((type) => Math.max(0, cost[type] * GOLD - units(bag[type])));
  // `|| 0`: never −0
  return { lacks, missing: Math.max(0, -spare(chests, needs)) || 0 };
}

export function add(costs: readonly Cost[]): Cost {
  return Object.fromEntries(TYPES.map((type) => [type, costs.reduce((sum, cost) => sum + cost[type], 0)])) as Cost;
}

/** "857.40.23.2.23" ↔ five counts; anything else = none */
export function parseCounts(text: string | undefined, length = 5): number[] {
  const valid = text && new RegExp(`^\\d{0,6}(\\.\\d{0,6}){0,${length - 1}}$`).test(text);
  const values = valid ? text.split('.').map(Number) : [];
  return Array.from({ length }, (_, i) => values[i] ?? 0);
}

export function writeCounts(counts: Counts): string | undefined {
  return counts.some((n) => n) ? counts.map((n) => n || '').join('.').replace(/\.+$/, '') : undefined;
}
