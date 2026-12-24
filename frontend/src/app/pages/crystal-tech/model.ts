/**
 * The Crystal Tech tree of the KvK (guide "Crystal Tech", Gether 2. 12. 2026) and the arithmetic of the Crystal Tech
 * simulator it links to: a level costs its crystals less the discount of Research Center and Cutting Corners I + II
 * reached before it (Research Center itself has no discount); a level may first need other techs ("all" or "one of").
 */

export type Troop = 'infantry' | 'archer' | 'cavalry' | 'siege';
export const TROOPS: Troop[] = ['infantry', 'archer', 'cavalry', 'siege'];

export interface CrystalTech {
  /** "cutting-corners-i" */
  id: string;
  /** the game's name, never translated */
  name: string;
  /** the stat the simulator names it by ("Crystal Cost", "Infantry Attack") */
  stat: string;
  /** the troops it is for, null for all */
  troop: Troop | null;
  max: number;
  /** the bonus at level 1 … max ("+5.0%") */
  bonus: string[];
  /** crystals of level 1 … max before any discount */
  crystals: number[];
  /** season coins of level 1 … max */
  coins: number[];
  /** the % of crystal cost it saves at level 1 … max (Research Center, Cutting Corners) */
  discount: number[];
  /** /img/crystal-tech/<icon>.webp */
  icon: string;
  /** the techs it hangs on in the tree (lines) */
  parents: string[];
  /** before level `level`: all of / one of these techs at these levels */
  needs: { level: number; one: boolean; of: [string, number][] }[];
  /** position in the tree: the column and the slot 0–3 (halves for shorter columns); -1 = the building */
  column: number;
  slot: number;
}

export type Levels = Record<string, number>;

/** a level bought on the way: which, what it cost */
export interface Purchase {
  id: string;
  level: number;
  crystals: number;
}

/** Research Center starts at level 1 in the game, everything else at 0 */
export function startLevels(techs: CrystalTech[]): Levels {
  return Object.fromEntries(techs.map((t) => [t.id, t.column < 0 ? 1 : 0]));
}

function discount(techs: Map<string, CrystalTech>, levels: Levels): number {
  let total = 0;
  for (const [id, level] of Object.entries(levels)) {
    const t = techs.get(id);
    if (t?.discount.length && level > 0) total += t.discount[level - 1];
  }
  return total;
}

/**
 * Raises a tech to a level and everything it needs first, in the order the game asks for them; "one of" takes the
 * tech of the chosen troops, else the first. Returns the levels bought – `levels` is updated in place.
 */
export function raise(
  techs: Map<string, CrystalTech>,
  levels: Levels,
  id: string,
  target: number,
  troop: Troop,
  bought: Purchase[] = [],
): Purchase[] {
  const tech = techs.get(id);
  if (!tech) throw new Error(`No tech ${id}`);
  const goal = Math.min(target, tech.max);
  while ((levels[id] ?? 0) < goal) {
    const next = (levels[id] ?? 0) + 1;
    for (const need of tech.needs.filter((n) => n.level === next)) {
      if (need.one) {
        if (need.of.some(([other, level]) => (levels[other] ?? 0) >= level)) continue;
        const [other, level] = need.of.find(([o]) => techs.get(o)?.troop === troop) ?? need.of[0];
        raise(techs, levels, other, level, troop, bought);
      } else {
        for (const [other, level] of need.of) raise(techs, levels, other, level, troop, bought);
      }
    }
    const base = tech.crystals[next - 1];
    const cost = tech.column < 0 ? base : base * (1 - discount(techs, levels) / 100);
    levels[id] = next;
    bought.push({ id, level: next, crystals: Math.round(cost) });
  }
  return bought;
}
