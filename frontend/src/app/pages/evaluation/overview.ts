import { Evaluation } from './scoring';

/**
 * "Požadovaný acclaim" (Gether 14. 10. 2026: a plain overview for the players, nothing to edit). The estimate is
 * counted in the browser from data the players must not get (the pair table, everyone's power), so an evaluator
 * publishes what it counts and the players with the overview switch read only that (/api/evaluation/overview/).
 */

/** one published row as the evaluators send and get it */
export interface OverviewRow {
  id: number;
  marches: number;
  /** marches the power asks for on top */
  missing: number;
  required: number;
  /** the power in millions (null = not written down) and the most the counted marches carry (null = none counted) –
   * Gether 14. 10. 2026: "kombinovaná aktuálna power / odporúčaná power" */
  power: number | null;
  recommended: number | null;
}

/** what the players with the overview switch see */
export interface OverviewPlayer extends OverviewRow {
  /** the name in the game, Discord as the fallback */
  name: string;
  avatar_url: string;
  /** the acclaim reached so far – live, written down by leadership (Gether 30. 11. 2026); null = not written down,
   * missing in an older response */
  acclaim?: number | null;
  /** the reader's own row */
  you: boolean;
}

/** how much of the required acclaim is done, % (Slim 30. 11. 2026: "koľko má kto splnené percentuálne"); null = unknown */
export function donePercent(current: number | null | undefined, required: number): number | null {
  return current == null || required <= 0 ? null : (current * 100) / required; // in this order: 1.45 of 5 M is 29 %, not 28.99…
}

/**
 * Slim: "farbiť na škále medzi červenou bledo tmavo a zelenou bledo tmavo", "to percento 100 %": under 100 % red – the
 * further from it the darker, from 100 % green – light at 100 %, dark from 150 % (at most 70 % green – white text keeps 4.5 : 1).
 */
export function doneColour(pct: number): string {
  if (pct < 100) return `color-mix(in srgb, var(--red-500) ${Math.round(20 + 60 * (1 - pct / 100))}%, transparent)`;
  return `color-mix(in srgb, var(--green-500) ${Math.round(25 + 45 * Math.min((pct - 100) / 50, 1))}%, transparent)`;
}

export interface Overview<T extends OverviewRow = OverviewRow> {
  /** null = nothing published */
  published_at: string | null;
  rows: T[];
}

/** the approved players the estimate counts something for – no marches and no power = nothing to ask */
export function overviewRows(evaluation: Evaluation): OverviewRow[] {
  return evaluation.rows
    .filter((r) => r.player.approved && r.counted + r.missing > 0)
    .map((r) => ({
      id: r.player.id,
      marches: r.counted,
      missing: r.missing,
      required: r.acclaim.required,
      power: tenth(r.player.power),
      recommended: tenth(r.ownLimit),
    }))
    .sort((a, b) => b.required - a.required || a.id - b.id);
}

const tenth = (n: number | null) => (n === null ? null : Math.round(n * 10) / 10);

const KEYS = ['required', 'marches', 'missing', 'power', 'recommended'] as const;

/** the power above what the counted marches carry – red, the "+N" marches say how many the power asks for */
export const overOwn = (row: Pick<OverviewRow, 'power' | 'recommended'>) =>
  row.power !== null && row.recommended !== null && row.power > row.recommended;

/** how many players would see something else after publishing again (new, gone or changed) */
export function overviewChanges(published: OverviewRow[], now: OverviewRow[]): number {
  const before = new Map(published.map((r) => [r.id, r]));
  let changes = 0;
  for (const row of now) {
    const old = before.get(row.id);
    const same = old && KEYS.every((key) => (old[key] ?? null) === row[key]);
    if (!same) changes++;
    before.delete(row.id);
  }
  return changes + before.size;
}
