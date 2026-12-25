import { CommanderRef, commanderKey } from '../../core/commander-index';
import { GuideCategory } from '../../core/i18n/i18n';

// Which marches to send to the field so that no commander is needed twice – from the pair tables and the line-ups of
// the three field guides (GET /api/commanders/lineups/, backend/guides/commander_index.py). No numbers of our own: the
// guides' line-ups first, then the order of their tables.

export type FieldTroop = 'cavalry' | 'infantry' | 'archer';
export const FIELD_TROOPS: FieldTroop[] = ['cavalry', 'infantry', 'archer'];
/** the most marches of one troop type the guides have line-ups for */
export const MOST_OF_ONE = 3;

/** a cell may name alternatives ("Attila / Gang Gamchan") */
export interface FieldPair {
  primary: CommanderRef[];
  secondary: CommanderRef[];
}

export interface FieldGuide {
  troop: FieldTroop;
  slug: string;
  category: GuideCategory;
  title_sk: string;
  title_cs: string;
  title_en?: string;
  /** the pair table, best first */
  pairs: FieldPair[];
  lineups: FieldPair[][];
}

export interface FieldMarch {
  key: string;
  primary: CommanderRef;
  secondary: CommanderRef;
}

export type Mix = Record<FieldTroop, number>;

export interface TroopPlan {
  guide: FieldGuide;
  marches: FieldMarch[];
  /** how many of the wanted marches have no pair */
  empty: number;
  /** a commander the player does not have who would fill one of them */
  wanted: CommanderRef | null;
}

const keyOf = (c: CommanderRef) => commanderKey(c.name);

const expand = (pair: FieldPair): FieldMarch[] =>
  pair.primary.flatMap((primary) =>
    pair.secondary.map((secondary) => ({ key: `${keyOf(primary)}+${keyOf(secondary)}`, primary, secondary })),
  );

/** the same marches in any order */
const setKey = (marches: FieldMarch[]) =>
  marches
    .map((m) => m.key)
    .sort()
    .join('|');

interface Prepared {
  guide: FieldGuide;
  marches: FieldMarch[];
  /** set of marches → the position of the line-up in the guide, its marches in the guide's order */
  lineups: Map<string, Option>;
}

function prepare(guide: FieldGuide): Prepared {
  const marches = new Map<string, FieldMarch>();
  // the table first: its order is the guide's; a line-up may name a pair the table does not have
  for (const march of [...guide.pairs, ...guide.lineups.flat()].flatMap(expand)) {
    if (!marches.has(march.key)) marches.set(march.key, march);
  }
  const lineups = new Map<string, Option>();
  guide.lineups.forEach((lineup, index) => {
    const variants = lineup.reduce<FieldMarch[][]>((sets, pair) => sets.flatMap((set) => expand(pair).map((m) => [...set, m])), [[]]);
    for (const variant of variants) {
      const key = setKey(variant);
      if (!lineups.has(key)) lineups.set(key, { marches: variant, rank: index });
    }
  });
  return { guide, marches: [...marches.values()], lineups };
}

interface Option {
  marches: FieldMarch[];
  rank: number;
}

/** Lower is better: a line-up of the guide, then a line-up of two and one more march, then the order of the table. */
function optionOf(set: { march: FieldMarch; index: number }[], lineups: Map<string, Option>): Option {
  const marches = set.map((s) => s.march);
  if (set.length < 2) return { marches, rank: set[0]?.index ?? 0 };
  const whole = lineups.get(setKey(marches));
  if (whole) return whole;
  let best: Option = { marches, rank: 100 + set.reduce((sum, s) => sum + s.index, 0) };
  if (set.length === 3) {
    for (const extra of set) {
      const two = lineups.get(setKey(set.filter((s) => s !== extra).map((s) => s.march)));
      if (two && 50 + two.rank + extra.index < best.rank) best = { marches: [...two.marches, extra.march], rank: 50 + two.rank + extra.index };
    }
  }
  return best;
}

const better = (a: Option, b: Option | undefined) =>
  !b || a.marches.length > b.marches.length || (a.marches.length === b.marches.length && a.rank < b.rank);

/** The best set of up to `count` marches for every combination of the commanders other troop types want too. */
function options(guide: Prepared, count: number, owned: ReadonlySet<string>, shared: Map<string, number>): Map<number, Option> {
  const ready = guide.marches
    .map((march, index) => ({ march, index, keys: [keyOf(march.primary), keyOf(march.secondary)] }))
    .filter((m) => m.keys.every((k) => owned.has(k)));
  const best = new Map<number, Option>();
  const walk = (from: number, set: typeof ready, used: Set<string>) => {
    const mask = [...used].reduce((bits, key) => bits | (shared.get(key) ?? 0), 0);
    const option = optionOf(set, guide.lineups);
    if (better(option, best.get(mask))) best.set(mask, option);
    if (set.length === count) return;
    for (let i = from; i < ready.length; i++) {
      if (ready[i].keys.some((k) => used.has(k))) continue;
      walk(i + 1, [...set, ready[i]], new Set([...used, ...ready[i].keys]));
    }
  };
  walk(0, [], new Set());
  return best;
}

/** The marches of every guide: as many as possible, then the best ranks – over all troop types at once. */
function solve(guides: Prepared[], mix: Mix, owned: ReadonlySet<string>): FieldMarch[][] {
  const seen = new Map<string, number>();
  for (const guide of guides) {
    for (const key of new Set(guide.marches.flatMap((m) => [keyOf(m.primary), keyOf(m.secondary)]))) {
      seen.set(key, (seen.get(key) ?? 0) + 1);
    }
  }
  const shared = new Map([...seen].filter(([, n]) => n > 1).map(([key], i) => [key, 1 << i]));
  let plans = new Map<number, { total: Option; parts: FieldMarch[][] }>([[0, { total: { marches: [], rank: 0 }, parts: [] }]]);
  for (const guide of guides) {
    const next: typeof plans = new Map();
    for (const [mask, option] of options(guide, mix[guide.guide.troop], owned, shared)) {
      for (const [taken, plan] of plans) {
        if (taken & mask) continue; // a commander both want
        const total = { marches: [...plan.total.marches, ...option.marches], rank: plan.total.rank + option.rank };
        if (better(total, next.get(taken | mask)?.total)) next.set(taken | mask, { total, parts: [...plan.parts, option.marches] });
      }
    }
    plans = next;
  }
  let best: { total: Option; parts: FieldMarch[][] } | undefined;
  for (const plan of plans.values()) if (better(plan.total, best?.total)) best = plan;
  return best?.parts ?? guides.map(() => []);
}

export function lineUp(guides: FieldGuide[], mix: Mix, owned: ReadonlySet<string>): TroopPlan[] {
  const prepared = guides.map(prepare);
  const parts = solve(prepared, mix, owned);
  const filled = Object.fromEntries(prepared.map((p, i) => [p.guide.troop, parts[i].length])) as Mix;
  return prepared.map((p, i) => {
    const empty = mix[p.guide.troop] - parts[i].length;
    let wanted: CommanderRef | null = null;
    if (empty > 0) {
      const tried = new Set<string>();
      // the marches there are and one more of this troop type – the others may change their pairs, not lose a place
      const more = { ...filled, [p.guide.troop]: parts[i].length + 1 };
      const fills = (c: CommanderRef) => solve(prepared, more, new Set([...owned, keyOf(c)])).flat().length > parts.flat().length;
      for (const march of p.marches) {
        const missing = [march.primary, march.secondary].filter((c) => !owned.has(keyOf(c)));
        if (missing.length !== 1 || tried.has(keyOf(missing[0]))) continue;
        tried.add(keyOf(missing[0]));
        if (fills(missing[0])) {
          wanted = missing[0];
          break;
        }
      }
      // or somebody of another troop type, who sets free the one this type needs
      const others = prepared.filter((o) => o !== p).flatMap((o) => o.marches.flatMap((m) => [m.primary, m.secondary]));
      for (const c of wanted ? [] : others) {
        if (owned.has(keyOf(c)) || tried.has(keyOf(c))) continue;
        tried.add(keyOf(c));
        if (fills(c)) {
          wanted = c;
          break;
        }
      }
    }
    return { guide: p.guide, marches: parts[i], empty, wanted };
  });
}

/** Where the mix starts: the player's own field marches; with fewer than three of them two, two and one – to be changed. */
export function startMix(kinds: string[]): Mix {
  const mix: Mix = { cavalry: 0, infantry: 0, archer: 0 };
  for (const troop of FIELD_TROOPS) mix[troop] = Math.min(MOST_OF_ONE, kinds.filter((k) => k === troop).length);
  if (sum(mix) < 3) return { cavalry: 2, infantry: 2, archer: 1 };
  while (sum(mix) > MOST_MARCHES) mix[FIELD_TROOPS.reduce((a, b) => (mix[b] >= mix[a] ? b : a))]--;
  return mix;
}

/** "3.2.1" ↔ cavalry, infantry, archers; anything the buttons could not set = nothing */
export function parseMix(text: string | undefined): Mix | null {
  if (!text || !/^[0-3]\.[0-3]\.[0-3]$/.test(text)) return null;
  const [cavalry, infantry, archer] = text.split('.').map(Number);
  const mix = { cavalry, infantry, archer };
  return sum(mix) >= 1 && sum(mix) <= MOST_MARCHES ? mix : null;
}

export const writeMix = (mix: Mix | null) => (mix ? FIELD_TROOPS.map((troop) => mix[troop]).join('.') : undefined);

/** the game's most marches at once */
export const MOST_MARCHES = 7;
export const sum = (mix: Mix) => mix.cavalry + mix.infantry + mix.archer;
