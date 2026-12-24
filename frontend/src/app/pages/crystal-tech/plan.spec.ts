import { describe, expect, it } from 'vitest';
import { raise, startLevels } from './model';
import { PLAN, walk } from './plan';
import { CRYSTAL_TECH_TEXTS } from './texts';
import { TECHS } from './tree';

const byId = new Map(TECHS.map((t) => [t.id, t]));

describe('Crystal Tech (guide, Gether 2. 12. 2026)', () => {
  it('the tree holds together: every tech named exists, at most four in a column', () => {
    const ids = new Set(TECHS.map((t) => t.id));
    expect(ids.size).toBe(TECHS.length);
    for (const t of TECHS) {
      for (const p of t.parents) expect(ids.has(p), `${t.id} → ${p}`).toBe(true);
      for (const n of t.needs) for (const [id] of n.of) expect(ids.has(id), `${t.id} needs ${id}`).toBe(true);
      expect([t.bonus.length, t.crystals.length]).toEqual([t.max, t.max]);
    }
    for (const step of PLAN) for (const [id] of step) expect(ids.has(id), id).toBe(true);
    const columns = new Map<number, number>();
    for (const t of TECHS) columns.set(t.column, (columns.get(t.column) ?? 0) + 1);
    expect(Math.max(...columns.values())).toBeLessThanOrEqual(4);
    // Research Center is the building before the tree
    expect(byId.get('crystal-center')!.column).toBe(-1);
  });

  it('every step and every stat has its text in both languages', () => {
    for (const texts of Object.values(CRYSTAL_TECH_TEXTS)) {
      expect(texts.plan.length).toBe(PLAN.length);
      for (const t of TECHS) {
        const known = texts.stats[t.stat] ?? Object.keys(texts.stats).find((k) => t.stat.endsWith(' ' + k));
        expect(known, t.stat).toBeTruthy();
      }
    }
  });

  it('the cards of step 3 and 9 promise what the plan really has by then', () => {
    const levels = startLevels(TECHS);
    const bonus = (id: string) => (levels[id] ? Math.abs(parseFloat(String(byId.get(id)!.bonus[levels[id] - 1]))) : 0);
    PLAN.forEach((step, i) => {
      for (const [id, level] of step) raise(byId, levels, id, level, 'infantry');
      if (i === 2) expect(levels['crystal-center']).toBeLessThan(25);
      if (i === 8) expect(bonus('special-concoctions-i') + bonus('special-concoctions-ii')).toBe(26);
    });
    for (const texts of Object.values(CRYSTAL_TECH_TEXTS)) expect(texts.plan[8].text).toMatch(/26 ?%/);
  });

  it('a level costs its crystals less the discount reached before it, the requirements first', () => {
    const levels = startLevels(TECHS);
    // Research Center has no discount and starts at 1
    expect(raise(byId, levels, 'crystal-center', 21, 'infantry').reduce((s, p) => s + p.crystals, 0)).toBe(900_000);
    // −3.3 %: the first level of Cutting Corners I needs Call To Arms I 1, which needs one march speed at 3 …
    const bought = raise(byId, levels, 'cutting-corners-i', 1, 'archer');
    expect(bought.map((p) => `${p.id} ${p.level}`)).toEqual([
      'improved-bows-i 1', 'fleet-of-foot-i 1', 'fleet-of-foot-i 2', 'improved-bows-i 2', 'improved-bows-i 3',
      'fleet-of-foot-i 3', 'call-to-arms-i 1', 'cutting-corners-i 1',
    ]);
    expect(bought[0].crystals).toBe(Math.round(30_000 * (1 - 0.033)));
    // … and Cutting Corners I 1 makes the next level 1 % cheaper on top
    const next = raise(byId, levels, 'cutting-corners-i', 2, 'archer');
    expect(next[0].crystals).toBe(Math.round(byId.get('cutting-corners-i')!.crystals[1] * (1 - 0.043)));
  });

  it('walks the plan for the chosen troops: economy first, the totals only grow', () => {
    const steps = walk(TECHS, 'infantry');
    expect(steps.length).toBe(PLAN.length);
    const last = steps[steps.length - 1];
    expect([last.levels['cutting-corners-i'], last.levels['cutting-corners-ii'], last.levels['cultural-exchange']]).toEqual([5, 10, 15]);
    expect(steps[2].levels['cutting-corners-ii']).toBe(10);
    for (let i = 1; i < steps.length; i++) expect(steps[i].total).toBeGreaterThanOrEqual(steps[i - 1].total);
    // Cutting Corners II done for about 6 million crystals (Sttuu: 7.8 million with the Crystal Mine)
    expect(steps[2].total).toBeGreaterThan(5_500_000);
    expect(steps[2].total).toBeLessThan(6_500_000);
    // the "one of" requirements take the chosen troops
    expect(steps[1].levels['quenched-blades-i']).toBe(3);
    const archers = walk(TECHS, 'archer');
    expect([archers[1].levels['improved-bows-i'], archers[1].levels['quenched-blades-i']]).toEqual([3, 0]);
    expect(archers[8].levels['archers-focus']).toBe(10);
    // the free last step raises nothing
    expect(last.changes).toEqual([]);
  });
});
