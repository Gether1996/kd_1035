import { ChangeDetectionStrategy, Component, ElementRef, computed, inject, input, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { I18n } from '../../core/i18n/i18n';
import { Icon } from '../../shared/icon';
import { PageHeader } from '../../shared/page-header';
import { typedEarly } from '../../shared/typed-early';
import { toolAddress } from '../tools/tool-address';
import { toolPage } from '../tools/tool-page';
import { ToolShare } from '../tools/tool-share';
import { ITEMS, Item, SLOTS } from './items';
import { Bag, Cost, Counts, MaterialType, TIERS, TYPES, add, craft, goal, parseCounts, total, writeCounts } from './model';
import { MATERIAL_TEXTS } from './texts';

/** a row of the bag: a type, or the material choice chests */
type Row = MaterialType | 'chest';
const ROWS: readonly Row[] = [...TYPES, 'chest'];
const MAX_COUNT = 999_999;
/** pieces picked at once – a whole set with both accessories, twice */
const MAX_ITEMS = 16;

/**
 * /nastroje/materialy – what the materials in the bag make in legendary ones and whether that is enough for the
 * equipment picked (autopilot, Gether 23. 12. 2026: new tools for players; the counting is the one of /mats-count).
 * Address: ?l=857.40.23.2.23&i=…&e=…&b=…&c=… (normal to legendary), ?g=hope-cloak.horn-of-fury, ?x= own cost.
 */
@Component({
  selector: 'app-materials-page',
  imports: [RouterLink, Icon, PageHeader, ToolShare],
  templateUrl: './materials-page.html',
  styleUrl: './materials-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MaterialsPage {
  /** leather, iron ore, ebony, bone, chests; goal, own cost */
  readonly l = input<string>();
  readonly i = input<string>();
  readonly e = input<string>();
  readonly b = input<string>();
  readonly c = input<string>();
  readonly g = input<string>();
  readonly x = input<string>();

  protected readonly i18n = inject(I18n);

  protected readonly texts = computed(() => MATERIAL_TEXTS[this.i18n.lang()]);
  protected readonly crumbs = toolPage('materials', this.texts);
  protected readonly rows = ROWS;
  protected readonly tiers = TIERS;
  protected readonly types = TYPES;
  protected readonly slots = SLOTS.map((slot) => ({ slot, items: ITEMS.filter((item) => item.slot === slot) }));

  private readonly firstCount = viewChild<ElementRef<HTMLInputElement>>('count');

  private readonly early = byRow((row) => TIERS.map((_, tier) => typedEarly(this.inputId(row, tier))));
  private readonly earlyOwn = TYPES.map((type) => typedEarly(this.ownId(type)));

  private readonly address = toolAddress(
    () => ({ l: this.l(), i: this.i(), e: this.e(), b: this.b(), c: this.c(), g: this.g(), x: this.x() }),
    () => this.params(),
  );
  protected readonly counts = this.address.linked<Record<Row, Counts>>(() => {
    const params: Record<Row, string | undefined> = { leather: this.l(), iron: this.i(), ebony: this.e(), bone: this.b(), chest: this.c() };
    return byRow((row) => parseCounts(params[row]).map((n, tier) => digits(this.early[row][tier]()) || n));
  });
  protected readonly picked = this.address.linked<readonly Item[]>(() =>
    // a repeated ?g= comes as an array
    String(this.g() ?? '')
      .split(/[.,]/)
      .flatMap((id) => ITEMS.find((item) => item.id === id) ?? [])
      .slice(0, MAX_ITEMS),
  );
  protected readonly own = this.address.linked<Counts>(() =>
    parseCounts(this.x(), TYPES.length).map((n, i) => digits(this.earlyOwn[i]()) || n),
  );

  protected readonly empty = computed(() => ROWS.every((row) => this.counts()[row].every((n) => !n)));
  /** each type and the chests crafted on their own */
  protected readonly crafted = computed(() => {
    const counts = this.counts();
    return byRow((row) => craft(counts[row]));
  });
  protected readonly total = computed(() => total(this.counts() as Bag, this.counts().chest));
  /** how many more there are when chests fill up what is left over */
  protected readonly extra = computed(() => this.total() - ROWS.reduce((sum, row) => sum + this.crafted()[row].gold, 0));

  protected readonly hasChests = computed(() => this.counts().chest.some((n) => n));

  protected readonly cost = computed<Cost>(() => {
    const own = Object.fromEntries(TYPES.map((type, i) => [type, this.own()[i]])) as Cost;
    return add([...this.picked().map((item) => item.cost), own]);
  });
  protected readonly gold = computed(() => this.picked().reduce((sum, item) => sum + item.gold, 0));
  protected readonly goal = computed(() => {
    const cost = this.cost();
    const needed = TYPES.filter((type) => cost[type]);
    if (!needed.length) return null;
    const { lacks, missing } = goal(this.counts() as Bag, this.counts().chest, cost);
    const chests = needed.some((type) => lacks[type]);
    return {
      rows: needed.map((type) => ({ type, need: cost[type], have: this.crafted()[type].gold, lack: lacks[type] })),
      missing,
      /** chests have to fill something up */
      chests,
    };
  });

  protected readonly params = computed(() => {
    const counts = this.counts();
    const params = {
      l: writeCounts(counts.leather),
      i: writeCounts(counts.iron),
      e: writeCounts(counts.ebony),
      b: writeCounts(counts.bone),
      c: writeCounts(counts.chest),
      g: this.picked().map((item) => item.id).join('.') || undefined,
      x: writeCounts(this.own()),
    };
    return Object.fromEntries(Object.entries(params).filter(([, value]) => value)) as Record<string, string>;
  });

  protected inputId(row: Row, tier: number): string {
    return `mat-${row}-${tier}`;
  }

  protected ownId(type: MaterialType): string {
    return `cost-${type}`;
  }

  /** returns what the field should show – only what is counted (also setOwn) */
  protected setCount(row: Row, tier: number, text: string): string {
    this.counts.update((counts) => ({ ...counts, [row]: counts[row].map((n, i) => (i === tier ? digits(text) : n)) }));
    return String(this.counts()[row][tier] || '');
  }

  protected setOwn(index: number, text: string): string {
    this.own.update((own) => own.map((n, i) => (i === index ? digits(text) : n)));
    return String(this.own()[index] || '');
  }

  protected pick(id: string): void {
    const item = ITEMS.find((candidate) => candidate.id === id);
    if (!item || this.picked().length >= MAX_ITEMS) return;
    this.picked.update((picked) => [...picked, item]);
    this.save();
  }

  protected drop(index: number): void {
    this.picked.update((picked) => picked.filter((_, i) => i !== index));
    this.save();
  }

  protected clear(): void {
    this.counts.set(byRow<Counts>(() => parseCounts(undefined)));
    this.save();
    // the button goes away with the counts
    this.firstCount()?.nativeElement.focus();
  }

  protected save(): void {
    this.address.save();
  }

  protected number(value: number): string {
    return new Intl.NumberFormat(this.i18n.locale()).format(value);
  }

  protected plural(forms: Record<string, string>, value: number): string {
    const form = forms[new Intl.PluralRules(this.i18n.locale()).select(value)] ?? forms['other'];
    return form.replace('{n}', this.number(value));
  }

  /** "1 × modré, 2 × fialové" – what stays on the lower tiers */
  protected left(row: Row): string {
    const names = this.texts().tiers;
    return this.crafted()[row].left.flatMap((n, tier) => (n ? [`${n} × ${names[tier]}`] : [])).join(', ');
  }
}

function digits(text: string): number {
  return Math.min(Number(text.replace(/\D/g, '')), MAX_COUNT);
}

function byRow<T>(value: (row: Row) => T): Record<Row, T> {
  return Object.fromEntries(ROWS.map((row) => [row, value(row)])) as Record<Row, T>;
}
