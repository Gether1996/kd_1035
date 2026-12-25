import { clean } from '../ap/model';

/**
 * How many wounded to heal at once so that the help of the alliance finishes the batch (/tools/healing). One help takes
 * 1% of the time left, at least a minute; the alliance technology Together We Rise adds to the minute (Fandom wiki
 * 26. 9. 2026, Theria 26. 11. 2026, Codex Helper 12/2026). Up to 100 helps the minimum always wins: 1% of a batch
 * that long is never more.
 */
export const HELP_SECONDS = [60, 75, 90, 105, 135, 180] as const;
export const MAX_HELPS = 100;
/** Alliance Center 25 */
export const DEFAULT_HELPS = '30';
export const MAX_LEVEL = HELP_SECONDS.length - 1;

export const TIERS = [5, 4] as const;
export type Tier = (typeof TIERS)[number];
export const KINDS = ['infantry', 'cavalry', 'archer', 'engineering'] as const;
export type Kind = (typeof KINDS)[number];
export const RESOURCES = ['food', 'wood', 'stone', 'gold'] as const;
type Costs = readonly [food: number, wood: number, stone: number, gold: number];

/** seconds and resources for one wounded without bonuses – the same in Codex Helper (12/2026) and Zenith-One/rok-compensation (12/2020) */
export const SECONDS: Record<Tier, number> = { 4: 3, 5: 4 };
export const COSTS: Record<Tier, Record<Kind, Costs>> = {
  4: { infantry: [120, 120, 0, 8], cavalry: [120, 0, 90, 8], archer: [0, 120, 90, 8], engineering: [80, 80, 60, 8] },
  5: { infantry: [320, 320, 0, 160], cavalry: [320, 0, 240, 160], archer: [0, 320, 240, 160], engineering: [200, 200, 160, 160] },
};

/** what may stay in the field of the bonus: digits and one comma or dot, below 1000% */
export function percent(text: string): string {
  const [whole, ...rest] = clean(text).split(/(?=[.,])/);
  return whole.slice(0, 3) + rest.join('');
}

export interface Batch {
  troops: number;
  /** what the helps take off – the longest time the hospital may show */
  seconds: number;
  costs: number[];
}

export function batch(tier: Tier, kind: Kind, speed: number, helps: number, level: number): Batch {
  const seconds = helps * HELP_SECONDS[level];
  // 30% more speed is 1.3 only on paper, in binary a hair less
  const troops = Math.floor((seconds * (1 + speed / 100)) / SECONDS[tier] + 1e-6);
  return { troops, seconds, costs: COSTS[tier][kind].map((cost) => cost * troops) };
}
