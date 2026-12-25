import { March } from '../../core/kvk-api';
import { ITEMS, Item, Piece, Step, pieceCost } from './items';
import { Bag, Counts, goal } from './model';

/** The next Iconic tier of a piece the player wears, against the whole bag. */
export interface NextStep extends Piece {
  /** commanders whose marches wear it at this tier */
  marches: string[];
  /** legendary materials missing, 0 = the bag is enough */
  missing: number;
  /** the chests have to help */
  chests: boolean;
}

/** how many steps that are not covered yet are worth showing */
export const CLOSEST = 3;

/**
 * What the bag is enough for on the equipment of the own marches: every piece on its own, not all together. Only the
 * next tier of awakened pieces whose Iconic cost we have (two sources, items.ts); the same piece at the same tier in more
 * marches is one row. Enough: in the order of the marches – by price gloves and boots would always win. Then the closest.
 */
export function nextSteps(marches: readonly March[], bag: Bag, chests: Counts): { enough: NextStep[]; closest: NextStep[] } {
  const steps = new Map<string, { item: Item; step: Step; marches: string[] }>();
  for (const march of marches) {
    for (const worn of Object.values(march.gear ?? {})) {
      const item = worn && worn.iconic >= 1 && worn.iconic < 5 ? ITEMS.find((i) => i.id === worn.item && i.iconic) : undefined;
      if (!item) continue;
      const step = `${worn.iconic * 10 + worn.iconic + 1}` as Step;
      const key = `${item.id}~${step}`;
      const found = steps.get(key) ?? { item, step, marches: [] };
      if (march.primary && !found.marches.includes(march.primary)) found.marches.push(march.primary);
      steps.set(key, found);
    }
  }
  const all = [...steps.values()].map((piece): NextStep => {
    const { lacks, missing } = goal(bag, chests, pieceCost(piece));
    return { ...piece, missing, chests: Object.values(lacks).some((n) => n > 0) };
  });
  return {
    enough: all.filter((s) => !s.missing),
    closest: all
      .filter((s) => s.missing)
      .sort((a, b) => a.missing - b.missing)
      .slice(0, CLOSEST),
  };
}
