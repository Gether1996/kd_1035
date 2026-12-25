import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { RouterLink } from '@angular/router';
import { I18n } from '../../core/i18n/i18n';
import { CountField, CountFields, CountNote, countText } from '../../shared/count-field';
import { Icon } from '../../shared/icon';
import { PageHeader } from '../../shared/page-header';
import { typedEarly } from '../../shared/typed-early';
import { toolAddress } from '../tools/tool-address';
import { ToolGate, toolsOpen } from '../tools/tool-gate';
import { ResultBar } from '../tools/result-bar';
import { toolPage } from '../tools/tool-page';
import { ToolShare } from '../tools/tool-share';
import { MAX_FIELD, FORTS, POTIONS, clean, forts, number } from './model';
import { AP_TEXTS } from './texts';

const PLACES = ['home', 'kvk'] as const;
const FIELDS = ['now', 'p0', 'p1', 'p2', 'p3', 'days', 'bonus', 'fort', 'target'] as const;
type Field = (typeof FIELDS)[number];
/** every field as the text in it: "2," is on the way to 2,5 */
type Fields = Record<Field, string>;
/** days and the bonus may have decimals */
const DECIMAL: readonly Field[] = ['days', 'bonus'];
const DEFAULT_FORT = String(FORTS.home);

/**
 * /tools/action-points – how many barbarian forts the action points cover (autopilot, Gether 23. 12. 2026: tools for
 * players). Address: ?n=1000 (on the bar) &p=2.3.1.1 (potions, the smallest first) &d=5 (days) &b=10 (refill bonus)
 * &f=300 (AP per fort, 150 when missing) &t=40 (target).
 */
@Component({
  selector: 'app-ap-page',
  imports: [NgTemplateOutlet, RouterLink, Icon, PageHeader, ToolShare, ToolGate, ResultBar, CountField, CountNote],
  providers: [CountFields],
  templateUrl: './ap-page.html',
  styleUrl: './ap-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ApPage {
  readonly n = input<string>();
  readonly p = input<string>();
  readonly d = input<string>();
  readonly b = input<string>();
  readonly f = input<string>();
  readonly t = input<string>();

  protected readonly i18n = inject(I18n);
  protected readonly marked = inject(CountFields);
  protected readonly x = computed(() => AP_TEXTS[this.i18n.lang()]);
  protected readonly crumbs = toolPage('ap', this.x);
  protected readonly open = toolsOpen();
  protected readonly places = PLACES;
  protected readonly prices = FORTS;
  protected readonly max = MAX_FIELD;
  protected readonly ceil = Math.ceil;
  protected readonly potions = POTIONS.map((size, i) => ({ size, field: `p${i}` as Field }));

  private readonly address = toolAddress(
    () => ({ n: this.n(), p: this.p(), d: this.d(), b: this.b(), f: this.f(), t: this.t() }),
    () => this.params(),
  );
  private readonly early = Object.fromEntries(FIELDS.map((field) => [field, typedEarly(this.fieldId(field), field === 'fort' ? DEFAULT_FORT : '')])) as Record<Field, () => string>;
  protected readonly fields = this.address.linked<Fields>(() => {
    // a repeated parameter comes as an array
    const [p0, p1, p2, p3] = String(this.p() ?? '').split('.');
    // the address has a dot, the field what the player writes: 2,5
    const comma = (value: string | undefined) => String(value ?? '').replace('.', this.format(1.5)[1]);
    const shared: Partial<Fields> = { now: this.n(), p0, p1, p2, p3, days: comma(this.d()), bonus: comma(this.b()), fort: this.f() || DEFAULT_FORT, target: this.t() };
    return Object.fromEntries(
      FIELDS.map((field) => [field, this.cleaned(field, this.early[field]() || String(shared[field] ?? ''))]),
    ) as Fields;
  });

  protected readonly noFort = computed(() => !number(this.fields().fort));
  protected readonly days = computed(() => number(this.fields().days));
  protected readonly result = computed(() => {
    if (this.marked.anyUnread()) return null;
    const { now, p0, p1, p2, p3, bonus, fort, target } = this.fields();
    const potions = [p0, p1, p2, p3].map(number);
    const plan = { now: number(now), potions, days: this.days(), bonus: number(bonus), fort: number(fort), target: number(target) };
    const result = forts(plan);
    if ((!result.total && !plan.target) || !plan.fort) return null;
    const days = plan.days;
    return { ...result, now: plan.now, target: plan.target, aDay: days > 1 ? Math.floor(result.forts / days) : 0 };
  });

  protected readonly params = computed(() => {
    const { now, p0, p1, p2, p3, days, bonus, fort, target } = this.fields();
    const potions = [p0, p1, p2, p3].map((text) => (number(text) ? text : '')).join('.').replace(/\.+$/, '');
    const decimal = (text: string) => (number(text) ? String(number(text)) : '');
    const params = { n: now, p: potions, d: decimal(days), b: decimal(bonus), f: fort === DEFAULT_FORT ? '' : fort, t: target };
    return Object.fromEntries(Object.entries(params).filter(([, value]) => value)) as Record<string, string>;
  });

  protected fieldId(field: Field): string {
    return `ap-${field}`;
  }

  protected shown(field: Field): string {
    return this.fields()[field];
  }

  /** returns what the field should show */
  protected set(field: Field, text: string): string {
    const value = this.cleaned(field, text);
    this.fields.update((fields) => ({ ...fields, [field]: value }));
    this.address.typed();
    return value;
  }

  /** with a goal that is out of reach the bar says what is missing */
  protected readonly briefTitle = computed(() => {
    const missing = this.result()?.missing;
    const t = this.x().result;
    return missing ? t.missing.replace('{n}', this.format(missing)) : t.title;
  });
  /** the result in one line for the bar on phones */
  protected readonly brief = computed(() => {
    const r = this.result();
    return r && `${this.format(r.forts)} ${this.plural(r.forts, this.x().result.unit)} ${this.x().result.each.replace('{n}', this.fields().fort)}`;
  });

  protected setFort(price: number): void {
    this.set('fort', String(price));
    this.save();
  }

  protected save(): void {
    this.address.save();
  }

  protected format(value: number): string {
    return new Intl.NumberFormat(this.i18n.locale()).format(value);
  }

  /** "To sú 3 flašky po 100 AP." */
  protected plural(count: number, forms: Record<'one' | 'few' | 'many' | 'other', string>): string {
    const form = new Intl.PluralRules(this.i18n.locale()).select(count) as keyof typeof forms;
    return (forms[form] ?? forms.other).replace('{n}', this.format(count));
  }

  private cleaned(field: Field, text: string): string {
    return DECIMAL.includes(field) ? clean(text) : countText(text, MAX_FIELD);
  }
}
