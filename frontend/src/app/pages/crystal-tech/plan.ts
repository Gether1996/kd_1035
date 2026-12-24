import { CrystalTech, Levels, Purchase, Troop, raise, startLevels } from './model';

/**
 * The order of the guide for F2P and low spenders (Sttuu: How to Get the MOST Out of Crystal Tech in KvK, 11/2026;
 * Omniarch: BEST Crystal Tech ORDER for F2P & Low Spend, 12/2025; KD 1035 forum 11/2026): economy first – Research
 * Center, Cutting Corners I and II, Cultural Exchange, the barbarian and Karuak crystals – then march capacity and the
 * healing cost; the last step is free. Each step raises techs to a level, the requirements on the way included (for
 * "one of" the chosen troops). The texts of the steps are in texts.ts, in the same order.
 */
export const PLAN: [id: string, level: number][][] = [
  [['crystal-center', 21]],
  [['cutting-corners-i', 5]],
  [['cutting-corners-ii', 10]],
  [['cultural-exchange', 15]],
  [['barbarian-bounties', 12], ['karuak-reports', 12]],
  [['call-to-arms-i', 10], ['call-to-arms-ii', 10]],
  [['special-concoctions-i', 9]],
  [['barbarian-bounties', 15], ['karuak-reports', 15], ['special-concoctions-i', 10]],
  [['special-concoctions-ii', 7]],
  [],
];

export interface StepResult {
  /** every tech's level after the step */
  levels: Levels;
  /** the techs the step raised: from → to */
  changes: { id: string; from: number; to: number }[];
  crystals: number;
  total: number;
  /** season coins of everything bought so far */
  coins: number;
}

/** The steps one after another for the chosen troops. */
export function walk(techs: CrystalTech[], troop: Troop, plan = PLAN): StepResult[] {
  const byId = new Map(techs.map((t) => [t.id, t]));
  const levels = startLevels(techs);
  let total = 0;
  let coins = 0;
  return plan.map((targets) => {
    const before = { ...levels };
    const bought: Purchase[] = [];
    for (const [id, level] of targets) raise(byId, levels, id, level, troop, bought);
    const crystals = bought.reduce((sum, p) => sum + p.crystals, 0);
    total += crystals;
    coins += bought.reduce((sum, p) => sum + (byId.get(p.id)!.coins[p.level - 1] ?? 0), 0);
    // in the order of the tree, left to right
    const changes = techs
      .filter((t) => levels[t.id] !== before[t.id])
      .map((t) => ({ id: t.id, from: before[t.id], to: levels[t.id] }));
    return { levels: { ...levels }, changes, crystals, total, coins };
  });
}
