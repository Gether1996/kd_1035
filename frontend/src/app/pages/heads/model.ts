/**
 * How many sculptures the skills of a commander cost (/tools/heads). The price belongs to the order of the upgrade, not to
 * the skill: the first upgrade of any skill costs 10, the sixteenth 80. An upgrade lands on any open skill under 5 up to
 * the skill lock, which the player moves (Touch, Tap, Play 30. 1. 2024): set on the second skill, nothing falls on the
 * third and fourth. So most targets have one exact price; where luck stays, there is a best and a worst case with the lock
 * used well – exact too, no averages (nobody has published the odds). Costs: Heaven Guardian (16. 12. 2026) and Packsify
 * (3. 12. 2026), the same numbers; 690 for a whole legendary commander also matches Gether's screenshot of a reset
 * (84 + 606, guide reset-commandera).
 */
export type Rarity = 'legendary' | 'epic';

export const RARITIES: readonly Rarity[] = ['legendary', 'epic'];

export const COSTS: Record<Rarity, readonly number[]> = {
  legendary: [10, 10, 15, 15, 30, 30, 40, 40, 45, 45, 50, 50, 75, 75, 80, 80],
  epic: [10, 10, 10, 20, 20, 20, 20, 30, 30, 30, 30, 40, 40, 40, 40, 50],
};

export const MAX_LEVEL = 5;
export const SKILLS = 4;

/** `now` 0 = still locked, upgrades cannot land on it; its target is 0 too */
export interface Skill {
  now: number;
  target: number;
}

export type StepState = 'done' | 'need' | 'maybe' | 'rest' | 'locked';

export interface Plan {
  /** upgrades and sculptures when every upgrade lands where it should / where it helps the least, the lock used well */
  best: { upgrades: number; heads: number };
  worst: { upgrades: number; heads: number };
  /** the worst luck without the lock */
  unlocked: { upgrades: number; heads: number };
  /** what the open skills cost to the maximum */
  full: number;
  steps: { cost: number; state: StepState }[];
}

const sum = (numbers: readonly number[]) => numbers.reduce((a, b) => a + b, 0);

/** upgrades already paid for, and how many the open skills can still take */
function progress(skills: readonly Skill[]): { done: number; room: number } {
  const open = skills.filter((s) => s.now > 0);
  return { done: sum(open.map((s) => s.now - 1)), room: sum(open.map((s) => MAX_LEVEL - s.now)) };
}

/** the fewest upgrades that reach the target whatever the luck: before each one the player puts the lock where it helps most */
function guaranteed(skills: readonly Skill[]): number {
  const known = new Map<string, number>();
  const from = (now: number[]): number => {
    if (now.every((level, i) => level >= skills[i].target)) return 0;
    const key = now.join('');
    let fewest = known.get(key);
    if (fewest !== undefined) return fewest;
    fewest = Infinity;
    // the lock on skill 1, 2, …: the worst of the skills up to it
    let worst = 0;
    now.forEach((level, i) => {
      if (!level) return;
      if (level < MAX_LEVEL) worst = Math.max(worst, 1 + from(now.map((l, j) => (j === i ? l + 1 : l))));
      if (worst) fewest = Math.min(fewest!, worst);
    });
    known.set(key, fewest);
    return fewest;
  };
  return from(skills.map((s) => s.now));
}

export function plan(rarity: Rarity, skills: readonly Skill[]): Plan {
  const costs = COSTS[rarity];
  const { done, room } = progress(skills);
  const missing = skills.filter((s) => s.now > 0 && s.target > s.now);
  const best = sum(missing.map((s) => s.target - s.now));
  // the worst luck without the lock: everything else is at the maximum before the last wanted skill gets its last level
  const unlocked = missing.length ? room - Math.min(...missing.map((s) => MAX_LEVEL - s.target)) : 0;
  const worst = guaranteed(skills);
  const price = (upgrades: number) => ({ upgrades, heads: sum(costs.slice(done, done + upgrades)) });
  return {
    best: price(best),
    worst: price(worst),
    unlocked: price(unlocked),
    full: price(room).heads,
    steps: costs.map((cost, i) => ({
      cost,
      state: i < done ? 'done' : i < done + best ? 'need' : i < done + worst ? 'maybe' : i < done + room ? 'rest' : 'locked',
    })),
  };
}

/** how far the player's own sculptures reach */
export function afford(rarity: Rarity, skills: readonly Skill[], heads: number): { upgrades: number; left: number } {
  const { done, room } = progress(skills);
  let upgrades = 0;
  let left = heads;
  while (upgrades < room && COSTS[rarity][done + upgrades] <= left) {
    left -= COSTS[rarity][done + upgrades];
    upgrades++;
  }
  return { upgrades, left };
}

/** universal gold heads in the daily VIP chest: VIP 10–11, 12–13, 14 and more (Rise of Kingdoms Guides 1/2026, Heaven
 * Guardian and Packsify 12/2026) */
export const VIP_HEADS = [0, 1, 2, 3] as const;

/** gold heads in 4 weeks; More Than Gems comes once in them */
export const income = (vip: number, moreThanGems: number, other: number): number => vip * 28 + moreThanGems + other;

/** the days until `missing` heads come together; null = never at this pace, or later than anyone plans (5 years) */
export function daysFor(missing: number, inFourWeeks: number): number | null {
  if (missing <= 0) return 0;
  const days = Math.ceil((missing * 28) / inFourWeeks);
  return days <= 5 * 365 ? days : null;
}

/** "5511" → the levels; anything else null. Stars open the skills in order: nothing is open after a locked one. */
export function parseLevels(text: string | undefined): number[] | null {
  return text && /^(?=.{4}$)[1-5]+0*$/.test(text) ? [...text].map(Number) : null;
}

/** the level of one skill set by hand: locking it locks the ones after it, opening it opens the ones before */
export function setLevel(skills: readonly Skill[], index: number, level: number): Skill[] {
  return skills.map((s, i) => {
    if (i === index) return { now: level, target: level && Math.max(level, s.target) };
    if (!level && i > index) return { now: 0, target: 0 };
    return level && i < index && !s.now ? { now: 1, target: 1 } : s;
  });
}

/** levels and targets that fit together: a target is never under the level, a locked skill has none */
export function pairUp(now: readonly number[], target: readonly number[]): Skill[] {
  return now.map((level, i) => ({ now: level, target: level ? Math.max(level, target[i]) : 0 }));
}

/** a usual target such as 5551: a locked skill it wants is open then */
export function aim(skills: readonly Skill[], preset: string): Skill[] {
  const wanted = [...preset].map(Number);
  return pairUp(
    skills.map((s, i) => (s.now === 0 && wanted[i] > 1 ? 1 : s.now)),
    wanted,
  );
}
