/**
 * What the gem events cost and give on average – every number of /tools/gems in one place, read 24. 12. 2026. One source,
 * Sttuu's videos of 11–12/2026 (the big guide XxDpAJY2SgM and one video per event); only the price of 100 Wheel spins
 * (Heaven Guardian, Rise of Kingdoms Guides) and the gold heads of More Than Gems (Heaven Guardian, Packsify) have a
 * second one. Events change: check with the monthly guide update (docs/nastroje.md).
 */
export const GAINS = ['heads', 'materials', 'fragments', 'hours'] as const;
export type Gain = (typeof GAINS)[number];
/** gold heads, legendary materials, fragments of legendary blueprints, hours of speedups */
export type Gains = Readonly<Record<Gain, number>>;

/** a place to stop at: the milestone, all the gems up to it and what they bring altogether */
export interface Stop {
  at: number;
  cost: number;
  gains: Gains;
}

export type EventId = 'wheel' | 'egg' | 'hunt' | 'box';

export interface GemEvent {
  id: EventId;
  /** how many times it comes in WEEKS */
  runs: number;
  unit: 'spins' | 'floors';
  stops: readonly Stop[];
}

/** the shortest cycle with every event in it (Dhalruk comes once) */
export const WEEKS = 8;

const stop = (at: number, cost: number, heads: number, materials: number, fragments: number, days: number): Stop => ({
  at,
  cost,
  gains: { heads, materials, fragments, hours: days * 24 },
});

/** Hunt for History: 5 floors take 67.5 hammers of 200 gems, about 30 are free in every event; counted are the bought ones */
const HAMMERS = 67.5;
const FREE_HAMMERS = 30;
const hunt = (times: number): Stop => {
  const bought = times - FREE_HAMMERS / HAMMERS;
  return stop(times * 5, bought * HAMMERS * 200, 0, 2.6 * bought, 8 * bought, 2 * bought);
};

export const EVENTS: readonly GemEvent[] = [
  {
    id: 'egg',
    runs: 2,
    unit: 'spins',
    stops: [stop(10, 3600, 0, 1.2, 7.2, 2), stop(70, 32_400, 0, 11, 26, 20), stop(100, 46_800, 0, 14, 42, 28), stop(184, 87_000, 0, 24.5, 60.5, 48)],
  },
  {
    id: 'wheel',
    runs: 4,
    unit: 'spins',
    // spinning on all three days: 3 free, 2 at half price (400), the rest in stacks of 5 tickets for 3,600
    stops: [stop(10, 4400, 9.7, 0, 0, 4), stop(25, 15_200, 21.6, 0, 0, 10), stop(45, 29_600, 41, 0, 0, 19), stop(70, 47_600, 62.6, 0, 0, 34), stop(100, 69_200, 91.6, 0, 0, 47)],
  },
  { id: 'hunt', runs: 2, unit: 'floors', stops: [1, 2, 4, 6].map(hunt) },
  // all 20 floors: 31.3 materials for 88,000 gems – barely more than the VIP shop, so only the first floor
  { id: 'box', runs: 1, unit: 'floors', stops: [stop(1, 2300, 0, 1.6, 0, 52 / 24)] },
];

/** what one of each is worth in gems: the VIP shop, a gold head half of it (Sttuu would not pay more), an hour of speedups */
export const WORTH: Gains = { heads: 1000, materials: 2400, fragments: 1500, hours: 25 };

/** More Than Gems, twice in WEEKS for two days: gold heads on top of whatever the gems buy */
export const MORE_THAN_GEMS = { days: 4, tiers: { 7: { cost: 7000, heads: 5 }, 25: { cost: 25_000, heads: 13 } } } as const;
export type Tier = keyof typeof MORE_THAN_GEMS.tiers;

/** Armament, Reveal Thyself, twice in WEEKS: 80 tickets = one legendary armament with three stats for sure */
export const REVEAL = { runs: 2, cost: 4000 } as const;

/** gems a day by Sttuu: a player who does the daily quests, one who gathers gems too, the same with small packs */
export const PER_DAY = [300, 1400, 2100] as const;
