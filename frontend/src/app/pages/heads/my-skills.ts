import { March } from '../../core/kvk-api';
import { MarchCommander } from '../../core/marches-api';
import { Skill, aim, pairUp, parseLevels } from './model';

export interface MySkills {
  name: string;
  /** four levels, "5511" */
  levels: string;
}

const EXPERTISE = '5555';
const sum = (levels: string) => [...levels].reduce((total, level) => total + Number(level), 0);

/**
 * The commanders of the own marches whose skills are not finished, in the order of the marches, each once with the highest
 * levels. Only those the picker of the marches offers: the others are epic or take no gold heads (guides/roster.py).
 */
export function mySkills(marches: readonly March[], commanders: readonly MarchCommander[]): MySkills[] {
  const offered = new Set(commanders.filter((c) => c.pick).map((c) => c.name));
  const mine = new Map<string, string>();
  for (const march of marches) {
    for (const [name, levels] of [
      [march.primary, march.primary_skills],
      [march.secondary, march.secondary_skills],
    ] as const) {
      if (!name || !levels || !offered.has(name) || !parseLevels(levels)) continue;
      const known = mine.get(name);
      if (!known || sum(levels) > sum(known)) mine.set(name, levels);
    }
  }
  return [...mine].map(([name, levels]) => ({ name, levels })).filter(({ levels }) => levels !== EXPERTISE);
}

/** the levels of a commander with the targets set before, never under them; when nothing is left to do, the next usual target */
export function takeOver(levels: string, before: readonly Skill[], presets: readonly string[]): Skill[] {
  const now = [...levels].map(Number);
  const open = (skills: readonly Skill[]) => skills.some((s) => s.target > s.now);
  const kept = pairUp(now, before.map((s) => s.target));
  if (open(kept)) return kept;
  return presets.map((preset) => aim(pairUp(now, now), preset)).find(open) ?? kept;
}
