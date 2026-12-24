import { ChangeDetectionStrategy, Component, DOCUMENT, Injectable, computed, inject, linkedSignal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { I18n } from '../../core/i18n/i18n';
import { parseGameNumber } from '../../shared/game-number';
import { Icon } from '../../shared/icon';
import { PageHeader } from '../../shared/page-header';
import { parsePower } from '../../shared/power';
import { typedEarly } from '../../shared/typed-early';
import { toolPage } from '../tools/tool-page';
import { PASSPORT_TEXTS } from './texts';

/**
 * Passport Pages needed to migrate, by account power: [upper limit in millions (inclusive), pages]. Same in
 * riseofkingdomsguides.com (2. 1. 2026), codexhelper.com and infocat-rok.com (both checked 11. 10. 2026). Exactly at a
 * limit (e.g. 40 000 000) the calculators disagree by one row; we follow codexhelper (the lower row).
 */
export const PASSPORTS: [number, number][] = [
  [10, 1],
  [15, 2],
  [20, 3],
  [25, 4],
  [30, 6],
  [35, 9],
  [40, 12],
  [45, 15],
  [50, 20],
  [55, 25],
  [60, 30],
  [65, 35],
  [70, 40],
  [75, 45],
  [80, 50],
  [85, 55],
  [90, 60],
  [95, 65],
  [100, 70],
  [Infinity, 75],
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
  /** index of the row in PASSPORTS */
  row: number;
}

export function passportsFor(power: number, hospital = { t4: 0, t5: 0 }): PassportResult {
  const counted = Math.max(0, power - hospital.t4 * HOSPITAL_POWER.t4 - hospital.t5 * HOSPITAL_POWER.t5);
  const row = PASSPORTS.findIndex(([limit]) => counted <= limit * 1_000_000);
  const pages = PASSPORTS[row][1];
  return { power: counted, pages, credits: pages * PAGE_PRICE, row };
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
  imports: [RouterLink, Icon, PageHeader],
  templateUrl: './passports-page.html',
  styleUrl: './passports-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PassportsPage {
  protected readonly i18n = inject(I18n);
  protected readonly t = computed(() => PASSPORT_TEXTS[this.i18n.lang()]);
  protected readonly crumbs = toolPage('passports', this.t, true);
  protected readonly rows = PASSPORTS.map(([limit, pages], i) => ({
    from: i ? PASSPORTS[i - 1][0] : 0,
    to: limit,
    pages,
  }));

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
    return power && t4 !== null && t5 !== null ? passportsFor(power, { t4, t5 }) : null;
  });
  /** the row below: how many pages a little less power would cost */
  protected readonly lower = computed(() => {
    const result = this.result();
    if (!result || !result.row) return null;
    const [limit, pages] = PASSPORTS[result.row - 1];
    return this.t().lower.replace('{power}', this.millions(limit)).replace('{pages}', this.pages(pages));
  });

  protected type(field: 'power' | 't4' | 't5', value: string): void {
    this.typed[field] = value;
    ({ power: this.text, t4: this.t4Text, t5: this.t5Text })[field].set(value);
  }

  protected number(n: number): string {
    return new Intl.NumberFormat(this.i18n.locale()).format(n);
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
