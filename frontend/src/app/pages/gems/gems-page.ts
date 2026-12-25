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
import { EVENTS, GAINS, Gain, Gains, GemEvent, MORE_THAN_GEMS, PER_DAY, REVEAL, Stop, Tier, WEEKS, WORTH } from './data';
import { MAX_FIELD, gainsOf, plan, rate } from './model';
import { GEMS_TEXTS } from './texts';

const FIELDS = ['now', 'day', ...GAINS] as const;
type Field = (typeof FIELDS)[number];
const DEFAULTS: Record<Field, string> = { now: '', day: '', ...(Object.fromEntries(GAINS.map((gain) => [gain, String(WORTH[gain])])) as Record<Gain, string>) };
const TIERS: readonly Tier[] = [7, 25];
const WHEELS = [0, 1, 2, 3, 4] as const;
const DEFAULT_WHEELS = 1;

/**
 * /tools/gems – which gem events to spend on and where to stop (Gether 24. 12. 2026: "pozri Sttuuove najnovšie videá,
 * určite niečo nájdeš, čo by hráči ocenili"). Address: ?g=20000 (gems now) &d=300 (a day) &w=2 (wheels wanted, 1 when
 * missing) &t=7 (More Than Gems, thousands a day) &r=1 (Reveal Thyself) &h, m, f, s = the worth of a head, a material,
 * a blueprint fragment and an hour of speedups when it is not the usual one.
 */
@Component({
  selector: 'app-gems-page',
  imports: [NgTemplateOutlet, RouterLink, Icon, PageHeader, ToolShare, ToolGate, ResultBar, CountField, CountNote],
  providers: [CountFields],
  templateUrl: './gems-page.html',
  styleUrl: './gems-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GemsPage {
  readonly g = input<string>();
  readonly d = input<string>();
  readonly w = input<string>();
  readonly t = input<string>();
  readonly r = input<string>();
  readonly h = input<string>();
  readonly m = input<string>();
  readonly f = input<string>();
  readonly s = input<string>();

  protected readonly i18n = inject(I18n);
  protected readonly x = computed(() => GEMS_TEXTS[this.i18n.lang()]);
  protected readonly crumbs = toolPage('gems', this.x);
  protected readonly open = toolsOpen();
  protected readonly gains = GAINS;
  protected readonly perDay = PER_DAY;
  protected readonly max = MAX_FIELD;
  protected readonly wheelCounts = WHEELS;
  protected readonly tiers = TIERS;

  private readonly address = toolAddress(
    () => ({ g: this.g(), d: this.d(), w: this.w(), t: this.t(), r: this.r(), h: this.h(), m: this.m(), f: this.f(), s: this.s() }),
    () => this.params(),
  );
  private readonly early = Object.fromEntries(FIELDS.map((field) => [field, typedEarly(this.fieldId(field), DEFAULTS[field])])) as Record<Field, () => string>;
  protected readonly fields = this.address.linked<Record<Field, string>>(() => {
    const shared: Record<Field, string | undefined> = { now: this.g(), day: this.d(), heads: this.h(), materials: this.m(), fragments: this.f(), hours: this.s() };
    return Object.fromEntries(FIELDS.map((field) => [field, countText(this.early[field]() || (shared[field] ?? DEFAULTS[field]), MAX_FIELD)])) as Record<Field, string>;
  });
  /** the worth of the things starts folded, unless the address the player opened brings its own */
  protected readonly ownWorth = this.address.linked<boolean>(() => !!(this.h() || this.m() || this.f() || this.s()));
  protected readonly worthChanged = computed(() => GAINS.some((gain) => this.fields()[gain] !== DEFAULTS[gain]));
  protected readonly wheels = this.address.linked<number>(() => WHEELS.find((n) => String(n) === this.w()) ?? DEFAULT_WHEELS);
  protected readonly tier = this.address.linked<Tier | null>(() => TIERS.find((n) => String(n) === this.t()) ?? null);
  protected readonly reveal = this.address.linked<boolean>(() => this.r() === '1');

  private readonly each = computed(() => Object.fromEntries(GAINS.map((gain) => [gain, Number(this.fields()[gain])])) as unknown as Gains);

  private readonly marked = inject(CountFields);
  /** a plan without a marked number would still look right */
  protected readonly unread = computed(() => this.marked.anyUnread());
  protected readonly result = computed(() => {
    if (this.unread()) return null;
    const budget = Number(this.fields().now) + Number(this.fields().day) * WEEKS * 7;
    if (!budget) return null;
    const tier = this.tier();
    const tierCost = tier ? MORE_THAN_GEMS.tiers[tier].cost * MORE_THAN_GEMS.days : 0;
    const revealCost = this.reveal() ? REVEAL.runs * REVEAL.cost : 0;
    const free = budget - tierCost - revealCost;
    const best = plan(Math.max(free, 0), this.each(), { wheel: this.wheels() });
    return {
      budget,
      tierCost,
      revealCost,
      gold: tier && free >= 0 ? MORE_THAN_GEMS.tiers[tier].heads * MORE_THAN_GEMS.days : 0,
      armaments: revealCost && free >= 0 ? REVEAL.runs : 0,
      wanted: [...(tier ? [this.x().events.tier] : []), ...(revealCost ? ['Reveal Thyself'] : [])].join(this.x().result.and),
      missing: Math.max(-free, 0),
      left: Math.max(free, 0) - best.cost,
      picks: best.picks.map(({ event, stops }) => ({ event, stops, cost: stops.reduce((sum, stop) => sum + stop.cost, 0) })),
      gains: gainsOf(best.picks),
    };
  });

  protected readonly events = computed(() =>
    EVENTS.map((event) => ({
      event,
      stops: event.stops.map((stop) => ({
        stop,
        rate: rate(stop, this.each()),
        planned: !!this.result()?.picks.some((pick) => pick.stops.includes(stop)),
      })),
    })),
  );

  protected readonly params = computed(() => {
    const { now, day, ...worth } = this.fields();
    const own = (gain: Gain) => (worth[gain] === DEFAULTS[gain] ? '' : worth[gain] || '0');
    const params = {
      g: now,
      d: day,
      w: this.wheels() === DEFAULT_WHEELS ? '' : String(this.wheels()),
      t: String(this.tier() ?? ''),
      r: this.reveal() ? '1' : '',
      h: own('heads'),
      m: own('materials'),
      f: own('fragments'),
      s: own('hours'),
    };
    return Object.fromEntries(Object.entries(params).filter(([, value]) => value)) as Record<string, string>;
  });

  protected fieldId(field: Field): string {
    return `gems-${field}`;
  }

  protected shown(field: Field): string {
    return this.fields()[field];
  }

  protected set(field: Field, value: string): void {
    this.fields.update((fields) => ({ ...fields, [field]: value }));
    this.address.typed();
  }

  /** the result in one line for the bar on phones: where the gems go, or what is missing */
  protected readonly brief = computed(() => {
    const r = this.result();
    const t = this.x();
    if (!r) return { title: t.result.title, value: null };
    if (r.missing) return { title: this.fill(t.result.over, { what: r.wanted, n: this.format(r.missing) }), value: `−${this.format(r.missing)}` };
    const plan = [...r.picks.map((pick) => t.events[pick.event.id]), ...(r.tierCost ? [t.events.tier] : []), ...(r.revealCost ? [t.events.reveal] : [])];
    if (!plan.length) return { title: t.result.nothing, value: `${this.format(r.budget)} ${t.result.unit}` };
    // what the plan costs, not the whole budget: next to the events the number reads as their price
    const [first, ...others] = plan;
    const title = others.length ? `${first} ${this.fill(t.result.more, { n: String(others.length) })}` : first;
    return { title, value: `≈ ${this.format(r.budget - r.left)} ${t.result.unit}` };
  });

  protected setDay(gems: number): void {
    this.set('day', String(gems));
    this.save();
  }

  protected setWheels(count: number): void {
    this.wheels.set(count);
    this.save();
  }

  protected setTier(tier: Tier | null): void {
    this.tier.set(tier);
    this.save();
  }

  protected setReveal(on: boolean): void {
    this.reveal.set(on);
    this.save();
  }

  protected save(): void {
    this.address.save();
  }

  protected format(value: number, decimals = 0): string {
    return new Intl.NumberFormat(this.i18n.locale(), { maximumFractionDigits: decimals }).format(value);
  }

  /** gems of an estimate, to hundreds */
  protected gems(value: number): string {
    return this.format(Math.round(value / 100) * 100);
  }

  /** to tens of percent: the averages are not more exact than that */
  protected percent(value: number): string {
    return new Intl.NumberFormat(this.i18n.locale(), { style: 'percent' }).format(Math.round(value * 10) / 10);
  }

  protected fill(text: string, values: Record<string, string>): string {
    return text.replace(/\{(\w+)\}/g, (_, key: string) => values[key]);
  }

  /** "2× 10 točení", "100 točení + 10 točení" */
  protected stopsText(event: GemEvent, stops: readonly Stop[]): string {
    return [...new Set(stops)]
      .map((stop) => {
        const times = stops.filter((s) => s === stop).length;
        return (times > 1 ? `${times}× ` : '') + this.at(event, stop);
      })
      .join(' + ');
  }

  protected at(event: GemEvent, stop: Stop): string {
    const forms = this.x().units[event.unit];
    const form = new Intl.PluralRules(this.i18n.locale()).select(stop.at) as keyof typeof forms;
    return (forms[form] ?? forms.other).replace('{n}', this.format(stop.at));
  }

  /** "zlaté materiály 11 · blueprint 26 · speedupy 20 d" */
  protected gainsText(gains: Gains, gold = 0, armaments = 0): string {
    const t = this.x().gains;
    const round = (n: number) => this.format(n, n < 10 ? 1 : 0);
    return [
      ...(armaments ? [`${t.armaments} ${armaments}`] : []),
      ...(gold ? [`${t.gold} ${this.format(gold)}`] : []),
      ...GAINS.filter((gain) => gains[gain]).map((gain) =>
        gain === 'hours' ? `${t.hours} ${t.days.replace('{n}', round(gains.hours / 24))}` : `${t[gain]} ${round(gains[gain])}`,
      ),
    ].join(' · ');
  }
}
