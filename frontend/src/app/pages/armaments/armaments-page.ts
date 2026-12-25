import { ChangeDetectionStrategy, Component, DOCUMENT, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { I18n } from '../../core/i18n/i18n';
import { MarchesApi } from '../../core/marches-api';
import { PageHeader } from '../../shared/page-header';
import { typedEarly } from '../../shared/typed-early';
import { toolAddress } from '../tools/tool-address';
import { ToolGate, toolsOpen } from '../tools/tool-gate';
import { ResultBar } from '../tools/result-bar';
import { toolPage } from '../tools/tool-page';
import { ToolShare } from '../tools/tool-share';
import { Bonuses, EQUIPMENT, Equipment, PAIRS, STATS, Stat, TROOPS, compare, commandersOf, pairOf, parseBonuses, readPercent, writeBonuses } from './model';
import { ARMAMENT_TEXTS } from './texts';

type Side = 'a' | 'b';
const SIDES: readonly Side[] = ['a', 'b'];

/**
 * /tools/armaments – which of two armaments has the better bonuses for a commander pair (autopilot, Gether
 * 23. 12. 2026: tools like Davor's). Address: ?p=achilles-gang-gamchan&a=2.5_0_1.8&b=…&s=budget (attack, defense,
 * health, all damage; the equipment).
 */
@Component({
  selector: 'app-armaments-page',
  imports: [PageHeader, ToolShare, ToolGate, ResultBar],
  templateUrl: './armaments-page.html',
  styleUrl: './armaments-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ArmamentsPage {
  /** the pair and the bonuses of both armaments */
  readonly p = input<string>();
  readonly a = input<string>();
  readonly b = input<string>();
  /** 'budget' = cheap equipment */
  readonly s = input<string>();

  protected readonly i18n = inject(I18n);

  protected readonly x = computed(() => ARMAMENT_TEXTS[this.i18n.lang()]);
  protected readonly crumbs = toolPage('armaments', this.x);
  protected readonly open = toolsOpen();
  protected readonly sides = SIDES;
  protected readonly stats = STATS;
  protected readonly sets = EQUIPMENT;
  /** the own marches – only of who sees the tool */
  private readonly marches = inject(MarchesApi).list(() => this.open());
  protected readonly ownPairs = computed(() => {
    const marches = this.marches.hasValue() ? this.marches.value().marches : [];
    return PAIRS.filter((pair) => {
      const names = commandersOf(pair);
      return marches.some((m) => names.includes(m.primary) && names.includes(m.secondary));
    });
  });
  protected readonly groups = computed(() =>
    TROOPS.map((troop) => ({ troop, pairs: PAIRS.filter((pair) => pair.troop === troop && !this.ownPairs().includes(pair)) })),
  );

  private readonly address = toolAddress(
    () => ({ p: this.p(), a: this.a(), b: this.b(), s: this.s() }),
    () => this.params(),
  );
  private readonly earlyPair = typedEarly('arm-pair');
  protected readonly pair = this.address.linked(() => {
    const shared = pairOf(this.p()); // read first: a later address has to change the select
    return pairOf(this.earlyPair()) ?? shared ?? null;
  });
  protected readonly equipment = this.address.linked<Equipment>(() => (this.s() === 'budget' ? 'budget' : 'top'));
  private readonly doc = inject(DOCUMENT);
  private readonly fieldIds = SIDES.flatMap((side) => STATS.map((stat) => this.fieldId(side, stat)));
  private readonly early = { a: this.earlyFields('a'), b: this.earlyFields('b') };
  protected readonly bonuses = {
    a: this.address.linked<Bonuses>(() => this.early.a(parseBonuses(this.a()))),
    b: this.address.linked<Bonuses>(() => this.early.b(parseBonuses(this.b()))),
  };

  private readonly weights = computed(() => this.pair()?.worth[this.equipment()] ?? null);

  /** the field being typed in keeps its text – "2," is on the way to 2,5 and must not turn into 2 */
  protected readonly typing = linkedSignal<{ id: string; text: string } | null>(() => {
    // read once, at the first render: typing may have started before Angular took the page over (typed-early.ts)
    const field = this.doc.activeElement as HTMLInputElement | null;
    return field?.id && this.fieldIds.includes(field.id) ? { id: field.id, text: field.value } : null;
  });

  /** what was left in a field and is no bonus: stays there, marked, and counts as 0 */
  private readonly unread = signal<Record<string, string>>({});
  protected readonly anyUnread = computed(() => SIDES.some((side) => STATS.some((stat) => this.isUnread(side, stat))));

  protected readonly filled = computed(() => SIDES.every((side) => STATS.some((stat) => this.bonuses[side]()[stat])));
  protected readonly result = computed(() => {
    const weights = this.weights();
    return weights && this.filled() ? compare(weights, this.bonuses.a(), this.bonuses.b()) : null;
  });
  /** what 1% of each bonus is worth for the pair, the best first */
  protected readonly worth = computed(() => {
    const weights = this.weights();
    return weights && [...STATS].sort((s, t) => weights[t] - weights[s]).map((stat) => ({ stat, value: weights[stat] }));
  });

  protected readonly params = computed(() => {
    const params = { p: this.pair()?.id, a: writeBonuses(this.bonuses.a()), b: writeBonuses(this.bonuses.b()), s: this.equipment() === 'budget' ? 'budget' : undefined };
    return Object.fromEntries(Object.entries(params).filter(([, value]) => value)) as Record<string, string>;
  });

  /** the result in one line for the bar on phones */
  protected readonly brief = computed(() => {
    const r = this.result();
    return r && (r.better ? this.x().sides[r.better] : this.x().result.even);
  });

  /** the difference of the two numbers on the screen – 8 and 7.2 are 0.8 apart, not 0.7 */
  protected ahead(r: { a: number; b: number }): number {
    return Math.abs(Math.round(r.a * 10) - Math.round(r.b * 10)) / 10;
  }

  protected setPair(id: string): void {
    this.pair.set(pairOf(id) ?? null);
    this.save();
  }

  protected setEquipment(equipment: Equipment): void {
    this.equipment.set(equipment);
    this.save();
  }

  protected setBonus(side: Side, stat: Stat, text: string): void {
    this.typing.set({ id: this.fieldId(side, stat), text });
    this.bonuses[side].update((bonuses) => ({ ...bonuses, [stat]: readPercent(text) ?? 0 }));
    this.address.typed();
  }

  protected leave(side: Side, stat: Stat): void {
    const typing = this.typing();
    this.typing.set(null);
    const id = this.fieldId(side, stat);
    if (typing?.id !== id) return;
    this.unread.update(({ [id]: _, ...rest }) => (readPercent(typing.text) === undefined ? { ...rest, [id]: typing.text } : rest));
  }

  /** not while it is being corrected; a value from another address replaces it */
  protected isUnread(side: Side, stat: Stat): boolean {
    const id = this.fieldId(side, stat);
    return id in this.unread() && this.typing()?.id !== id && !this.bonuses[side]()[stat];
  }

  protected save(): void {
    this.address.save();
  }

  protected fieldId(side: Side, stat: Stat): string {
    return `arm-${side}-${stat}`;
  }

  protected number(value: number, digits = 1): string {
    return new Intl.NumberFormat(this.i18n.locale(), { maximumFractionDigits: digits }).format(value);
  }

  /** what is counted; '' for an empty field */
  protected shown(side: Side, stat: Stat): string {
    const typing = this.typing();
    if (typing?.id === this.fieldId(side, stat)) return typing.text;
    if (this.isUnread(side, stat)) return this.unread()[this.fieldId(side, stat)];
    const value = this.bonuses[side]()[stat];
    return value ? this.number(value, 2) : '';
  }

  private earlyFields(side: Side): (shared: Bonuses) => Bonuses {
    const fields = STATS.map((stat) => ({ stat, read: typedEarly(this.fieldId(side, stat)) }));
    return (shared) => fields.reduce((all, { stat, read }) => ({ ...all, [stat]: readPercent(read()) || shared[stat] }), shared);
  }
}
