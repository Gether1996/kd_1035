import { parseGameNumber } from '../../shared/game-number';
import { doneColour, donePercent, overviewRows } from './overview';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  model,
  output,
  signal,
  untracked,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ArmoryIndex } from '../../core/armory';
import { I18n } from '../../core/i18n/i18n';
import { monthStyle } from '../../core/i18n/dates';
import { INSTANCE } from '../../core/instance';
import { KINGDOM_ZONE, otherYear, zoneName } from '../../core/kingdom-zone';
import { marchIcon } from '../../core/kvk-api';
import { Icon } from '../../shared/icon';
import { decimalText } from '../../shared/decimal';
import { powerMillions } from '../../shared/power';
import { fold } from '../../shared/search';
import { overCapText } from '../../shared/stat-label';
import { RecordChange } from './evaluation-api';
import {
  ACCLAIM_BONUS_MAX,
  Evaluation,
  MarchEval,
  POWER_FILTERS,
  PlayerEval,
  QUICK_FILTERS,
  QuickFilter,
  overLimit,
  parseAcclaimList,
  parsePowerList,
  quickMatch,
} from './scoring';
import { EvalSettings } from './settings';
import { EvalTexts } from './texts';
import { EvalHistory } from './history';
import { EvalTip } from './tip';

type Show = 'marches' | 'approved' | 'all';
type Sort = 'required' | 'name' | 'power' | 'done';

/** ?f= of the address: a quick filter, anything else = all */
const asQuick = (query: string | undefined): QuickFilter =>
  QUICK_FILTERS.includes(query as QuickFilter) ? (query as QuickFilter) : 'all';

/** the list pasted for everyone */
export class BulkDraft {
  readonly open = signal(false);
  readonly kind = signal<'power' | 'acclaim'>('power');
  readonly text = signal('');
  /** the lines not recognised in a list already saved – nothing to ask about when leaving */
  readonly rest = signal('');
  readonly saving = signal(false);
  readonly result = signal('');
}

/**
 * "Odhad acclaimu" of /evaluation: one row per player – the counted marches, the acclaim they should
 * reach, what the superadmin wrote down (power, T4); a row opens the computation march by march. CSV for a
 * spreadsheet or Discord; "Zverejniť" publishes the required acclaim for the players with the overview switch.
 * The acclaim reached is not a column any more, nor the progress and the fund counted from it (Gether 14. 10. 2026:
 * "aktuálny acclaim dajme preč").
 */
@Component({
  selector: 'app-eval-results',
  imports: [RouterLink, Icon, EvalTip, EvalHistory],
  templateUrl: './results-tab.html',
  styleUrl: './results-tab.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EvalResultsTab {
  readonly evaluation = input.required<Evaluation>();
  readonly settings = input.required<EvalSettings>();
  readonly texts = input.required<EvalTexts>();
  /** the formation names of the detail */
  readonly armory = input<ArmoryIndex | null>(null);
  /** the variables are not saved yet */
  readonly dirty = input(false);
  /** "Aj neschválení" – the server sends un-approved players to the superuser only */
  readonly superuser = input(false);
  /** the players whose last note was not saved, '' = the pasted list */
  readonly failed = input<readonly string[]>([]);
  /** the required acclaim as published, by player: what they read and are measured by */
  readonly agreed = input<ReadonlyMap<number, number>>(new Map());
  /** the pasted list – the page's own: it stays while another tab is looked at */
  readonly bulk = input.required<BulkDraft>();
  /** "Rátať s power" – off: the estimate from the marches only */
  readonly usePower = model(true);
  readonly record = output<{ id: number; change: RecordChange }>();
  /** the power of many players pasted at once; the page answers whether it was saved */
  readonly records = output<{ list: (RecordChange & { id: number })[]; done: (saved: boolean) => void }>();
  /** when the required acclaim was published (null = never), how many players would see another value now */
  readonly publishedAt = input<string | null>(null);
  readonly changes = input(0);
  readonly publishing = input(false);
  readonly publishFailed = input(false);
  /** the table was not up to date when "Zverejniť" was clicked: nothing published, now it is */
  readonly publishOutdated = input(false);
  readonly publish = output<void>();
  /** ?f=fix|nopower|over of the page – a link from Discord opens the same view */
  readonly filter = input<string>();
  /** ?player= of the page – this player's row opens once (and shows even when the filters would hide it) */
  readonly focus = input<number | null>(null);

  protected readonly i18n = inject(I18n);
  private readonly router = inject(Router);
  protected readonly icon = marchIcon;
  protected readonly search = signal('');
  protected readonly show = signal<Show>('marches');
  protected readonly sort = signal<Sort>('required');
  protected readonly opened = signal<ReadonlySet<number>>(new Set());
  protected readonly shows = computed<Show[]>(() =>
    this.superuser() ? ['marches', 'approved', 'all'] : ['marches', 'approved'],
  );
  protected readonly sorts: Sort[] = ['required', 'done', 'name', 'power'];

  /**
   * The quick filters (to-do lists before KvK): "Na opravu", "Bez power", "Nad odp. power"; the power ones only while
   * the table counts with power
   */
  protected readonly quicks = computed(() => QUICK_FILTERS.filter((f) => this.usePower() || !POWER_FILTERS.has(f)));
  /** from ?f=; a click keeps its pick until the address changes, "Rátať s power" off drops a power one */
  protected readonly quick = linkedSignal<{ query: string | undefined; power: boolean }, QuickFilter>({
    source: () => ({ query: this.filter(), power: this.usePower() }),
    computation: ({ query, power }, previous) => {
      const picked = previous && previous.source.query === query ? previous.value : asQuick(query);
      return !power && POWER_FILTERS.has(picked) ? 'all' : picked;
    },
  });

  /** the players the search and "Hráči" leave – the counts on the quick filters are from them */
  private readonly listed = computed(() => {
    const query = fold(this.search());
    const show = this.show();
    return this.evaluation().rows.filter((r) => {
      if (show !== 'all' && !r.player.approved) return false;
      if (show === 'marches' && !r.counted) return false;
      return !query || fold(`${r.player.ingame_name} ${r.player.name}`).includes(query);
    });
  });

  protected readonly counts = computed(() => {
    const rows = this.listed();
    return Object.fromEntries(QUICK_FILTERS.map((f) => [f, rows.filter((r) => quickMatch(f, r)).length])) as Record<
      QuickFilter,
      number
    >;
  });

  /**
   * The order holds while a row is being filled in: a power written down neither moves it nor hides it under "Bez power".
   * Another sort, filter, search or a pasted list puts the rows in order again.
   */
  private readonly order = linkedSignal<unknown[], readonly number[]>({
    source: () => [this.quick(), this.sort(), this.search(), this.show(), this.usePower(), this.variables(), this.armory(), this.ids(), this.publishedAt(), this.sorted()],
    computation: () => untracked(() => this.inOrder().map((r) => r.player.id)),
  });
  /** what is in them: coming back to the page loads the same ones again as another object */
  private readonly variables = computed(() => JSON.stringify(this.settings()));
  /** who can be in the table: new players, approval, the first march */
  private readonly ids = computed(() => this.evaluation().rows.map((r) => `${r.player.id}${r.player.approved}${r.counted > 0}`).join());
  /** a pasted list was saved */
  private readonly sorted = signal(0);

  protected readonly rows = computed(() => {
    const rows = new Map(this.evaluation().rows.map((r) => [r.player.id, r]));
    return this.order().flatMap((id) => rows.get(id) ?? []);
  });

  private inOrder(): PlayerEval[] {
    const quick = this.quick();
    const rows = this.listed().filter((r) => quickMatch(quick, r));
    const name = (r: PlayerEval) => r.player.ingame_name || r.player.name;
    const sort = this.sort();
    return rows.sort((a, b) => {
      if (sort === 'name') return name(a).localeCompare(name(b));
      // the most power first, the players without it last
      if (sort === 'power') return (b.player.power ?? -1) - (a.player.power ?? -1) || name(a).localeCompare(name(b));
      // the least done first – who to chase; the players without a current acclaim last
      if (sort === 'done') return (this.done(a) ?? Infinity) - (this.done(b) ?? Infinity) || name(a).localeCompare(name(b));
      return b.acclaim.required - a.acclaim.required;
    });
  }

  constructor() {
    // ?f=nopower|over while the table does not count with power (a link, or the switch turned off): out of the address
    effect(() => {
      if (!this.usePower() && POWER_FILTERS.has(this.filter() ?? '')) untracked(() => this.setFilterQuery(null));
    });
    // the player of ?player=: shown and opened once – a row closed by hand afterwards stays closed
    let openedFor: number | null = null;
    effect(() => {
      const id = this.focus();
      const row = this.evaluation().rows.find((r) => r.player.id === id);
      if (!row || id === openedFor) return;
      openedFor = id;
      untracked(() => {
        if (!row.player.approved) this.show.set('all');
        else if (!row.counted && this.show() === 'marches') this.show.set('approved');
        if (!quickMatch(this.quick(), row)) this.setQuick('all');
        this.opened.update((opened) => new Set(opened).add(row.player.id));
      });
    });
  }

  /** a quick filter, kept in ?f= next to ?tab= (no new history entry, like ?cmd= on /marches) */
  protected setQuick(filter: QuickFilter): void {
    this.quick.set(filter);
    this.setFilterQuery(filter === 'all' ? null : filter);
  }

  private setFilterQuery(f: string | null): void {
    void this.router.navigate([], { queryParams: { f }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  protected readonly failedText = computed(() => {
    const names = this.failed();
    const who = names.map((name) => name || this.texts().bulk.open).join(', ');
    return names.length ? `${who}: ${this.texts().saveFailed}` : '';
  });

  // ---------------------------------------------------------------- the power or the acclaim of everyone at once

  protected readonly bulkKinds = ['power', 'acclaim'] as const;

  /** the text stays: pasted before the right kind was picked */
  protected setBulkKind(kind: 'power' | 'acclaim'): void {
    const { kind: now, saving, result } = this.bulk();
    if (saving() || kind === now()) return;
    now.set(kind);
    result.set('');
  }

  protected saveBulk(): void {
    const draft = this.bulk();
    if (draft.saving()) return;
    const b = this.texts().bulk;
    const text = draft.text();
    const parse = draft.kind() === 'power' ? parsePowerList : parseAcclaimList;
    const { found, unknown } = parse(text, this.evaluation().rows.map((r) => r.player));
    const report = (result: string) =>
      draft.result.set([result, ...(unknown.length ? [b.unknown.replace('{names}', unknown.join(', '))] : [])].join(' '));
    if (!found.length) {
      report(b.none);
      return;
    }
    draft.result.set('');
    draft.saving.set(true);
    this.records.emit({
      list: found,
      // all or nothing: a refused list stays in the box, the page shows the error
      done: (saved) => {
        draft.saving.set(false);
        if (!saved) return;
        this.sorted.update((n) => n + 1);
        report(b.done.replace('{n}', String(found.length)));
        // the lines not understood stay for a second try (what was typed meanwhile stays too)
        if (draft.text() !== text) return;
        draft.rest.set(unknown.join('\n'));
        draft.text.set(draft.rest());
      },
    });
  }

  /** nothing to count: no approved player with a march the evaluation counts (overviewRows) */
  protected readonly nobody = computed(() => !overviewRows(this.evaluation()).length);
  /** nobody has power written down: the estimate is from the marches only */
  protected readonly noPower = computed(() => this.evaluation().rows.every((r) => r.player.power === null));

  // ---------------------------------------------------------------- formatting

  protected int(n: number): string {
    return new Intl.NumberFormat(this.i18n.locale(), { maximumFractionDigits: 0 }).format(n);
  }

  protected dec(n: number, digits = 1): string {
    return new Intl.NumberFormat(this.i18n.locale(), { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n);
  }

  protected name(r: PlayerEval): string {
    return r.player.ingame_name || r.player.name;
  }

  /** the state next to "Zverejniť": when, and whether the players see what the table counts now */
  protected readonly publishState = computed(() => {
    const p = this.texts().publish;
    const at = this.publishedAt();
    if (!at) return p.never;
    const date = new Intl.DateTimeFormat(this.i18n.locale(), {
      day: 'numeric',
      month: monthStyle(this.i18n.locale()),
      hour: 'numeric',
      minute: '2-digit',
      timeZone: KINGDOM_ZONE,
      ...zoneName(this.i18n.locale()),
      ...otherYear(new Date(at)),
    }).format(new Date(at));
    const n = this.changes();
    return `${p.at.replace('{date}', date)} ${n ? p.changed.replace('{n}', String(n)) : p.same}`;
  });

  protected missingText(r: PlayerEval): string {
    return this.texts()
      .detail.missing.replace('{n}', String(r.missing))
      .replace('{power}', this.dec(r.player.power ?? 0))
      .replace('{expected}', String(r.expected ?? 0));
  }

  /**
   * "Odp. power" is the power the player's own counted marches carry (Gether 14. 10. 2026: 3 marches cannot recommend
   * 104 M) – the recommended power of the marches counted with the missing ones is in the computation of the detail
   */
  protected over(r: PlayerEval): boolean {
    return this.usePower() && overLimit(r);
  }

  protected limitText(r: PlayerEval): string | null {
    const d = this.texts().detail;
    if (r.ownLimit === null) return null;
    const power = r.player.power;
    if (power !== null && this.usePower() && power > r.ownLimit) return d.powerOver.replace('{m}', this.dec(power - r.ownLimit));
    return d.powerLimit.replace('{m}', String(r.ownLimit));
  }

  protected t4Text(): string {
    return this.texts().detail.t4.replace('{p}', String(this.settings().acclaim.t4));
  }

  protected gearText(m: MarchEval): string {
    const d = this.texts().detail;
    const e = m.equipment;
    if (!e.pieces) return d.noGear;
    return [
      d.legendary.replace('{n}', String(e.legendary)),
      d.crit.replace('{n}', String(e.crit)),
      d.iconic.replace('{n}', this.dec(e.iconic)),
    ].join(' · ');
  }

  protected armamentText(m: MarchEval): string {
    const d = this.texts().detail;
    if (!m.armaments.filled) return d.noArmaments;
    const text = d.stats.replace('{a}', this.dec(m.armaments.stats)).replace('{b}', this.dec(m.armaments.inscriptions));
    const parts = [m.armaments.tiered ? `${text} (${d.tiered})` : text];
    // a formation the primary commander should not lead with (Gether 14. 10. 2026); a pair that is not scored may only
    // be in the wrong order – /marches then names the formation of the one who should lead
    if (m.formation.ok === false && m.skipped !== 'pair') {
      const name = (id: string | undefined) => (id && this.armory()?.formations.get(id)?.name) || id || '';
      parts.push(
        d.wrongFormation
          .replace('{have}', name(m.march.formation))
          .replace('{want}', m.formation.preferred.map(name).join(' / '))
          .replace('{f}', this.dec(this.settings().formations.wrong, 2)),
      );
    }
    return parts.join(' · ');
  }

  /** an armament bonus over its cap – a typo, counted as the cap (Gether 19. 10. 2026); '' = none */
  protected overCap(m: MarchEval): string {
    const text = overCapText(this.i18n.t().marches, m.march);
    return text ? this.texts().detail.overCap.replace('{stats}', text) : '';
  }

  /** a factor of the acclaim against the benchmark: "power 91 / 102 M (0,86)" (Gether 24. 10. 2026) */
  protected partText(r: PlayerEval, part: 'power' | 'marches' | 'quality'): string {
    const d = this.texts().detail;
    const b = this.evaluation().benchmark;
    const f = (n: number) => new Intl.NumberFormat(this.i18n.locale(), { maximumFractionDigits: 2, minimumFractionDigits: 2 }).format(n);
    if (part === 'power') {
      return d.partPower.replace('{p}', this.dec(r.power ?? 0)).replace('{b}', this.dec(b.power)).replace('{f}', f(r.acclaim.power));
    }
    if (part === 'marches') {
      return d.partMarches.replace('{n}', String(r.marchCount)).replace('{b}', String(b.marches)).replace('{f}', f(r.acclaim.marches));
    }
    return d.partQuality.replace('{q}', this.dec(r.quality)).replace('{b}', this.dec(b.quality)).replace('{f}', f(r.acclaim.quality));
  }

  /** "power nad odporúčanú 3 M × 100 000 (300 000)" – above "Odp. power" (Methiu 4. 11. 2026) */
  protected penaltyText(r: PlayerEval): string {
    return this.texts()
      .detail.penalty.replace('{m}', this.dec(r.excess))
      .replace('{a}', this.int(this.settings().power.excess))
      .replace('{s}', this.int(r.acclaim.penalty)) + this.missedText(r);
  }

  /** " × 2 – minulé KvK nesplnil" after the penalty of a player short of the acclaim last KvK */
  private missedText(r: PlayerEval): string {
    if (r.acclaim.missed === 1) return '';
    const f = new Intl.NumberFormat(this.i18n.locale(), { maximumFractionDigits: 2 }).format(r.acclaim.missed);
    return ' ' + this.texts().detail.missed.replace('{f}', f);
  }

  // ---------------------------------------------------------------- explanations

  protected tip(key: string): string {
    return this.texts().tips[key] ?? '';
  }

  protected tipLabel(label: string): string {
    return this.texts().tipLabel.replace('{label}', label);
  }

  // ---------------------------------------------------------------- the notes

  protected toggle(id: number): void {
    const next = new Set(this.opened());
    if (next.has(id)) next.delete(id);
    else next.add(id);
    this.opened.set(next);
  }

  protected powerText(r: PlayerEval): string {
    return r.player.power === null ? '' : decimalText(r.player.power, this.i18n.lang());
  }

  protected setPower(r: PlayerEval, event: Event): void {
    const box = event.target as HTMLInputElement;
    // like the profile: "101,5", "101,5 M" or the whole number
    const value = powerMillions(box.value);
    if (value === undefined || value === r.player.power) box.value = this.powerText(r);
    else this.record.emit({ id: r.player.id, change: { power: value } });
  }

  /** the current acclaim in its field: millions with a decimal comma (5 600 000 → "5,6"); '' = not written down */
  protected currentText(n: number | null | undefined): string {
    return n == null ? '' : decimalText(Math.round(n / 1000) / 1000, this.i18n.lang());
  }

  /**
   * The acclaim the player has now (Gether 30. 11. 2026): millions ("5,6"), as the game shows it ("5.6M") or the whole
   * number; empty = not written down.
   */
  protected setCurrent(r: PlayerEval, event: Event): void {
    const box = event.target as HTMLInputElement;
    const value = parseGameNumber(box.value, 1e6);
    const current = r.player.current_acclaim ?? null;
    if (value === undefined) box.value = this.currentText(current);
    else if (value !== current) this.record.emit({ id: r.player.id, change: { current_acclaim: value } });
  }

  /** how much of the required acclaim the player has, % (Slim: "koľko má kto splnené percentuálne"); null = unknown. Of the
   * published one, as the players see it – the estimate goes on changing with their power during the KvK */
  protected done(r: PlayerEval): number | null {
    return donePercent(r.player.current_acclaim, this.agreed().get(r.player.id) ?? r.acclaim.required);
  }

  /** the published number the percentage is of, when the estimate of the row says another one */
  protected agreedText(r: PlayerEval): string | null {
    const agreed = this.agreed().get(r.player.id);
    return agreed === undefined || agreed === r.acclaim.required ? null : this.texts().detail.agreed.replace('{n}', this.int(agreed));
  }

  protected percent(pct: number): string {
    return `${new Intl.NumberFormat(this.i18n.locale(), { maximumFractionDigits: 0 }).format(Math.floor(pct))}${this.i18n.lang() === 'en' ? '%' : ' %'}`;
  }

  protected readonly doneColour = doneColour;

  /**
   * The leadership's flat correction of the required acclaim in millions (Gether 1. 11. 2026: "pridať flat 2 M acclaim
   * navyše alebo menej"): "2", "-1,5", "−0,5 M"; empty = none. Saved as acclaim, rounded to thousands.
   */
  protected setAcclaimBonus(r: PlayerEval, event: Event): void {
    const box = event.target as HTMLInputElement;
    const text = box.value.replace(/\s/g, '').replace('−', '-').replace(',', '.').replace(/m$/i, '');
    const value = text ? Math.round(Number(text) * 1000) * 1000 : 0;
    const current = r.player.acclaim_bonus ?? 0;
    if (!Number.isFinite(value) || Math.abs(value) > ACCLAIM_BONUS_MAX) box.value = this.millions(current);
    else if (value !== current) this.record.emit({ id: r.player.id, change: { acclaim_bonus: value } });
  }

  /** 2 000 000 → "2", −1 500 000 → "-1,5" (the field of the correction) */
  protected millions(n: number): string {
    return decimalText(n / 1_000_000, this.i18n.lang());
  }

  protected abs(n: number): number {
    return Math.abs(n);
  }

  /** the correction next to the required acclaim in the row: 2 000 000 → "+2 M", −1 500 000 → "−1,5 M" */
  protected bonusMillions(bonus: number): string {
    const m = new Intl.NumberFormat(this.i18n.locale(), { maximumFractionDigits: 3 }).format(Math.abs(bonus) / 1_000_000);
    return `${bonus > 0 ? '+' : '−'}${m}${this.i18n.lang() === 'en' ? 'M' : ' M'}`;
  }

  /** "Ručná úprava: +2 000 000" over the required acclaim; '' = none */
  protected bonusText(r: PlayerEval): string {
    const bonus = r.acclaim.bonus;
    return bonus ? `${this.texts().detail.acclaimBonusShort}: ${bonus > 0 ? '+' : '−'}${this.int(Math.abs(bonus))}` : '';
  }

  protected setT4(r: PlayerEval, event: Event): void {
    this.record.emit({ id: r.player.id, change: { t4: (event.target as HTMLInputElement).checked } });
  }

  /** fell short of the acclaim last KvK (Gether 4. 11. 2026: "checkbox ku hráčom, to si potom nastavím") */
  protected setMissed(r: PlayerEval, event: Event): void {
    this.record.emit({ id: r.player.id, change: { missed_last: (event.target as HTMLInputElement).checked } });
  }

  // ---------------------------------------------------------------- CSV

  /** the rows shown as CSV (semicolons and a BOM: a Slovak or Czech Excel opens it right away; commas for an
   * English one) */
  protected download(): void {
    const c = this.texts().columns;
    // the columns of the table: no score (Slim 13. 10. 2026: "skóre by som dal z tabuľky preč")
    // (the acclaim here is the whole number, not millions as in the fields)
    const whole = (label: string) => label.replace(/\s*\(M.*$/, '');
    const head = [c.player, 'Discord', c.marches, c.required, this.texts().detail.agreedShort, whole(c.current), c.done, c.power, c.recommended, c.t4, c.missed, whole(this.texts().detail.acclaimBonus)];
    const separator = this.i18n.lang() === 'en' ? ',' : ';';
    const cell = (v: string | number | null) => {
      const text = v === null ? '' : typeof v === 'number' ? decimalText(Math.round(v * 100) / 100, this.i18n.lang()) : v;
      // a player's name that starts like a formula is a text for Excel, not one
      if (typeof v === 'string' && /^[=+\-@\t]/.test(v)) return `"'${v.replace(/"/g, '""')}"`;
      return /[;,"\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
    };
    const lines = this.rows().map((r) =>
      [
        this.name(r),
        r.player.name,
        r.counted + (r.missing ? ` + ${r.missing}` : ''),
        r.acclaim.required,
        this.agreed().get(r.player.id) ?? null,
        r.player.current_acclaim ?? null,
        this.done(r) === null ? null : Math.floor(this.done(r)!),
        r.player.power,
        r.ownLimit,
        r.player.t4 ? 'T4' : '',
        r.player.missed_last ? '✓' : '',
        r.acclaim.bonus || null,
      ]
        .map(cell)
        .join(separator),
    );
    const blob = new Blob(['﻿' + [head.map(cell).join(separator), ...lines].join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `${INSTANCE.id}-acclaim-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
}
