/**
 * XP of a commander from level 1 to 60 (/tools/commander-level), read 25. 12. 2026. Legendary: Codex Helper, Theria and
 * Rise of Kingdoms Guides give the same 59 steps, the Fandom wiki the first 58 (no number for 59 → 60). Epic: Codex
 * Helper and Rise of Kingdoms Guides – every step is exactly five sixths of the legendary one. Advanced and elite
 * commanders are left out (for advanced the sources differ).
 */
const LEGENDARY: readonly number[] = [
  120, 360, 720, 1200, 3600, 7200, 10800, 14400, 18000, 22200, 27000, 32400, 38400, 45000, 52200, 60000, 67800, 75600, 84000, 90000,
  96000, 103200, 110400, 117600, 126000, 134400, 142800, 151200, 162000, 180000, 204000, 234000, 270000, 312000, 360000, 414000,
  474000, 540000, 660000, 810000, 960000, 1140000, 1320000, 1530000, 1740000, 1980000, 2220000, 2520000, 2820000, 2820000, 2820000,
  2820000, 2820000, 2820000, 2820000, 2820000, 2820000, 2820000, 2820000,
];

export const RARITIES = ['legendary', 'epic'] as const;
export type Rarity = (typeof RARITIES)[number];
/** [0] = from level 1 to 2 */
export const STEPS: Record<Rarity, readonly number[]> = { legendary: LEGENDARY, epic: LEGENDARY.map((xp) => (xp * 5) / 6) };

export const MAX_LEVEL = 60;
export const TARGETS: readonly number[] = [20, 30, 40, 50, 60];
/** XP of the Tomes of Knowledge – Codex Helper, Fandom and West Games */
export const TOMES = [100, 500, 1000, 5000, 10000, 20000, 50000] as const;
export const MAX_TOMES = 999_999;

/** one star allows 10 levels – Heaven Guardian (1. 12. 2026), Fandom and West Games */
export const stars = (level: number): number => Math.ceil(level / 10);

export const xpBetween = (rarity: Rarity, from: number, to: number): number =>
  STEPS[rarity].slice(from - 1, Math.max(from, to) - 1).reduce((sum, xp) => sum + xp, 0);

export const xpOf = (tomes: readonly number[]): number => TOMES.reduce((sum, xp, i) => sum + xp * (tomes[i] ?? 0), 0);

/** the level the XP is enough for, never over the target */
export function reached(rarity: Rarity, from: number, target: number, xp: number): number {
  let level = from;
  while (level < target && xpBetween(rarity, from, level + 1) <= xp) level++;
  return level;
}

/** the wanted target, or the next one over the level; null = the commander is at the top */
export function targetFor(level: number, wanted: number): number | null {
  return TARGETS.includes(wanted) && wanted > level ? wanted : (TARGETS.find((target) => target > level) ?? null);
}
