import { ChangeDetectionStrategy, Component, DOCUMENT, Injectable, DestroyRef, afterNextRender, computed, inject, linkedSignal, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { dayMonthOfIso } from '../../core/i18n/dates';
import { I18n } from '../../core/i18n/i18n';
import { INSTANCE } from '../../core/instance';
import { parseGameNumber } from '../../shared/game-number';
import { Icon } from '../../shared/icon';
import { PageHeader } from '../../shared/page-header';
import { parsePower } from '../../shared/power';
import { typedEarly } from '../../shared/typed-early';
import { ResultBar } from '../tools/result-bar';
import { toolPage } from '../tools/tool-page';
import { PASSPORT_TEXTS } from './texts';

/**
 * Passport Pages needed to migrate, by account power: [upper limit in millions (inclusive), pages, pages in the
 * immigration window at the end of a KvK, to a kingdom of the same KvK (Gether 24. 12. 2026)]. The usual pages are the same in
 * riseofkingdomsguides.com (2. 1. 2026), codexhelper.com and infocat-rok.com (both checked 11. 10. 2026). Exactly at a
 * limit (e.g. 40 000 000) the calculators disagree by one row; we follow codexhelper (the lower row). The pages at the
 * end of a KvK: codexhelper.com (24. 12. 2026) and infocat-rok.com, and single rows in the videos of Sttuu (2. 1. 2026,
 * 70 M: 40 → 25), SealGaming (23. 8. 2026, 80–85 M: 55 → 47) and Archer syndicate (30. 6. 2023, 51 M: 25 → 12).
 */
export const PASSPORTS: [number, number, number][] = [
  [10, 1, 1],
  [15, 2, 1],
  [20, 3, 1],
  [25, 4, 1],
  [30, 6, 1],
  [35, 9, 2],
  [40, 12, 3],
  [45, 15, 5],
  [50, 20, 8],
  [55, 25, 12],
  [60, 30, 15],
  [65, 35, 20],
  [70, 40, 25],
  [75, 45, 32],
  [80, 50, 40],
  [85, 55, 47],
  [90, 60, 54],
  [95, 65, 61],
  [100, 70, 67],
  [Infinity, 75, 73],
];
/** alliance credits per Passport Page in the alliance shop (same three sources) */
export const PAGE_PRICE = 600_000;
/** power of one troop the player still sends to the hospital – wounded troops do not count (the power shown in the
 * game already leaves out the ones there now) */
const HOSPITAL_POWER = { t4: 4, t5: 10 };

export interface PassportResult {
  /** power that counts, after the troops the player still sends to the hospital */
  power: number;
  pages: number;
  credits: number;
  /** pages at the end of a KvK, to a kingdom of the same KvK */
  kvkPages: number;
  /** index of the row in PASSPORTS */
  row: number;
}

export function passportsFor(power: number, hospital = { t4: 0, t5: 0 }): PassportResult {
  const counted = Math.max(0, power - hospital.t4 * HOSPITAL_POWER.t4 - hospital.t5 * HOSPITAL_POWER.t5);
  const row = PASSPORTS.findIndex(([limit]) => counted <= limit * 1_000_000);
  const [, pages, kvkPages] = PASSPORTS[row];
  return { power: counted, pages, credits: pages * PAGE_PRICE, kvkPages, row };
}

/** "300 000", "300,000", "300K" – empty = 0, null = not a number of troops */
function troops(text: string): number | null {
  const n = parseGameNumber(text);
  return n === undefined ? null : (n ?? 0);
}

/** what is typed into the calculator – the page in the other language is a new component */
@Injectable({ providedIn: 'root' })
export class PassportInput {
  power = '';
  t4 = '';
  t5 = '';
}

/**
 * /tools/migration (until 24. 12. 2026 in the migration block of /about): power → Passport Pages and alliance credits,
 * the whole table (prerendered for search engines) and the game's migration conditions, with dated sources. The power is
 * not in the address like the choices of the other tools: it says something about the player's account.
 */
@Component({
  selector: 'app-passports-page',
  imports: [RouterLink, Icon, PageHeader, ResultBar],
  templateUrl: './passports-page.html',
  styleUrl: './passports-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PassportsPage {
  protected readonly i18n = inject(I18n);
  protected readonly t = computed(() => PASSPORT_TEXTS[this.i18n.lang()]);
  protected readonly crumbs = toolPage('passports', this.t, true);
  protected readonly rows = PASSPORTS.map(([limit, pages, kvkPages], i) => ({
    from: i ? PASSPORTS[i - 1][0] : 0,
    to: limit,
    pages,
    kvkPages,
  }));

  /** "od 9. 1. 2027 …" – the window of the kingdom's own KvK, until it closes; decided in the browser, a prerendered page
   * would keep it after its end */
  private readonly now = signal<number | null>(null);
  protected readonly window = computed(() => {
    const [from, to] = INSTANCE.kvkMigration;
    const now = this.now();
    if (!from || !to || now === null || now >= Date.parse(to)) return null;
    const locale = this.i18n.locale();
    return this.t().kvk.window.replace('{from}', dayMonthOfIso(from, locale, true)).replace('{to}', dayMonthOfIso(to, locale, true));
  });

  private readonly typed = inject(PassportInput);
  private readonly early = typedEarly('passports-power');
  protected readonly text = linkedSignal(() => this.early() || this.typed.power);
  private readonly earlyT4 = typedEarly('passports-t4');
  private readonly earlyT5 = typedEarly('passports-t5');
  protected readonly t4Text = linkedSignal(() => this.earlyT4() || this.typed.t4);
  protected readonly t5Text = linkedSignal(() => this.earlyT5() || this.typed.t5);
  /** the troops part starts open when something is written there or the player opened it before the page came alive */
  protected readonly hospital =
    !!(this.typed.t4 || this.typed.t5) || !!(inject(DOCUMENT).getElementById('passports-hospital') as HTMLDetailsElement | null)?.open;
  /** null = not a number of troops */
  protected readonly t4 = computed(() => troops(this.t4Text()));
  protected readonly t5 = computed(() => troops(this.t5Text()));
  protected readonly power = computed(() => parsePower(this.text()));
  protected readonly result = computed(() => {
    const [power, t4, t5] = [this.power(), this.t4(), this.t5()];
    if (!power || t4 === null || t5 === null) return null;
    const result = passportsFor(power, { t4, t5 });
    // nothing left: a typo, not one page
    return result.power ? result : null;
  });
  /** the result in one line for the bar on phones */
  protected readonly brief = computed(() => {
    const result = this.result();
    return result && this.pages(result.pages);
  });
  protected readonly tooMany = computed(() => !!this.power() && this.t4() !== null && this.t5() !== null && !this.result());
  /** why there is no result, '' while nothing is typed */
  protected readonly problem = computed(() => {
    const p = this.t();
    if (this.result()) return '';
    return this.tooMany() ? p.troopsTooMany : this.power() ? p.troopsInvalid : this.text() ? p.invalid : '';
  });
  /** the row below: how many pages a little less power would cost */
  protected readonly lower = computed(() => {
    const result = this.result();
    if (!result || !result.row) return null;
    const [limit, pages] = PASSPORTS[result.row - 1];
    return this.t().lower.replace('{power}', this.millions(limit)).replace('{pages}', this.pages(pages));
  });

  constructor() {
    const destroyed = inject(DestroyRef);
    afterNextRender(() => {
      this.now.set(Date.now());
      // a tab left open over the end of the window
      const minute = setInterval(() => this.now.set(Date.now()), 60_000);
      destroyed.onDestroy(() => clearInterval(minute));
    });
  }

  protected type(field: 'power' | 't4' | 't5', value: string): void {
    this.typed[field] = value;
    ({ power: this.text, t4: this.t4Text, t5: this.t5Text })[field].set(value);
  }

  protected number(n: number): string {
    return new Intl.NumberFormat(this.i18n.locale()).format(n);
  }

  protected kvkText(r: PassportResult): string {
    const { credits, saves, same } = this.t().kvk;
    const text = credits.replace('{n}', this.number(r.kvkPages * PAGE_PRICE));
    return `${text} – ${r.kvkPages < r.pages ? saves.replace('{pages}', this.pages(r.pages - r.kvkPages)) : same}`;
  }

  /** 40 → "40 mil." */
  protected millions(n: number): string {
    return this.t().millions.replace('{n}', this.number(n));
  }

  protected range(row: { from: number; to: number }): string {
    if (row.to === Infinity) return this.t().over.replace('{n}', this.number(row.from));
    return `${this.number(row.from)} – ${this.millions(row.to)}`;
  }

  protected pages(n: number): string {
    const [one, few, many] = this.t().pages;
    return (n === 1 ? one : n >= 2 && n <= 4 ? few : many).replace('{n}', String(n));
  }
}
