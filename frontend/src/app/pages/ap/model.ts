/**
 * How many barbarian forts the action points cover (/tools/action-points). The bar refills by about 1 AP in 45 seconds
 * (Heaven Guardian 1. 12. 2026, RokdBot 13. 6. 2026 – both call it an estimate of the community), a bonus speeds it up,
 * and only while the bar is not full.
 */
export const POTIONS = [50, 100, 500, 1000] as const;
const REFILL_A_DAY = 86_400 / 45;

/**
 * A fort of level 1–10 (GachaData 22. 10. 2026; RoK Nut Academy 30. 11. 2026: 140 with every talent) and of level 11 up –
 * the ones in KvK –, to start or to join (Rise of Kingdoms Guides 2. 1. 2026, GachaData).
 */
export const FORTS = { home: 150, kvk: 300 } as const;

export interface Plan {
  /** action points on the bar */
  now: number;
  /** how many potions of each size */
  potions: readonly number[];
  /** days left and the bonus to the refill in percent */
  days: number;
  bonus: number;
  /** action points one fort costs */
  fort: number;
  /** forts the player wants, 0 = no target */
  target: number;
}

export interface Result {
  fromPotions: number;
  fromRefill: number;
  total: number;
  forts: number;
  left: number;
  /** action points missing for the target */
  missing: number;
}

export function forts({ now, potions, days, bonus, fort, target }: Plan): Result {
  const fromPotions = POTIONS.reduce((sum, size, i) => sum + size * (potions[i] ?? 0), 0);
  // 12.5 days with 15% are exactly 27 600, in binary a hair less
  const fromRefill = Math.floor(days * REFILL_A_DAY * (1 + bonus / 100) + 1e-6);
  const total = now + fromPotions + fromRefill;
  return {
    fromPotions,
    fromRefill,
    total,
    forts: fort ? Math.floor(total / fort) : 0,
    left: fort ? total % fort : total,
    missing: Math.max(0, target * fort - total),
  };
}

/** the most a field takes */
export const MAX_FIELD = 999_999;

/** what the fields of days and percent keep of the typed text: digits with one comma or dot */
export function clean(text: string): string {
  const kept = text.replace(/[^\d.,]/g, '').slice(0, 6);
  const [whole, ...rest] = kept.split(/[.,]/);
  return rest.length ? whole + kept[whole.length] + rest.join('').slice(0, 2) : whole;
}

export const number = (text: string): number => Number(text.replace(',', '.')) || 0;
