import { ChangeDetectionStrategy, Component, DOCUMENT, ElementRef, computed, inject, input, viewChild, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { I18n } from '../../core/i18n/i18n';
import { MarchesApi } from '../../core/marches-api';
import { Scroll } from '../../core/scroll';
import { Announce } from '../../shared/announce';
import { CountField, CountFields, CountNote, countText } from '../../shared/count-field';
import { Icon } from '../../shared/icon';
import { PageHeader } from '../../shared/page-header';
import { typedEarly } from '../../shared/typed-early';
import { toolAddress } from '../tools/tool-address';
import { ToolGate, toolsOpen } from '../tools/tool-gate';
import { remembered } from '../tools/remembered';
import { ResultBar } from '../tools/result-bar';
import { toolPage } from '../tools/tool-page';
import { ToolShare } from '../tools/tool-share';
import { ITEMS, Piece, ROMAN, SLOTS, Step, blueprints, parsePieces, pieceCost, stepsOf, tiersOf, writePieces } from './items';
import { Bag, Cost, Counts, MaterialType, TIERS, TYPES, add, craft, goal, parseCounts, total, writeCounts } from './model';
import { NextStep, nextSteps } from './my-gear';
import { MATERIAL_TEXTS } from './texts';

/** a row of the bag: a type, or the material choice chests */
type Row = MaterialType | 'chest';
const ROWS: readonly Row[] = [...TYPES, 'chest'];
const MAX_COUNT = 999_999;
/** pieces picked at once – a whole set with both accessories, twice */
const MAX_ITEMS = 16;

/**
 * /tools/materials – what the materials in the bag make in legendary ones and whether that is enough for the
 * equipment picked (autopilot, Gether 23. 12. 2026: new tools for players; the counting is the one of /mats-count).
 * Address: ?l=857.40.23.2.23&i=…&e=…&b=…&c=… (normal to legendary), ?g=hope-cloak.horn-of-fury~14 (~14 = Iconic I to IV),
 * ?x= own cost.
 */
@Component({
  selector: 'app-materials-page',
  imports: [Announce, RouterLink, Icon, PageHeader, ToolShare, ToolGate, ResultBar, CountField, CountNote],
  providers: [CountFields],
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
  protected readonly open = toolsOpen();
  protected readonly rows = ROWS;
  protected readonly tiers = TIERS;
  protected readonly types = TYPES;
  protected readonly stepsOf = stepsOf;
  protected readonly slots = SLOTS.map((slot) => ({ slot, items: ITEMS.filter((item) => item.slot === slot) }));

  protected readonly fields = inject(CountFields);
  private readonly doc = inject(DOCUMENT);
  private readonly scroll = inject(Scroll);
  private readonly firstCount = viewChild<ElementRef<HTMLInputElement>>('count');

  private readonly early = byRow((row) => TIERS.map((_, tier) => typedEarly(this.inputId(row, tier))));
  private readonly earlyOwn = TYPES.map((type) => typedEarly(this.ownId(type)));

  private readonly address = toolAddress(
    () => ({ l: this.l(), i: this.i(), e: this.e(), b: this.b(), c: this.c(), g: this.g(), x: this.x() }),
    () => this.params(),
  );
  private readonly memory = remembered('materials');
  /** without a bag in the address (also on a link to one piece) the bag of the last visit */
  private readonly bag = computed<Record<string, string | undefined>>(() =>
    this.l() || this.i() || this.e() || this.b() || this.c() ? { l: this.l(), i: this.i(), e: this.e(), b: this.b(), c: this.c() } : this.memory.read(),
  );
  protected readonly counts = this.address.linked<Record<Row, Counts>>(() => {
    const bag = this.bag();
    const params: Record<Row, string | undefined> = { leather: bag['l'], iron: bag['i'], ebony: bag['e'], bone: bag['b'], chest: bag['c'] };
    return byRow((row) => parseCounts(params[row]).map((n, tier) => digits(this.early[row][tier]()) || n));
  });
  protected readonly picked = this.address.linked<readonly Piece[]>(() =>
    // a repeated ?g= comes as an array
    parsePieces(String(this.g() ?? '')).slice(0, MAX_ITEMS),
  );
  protected readonly own = this.address.linked<Counts>(() =>
    parseCounts(this.x(), TYPES.length).map((n, i) => digits(this.earlyOwn[i]()) || n),
  );

  protected readonly full = computed(() => this.picked().length >= MAX_ITEMS);
  protected readonly maxItems = MAX_ITEMS;
  protected readonly max = MAX_COUNT;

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
    return add([...this.picked().map(pieceCost), own]);
  });
  protected readonly gold = computed(() => this.picked().reduce((sum, { item, step }) => sum + (step === 'craft' ? item.gold : 0), 0));
  /** "1 × Hope Cloak, 3 × Horn of Fury", the count stays on the line with the name */
  protected readonly blueprints = computed(() => {
    const counts = new Map<string, number>();
    for (const piece of this.picked()) counts.set(piece.item.name, (counts.get(piece.item.name) ?? 0) + blueprints(piece));
    return [...counts].map(([name, n]) => `${n}\u00a0×\u00a0${name}`).join(', ');
  });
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

  /** the own marches – only of who sees the tool; without them there is no section */
  private readonly marches = inject(MarchesApi).list(() => this.open());
  protected readonly gear = computed(() => {
    const { enough, closest } = nextSteps(this.marches.hasValue() ? this.marches.value().marches : [], this.counts() as Bag, this.counts().chest);
    return enough.length + closest.length ? { groups: [{ key: 'enough' as const, steps: enough }, { key: 'closest' as const, steps: closest }].filter((g) => g.steps.length) } : null;
  });

  /** also inside a longer range (I → III has I → II in it) */
  protected isPicked({ item, step }: Piece): boolean {
    const [from, to] = tiersOf(step);
    return this.picked().some((p) => {
      const [start, end] = tiersOf(p.step);
      return p.item === item && p.step !== 'craft' && start <= from && end >= to;
    });
  }

  /** once: the second tap of a double tap adds nothing */
  protected addStep(next: NextStep): void {
    if (this.full() || this.isPicked(next)) return;
    this.picked.update((picked) => [...picked, { item: next.item, step: next.step }]);
    this.save();
  }

  protected readonly params = computed(() => {
    const counts = this.counts();
    const params = {
      l: writeCounts(counts.leather),
      i: writeCounts(counts.iron),
      e: writeCounts(counts.ebony),
      b: writeCounts(counts.bone),
      c: writeCounts(counts.chest),
      g: writePieces(this.picked()),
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

  /** the result in one line for the bar on phones */
  protected readonly brief = computed(() => (this.total() ? `${this.number(this.total())} ${this.plural(this.texts().result.unit, this.total())}` : null));

  /** with a goal the bar says what is missing for it, that is what the player came for */
  protected readonly goalBrief = computed(() => {
    const goal = this.goal();
    if (!goal) return null;
    const t = this.texts();
    const [first, second] = this.picked();
    const value = goal.missing ? t.gear.lack.replace('{n}', this.number(goal.missing)) : goal.chests ? t.gear.chests : t.gear.ok;
    return { title: first && !second && this.own().every((n) => !n) ? first.item.name : t.goal.title, value };
  });

  /** the result for screen readers */
  protected readonly spoken = computed(() => {
    if (this.fields.anyUnread()) return '';
    const t = this.texts();
    const goal = this.goalBrief();
    return goal ? `${goal.title}: ${goal.value}` : `${t.result.title}: ${this.number(this.total())} ${this.plural(t.result.unit, this.total())}`;
  });

  /** opened with somebody else's bag in the address: the own one stays saved, playing with theirs must not replace it */
  private foreign: boolean | undefined;

  /** before the first change, while the address is still the one opened */
  private checkForeign(): void {
    if (this.foreign !== undefined) return;
    const saved = this.memory.read();
    const bag = this.bag();
    this.foreign = ['l', 'i', 'e', 'b', 'c'].some((row) => saved[row]) && ['l', 'i', 'e', 'b', 'c'].some((row) => (saved[row] || '') !== (bag[row] || ''));
  }

  private remember(): void {
    if (this.foreign) return;
    const { l, i, e, b, c } = this.params();
    this.memory.save(Object.fromEntries(Object.entries({ l, i, e, b, c }).filter(([, value]) => value)));
  }

  protected setCount(row: Row, tier: number, text: string): void {
    this.checkForeign();
    this.counts.update((counts) => ({ ...counts, [row]: counts[row].map((n, i) => (i === tier ? digits(text) : n)) }));
    this.remember();
    this.address.typed();
  }

  protected setOwn(index: number, text: string): void {
    this.own.update((own) => own.map((n, i) => (i === index ? digits(text) : n)));
    this.address.typed();
  }

  /** down to the whole of the calculation */
  protected toGoal(): void {
    const heading = this.doc.getElementById('mat-goal');
    heading?.focus({ preventScroll: true });
    heading?.closest('section')?.scrollIntoView({ block: 'start', behavior: this.scroll.reducedMotion ? 'auto' : 'smooth' });
  }

  /** a piece chosen by a finger or a mouse is added at once; arrows on a closed select fire `change` for every piece they
   * pass, so from the keyboard only the button adds */
  protected tapped = false;

  /** not an assignment in the template: a handler that gives back `false` prevents the key, not even Tab got out */
  protected byTap(tap: boolean): void {
    this.tapped = tap;
  }

  /** the piece added last, for screen readers */
  protected readonly added = signal('');

  protected pick(select: HTMLSelectElement): void {
    if (this.full()) return; // the piece stays chosen, the hint under it says why
    const [piece] = parsePieces(select.value);
    select.value = '';
    select.focus();
    if (!piece) return;
    this.picked.update((picked) => [...picked, piece]);
    this.added.set(piece.item.name);
    this.save();
  }

  protected setStep(index: number, step: string): void {
    this.picked.update((picked) => picked.map((piece, i) => (i === index ? { ...piece, step: step as Step } : piece)));
    this.save();
  }

  protected stepName(step: Step): string {
    const [from, to] = tiersOf(step);
    return step === 'craft' ? this.texts().goal.craft : `Iconic ${ROMAN[from]} → ${ROMAN[to]}`;
  }

  protected drop(index: number): void {
    this.picked.update((picked) => picked.filter((_, i) => i !== index));
    this.save();
  }

  protected clear(): void {
    this.checkForeign();
    this.counts.set(byRow<Counts>(() => parseCounts(undefined)));
    this.fields.clear();
    this.remember();
    // what is typed into the empty fields is the player's own
    this.foreign = false;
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
  return Number(countText(text, MAX_COUNT));
}

function byRow<T>(value: (row: Row) => T): Record<Row, T> {
  return Object.fromEntries(ROWS.map((row) => [row, value(row)])) as Record<Row, T>;
}
