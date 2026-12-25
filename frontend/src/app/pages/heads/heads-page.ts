import { isPlatformBrowser } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, PLATFORM_ID, computed, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { dayMonthOf } from '../../core/i18n/dates';
import { I18n } from '../../core/i18n/i18n';
import { MarchCommander, MarchesApi, marchCommandersUrl } from '../../core/marches-api';
import { CountField, CountFields, CountNote, countText } from '../../shared/count-field';
import { Icon } from '../../shared/icon';
import { PageHeader } from '../../shared/page-header';
import { typedEarly } from '../../shared/typed-early';
import { MORE_THAN_GEMS, Tier } from '../gems/data';
import { toolAddress } from '../tools/tool-address';
import { ToolGate, toolsOpen } from '../tools/tool-gate';
import { ResultBar } from '../tools/result-bar';
import { toolPage } from '../tools/tool-page';
import { ToolShare } from '../tools/tool-share';
import { MAX_LEVEL, RARITIES, Rarity, SKILLS, Skill, StepState, VIP_HEADS, afford, aim, daysFor, income, pairUp, parseLevels, plan, setLevel } from './model';
import { MySkills, mySkills, takeOver } from './my-skills';
import { HEAD_TEXTS } from './texts';

/** two open skills to 5, the usual way to start a commander */
const DEFAULT_NOW = [1, 1, 0, 0];
const DEFAULT_TARGET = [5, 5, 0, 0];
const MAX_HEADS = 99_999;
const TIERS: readonly Tier[] = [7, 25];

/**
 * /tools/heads – sculptures for the skills of a commander: what a target costs at best and at worst (autopilot,
 * Gether 23. 12. 2026: new tools for players). The arithmetic is in model.ts; everything set is in the address
 * (?n=5100&t=5500&h=300&r=epic). When the gold heads will come (Gether 24. 12. 2026, after Sttuu's video): ?v=2 (heads a
 * day from the VIP chest) &m=7 (More Than Gems, thousands a day) &o=20 (other heads in 4 weeks).
 */
@Component({
  selector: 'app-heads-page',
  imports: [RouterLink, Icon, PageHeader, ToolShare, ToolGate, ResultBar, CountField, CountNote],
  providers: [CountFields],
  templateUrl: './heads-page.html',
  styleUrl: './heads-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HeadsPage {
  /** levels now, targets, own heads, rarity */
  readonly n = input<string>();
  readonly t = input<string>();
  readonly h = input<string>();
  readonly r = input<string>();
  readonly v = input<string>();
  readonly m = input<string>();
  readonly o = input<string>();

  protected readonly i18n = inject(I18n);
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));

  protected readonly x = computed(() => HEAD_TEXTS[this.i18n.lang()]);
  protected readonly crumbs = toolPage('heads', this.x);
  protected readonly open = toolsOpen();
  protected readonly max = MAX_HEADS;
  protected readonly rarities = RARITIES;
  protected readonly presets = ['5111', '5511', '5551', '5555'];
  protected readonly legend: readonly StepState[] = ['done', 'need', 'maybe', 'rest', 'locked'];

  private readonly address = toolAddress(
    () => ({ n: this.n(), t: this.t(), h: this.h(), r: this.r(), v: this.v(), m: this.m(), o: this.o() }),
    () => this.params(),
  );
  /** levels chosen before the page came alive */
  private readonly earlyNow = DEFAULT_NOW.map((level, i) => typedEarly(`now-${i}`, String(level)));
  private readonly earlyTarget = DEFAULT_TARGET.map((level, i) => typedEarly(`target-${i}`, String(level)));

  protected readonly rarity = this.address.linked<Rarity>(() => (this.r() === 'epic' ? 'epic' : 'legendary'));
  protected readonly skills = this.address.linked<Skill[]>(() => {
    let skills = sharedSkills(parseLevels(this.n()), parseLevels(this.t()));
    this.earlyNow.forEach((read, i) => {
      const level = read();
      if (level) skills = setLevel(skills, i, Number(level));
    });
    const targets = this.earlyTarget.map((read) => Number(read()));
    return skills.map((s, i) => (s.now && targets[i] >= s.now ? { ...s, target: targets[i] } : s));
  });
  /** skills opened by a quick target, not by the player */
  private readonly opened = new Set<number>();
  private readonly early = typedEarly('heads-own');
  /** null = the field is empty */
  protected readonly heads = this.address.linked<number | null>(() => {
    const shared = this.h() ?? ''; // read first: a later address has to change the field
    return toHeads(this.early()) ?? (/^\d{1,5}$/.test(shared) ? Number(shared) : null);
  });

  protected readonly vips = VIP_HEADS;
  protected readonly tiers = TIERS;
  protected readonly vip = this.address.linked<number>(() => VIP_HEADS.find((n) => String(n) === this.v()) ?? 0);
  protected readonly tier = this.address.linked<Tier | null>(() => TIERS.find((n) => String(n) === this.m()) ?? null);
  private readonly earlyOther = typedEarly('heads-other');
  protected readonly other = this.address.linked<number | null>(() => {
    const shared = this.o() ?? '';
    return toHeads(this.earlyOther()) ?? (/^\d{1,5}$/.test(shared) ? Number(shared) : null);
  });
  /** gold heads in 4 weeks and the days the target is reached on, with luck and without it */
  protected readonly coming = computed(() => {
    const tier = this.tier();
    // two days of the event in 4 weeks
    const heads = income(this.vip(), tier ? MORE_THAN_GEMS.tiers[tier].heads * 2 : 0, this.other() ?? 0);
    if (!heads) return null;
    const own = this.heads() ?? 0;
    const { best, worst } = this.plan();
    const day = (price: number) => {
      const days = daysFor(price - own, heads);
      if (days === null) return null;
      const date = new Date();
      date.setDate(date.getDate() + days);
      return dayMonthOf(date, this.i18n.locale(), true);
    };
    return { heads, ready: worst.heads <= own, first: day(best.heads), last: day(worst.heads) };
  });

  /** the own marches – only of who sees the tool; without an unfinished commander, or when the API fails, there is no row */
  private readonly marches = inject(MarchesApi).list(() => this.open());
  /** asked for together with the marches: the row pushes the form down only once and soon */
  private readonly commanders = httpResource<MarchCommander[]>(() => (this.browser && this.open() ? marchCommandersUrl : undefined));
  protected readonly mine = computed(() =>
    this.marches.hasValue() && this.commanders.hasValue() ? mySkills(this.marches.value().marches, this.commanders.value()) : [],
  );
  private readonly taken = signal('');
  /** the skills before the first tap on a commander: every next one gets these targets, not what the last one raised */
  private readonly goal = this.address.linked<Skill[] | null>(() => {
    this.n(); // another address = other targets
    this.t();
    return null;
  });
  /** a march knows only 1 – 5, a locked skill comes as 1 */
  protected readonly unsure = computed(() => this.mine().some((c) => this.isTaken(c) && c.levels.slice(1).includes('1')));

  protected readonly plan = computed(() => plan(this.rarity(), this.skills()));
  protected readonly exact = computed(() => this.plan().best.heads === this.plan().worst.heads);
  protected readonly note = computed(() => {
    const { worst, unlocked } = this.plan();
    const t = this.x().result;
    if (!worst.heads) return t.done;
    if (unlocked.heads === worst.heads) return this.exact() ? t.exact : t.range;
    return `${this.exact() ? t.lock : t.range} ${this.fill(t.unlocked, unlocked.heads)}`;
  });
  protected readonly missing = computed(() => {
    const own = this.heads();
    if (own === null) return null;
    const { best, worst } = this.plan();
    return { best: Math.max(0, best.heads - own), worst: Math.max(0, worst.heads - own) };
  });
  protected readonly reach = computed(() => {
    const own = this.heads();
    return own === null ? null : afford(this.rarity(), this.skills(), own);
  });
  /** only the states the steps really have */
  protected readonly shownLegend = computed(() => {
    const states = new Set(this.plan().steps.map((step) => step.state));
    return this.legend.filter((state) => states.has(state));
  });

  protected readonly params = computed(() => {
    this.goal(); // read with every address, not only at a tap: an old one would come back
    const skills = this.skills();
    const own = this.heads();
    return {
      n: skills.map((s) => s.now).join(''),
      t: skills.map((s) => s.target).join(''),
      ...(own === null ? {} : { h: String(own) }),
      ...(this.rarity() === 'epic' ? { r: 'epic' } : {}),
      ...(this.vip() ? { v: String(this.vip()) } : {}),
      ...(this.tier() ? { m: String(this.tier()) } : {}),
      ...(this.other() ? { o: String(this.other()) } : {}),
    } as Record<string, string>;
  });

  /** the result in one line for the bar on phones: with own heads what is still missing */
  protected readonly brief = computed(() => {
    const { best, worst } = this.plan();
    const t = this.x().result;
    const heads = (from: number, to: number) => `${this.span(from, to)} ${this.plural(t.heads, to)}`;
    const missing = this.missing();
    if (!worst.heads) return { title: t.title, value: null };
    if (!missing) return { title: t.title, value: heads(best.heads, worst.heads) };
    if (!missing.worst) return { title: `${t.title} ${heads(best.heads, worst.heads)}`, value: t.enough };
    const lacking = (from: number, to: number) => (to === 1 ? t.missingOne.replace('{n}', '1') : heads(from, to));
    if (!missing.best) return { title: t.missingMaybe, value: lacking(missing.worst, missing.worst) };
    return { title: t.missing, value: lacking(missing.best, missing.worst) };
  });

  protected setRarity(rarity: Rarity): void {
    this.rarity.set(rarity);
    this.save();
  }

  /** the skills of a commander from the marches: they take gold heads, so the plan is a legendary one */
  protected take({ name, levels }: MySkills): void {
    this.opened.clear();
    this.taken.set(name);
    this.rarity.set('legendary');
    if (!this.goal()) this.goal.set(this.skills());
    this.setSkills(takeOver(levels, this.goal()!, this.presets));
  }

  protected isTaken({ name, levels }: MySkills): boolean {
    return this.taken() === name && this.rarity() === 'legendary' && this.skills().map((s) => s.now).join('') === levels;
  }

  protected setNow(index: number, level: number): void {
    this.goal.set(null);
    this.opened.clear();
    this.setSkills(setLevel(this.skills(), index, level));
  }

  protected setTarget(index: number, level: number): void {
    this.goal.set(null);
    this.setSkills(this.skills().map((s, i) => (i === index ? { ...s, target: level } : s)));
  }

  protected preset(target: string): void {
    this.goal.set(null);
    // what the previous quick target opened is locked again: 5551 and back to 5511 costs what it did
    const before = this.skills().map((s, i) => (this.opened.has(i) ? { now: 0, target: 0 } : s));
    const after = aim(before, target);
    this.opened.clear();
    after.forEach((s, i) => s.now && !before[i].now && this.opened.add(i));
    this.setSkills(after);
  }

  protected isPreset(target: string): boolean {
    return this.skills().map((s) => Math.max(1, s.target)).join('') === target;
  }

  protected setHeads(text: string): void {
    this.heads.set(toHeads(text));
    this.address.typed();
  }

  protected setVip(heads: number): void {
    this.vip.set(heads);
    this.save();
  }

  protected setTier(tier: Tier | null): void {
    this.tier.set(tier);
    this.save();
  }

  protected setOther(text: string): void {
    this.other.set(toHeads(text));
    this.address.typed();
  }

  protected levels(from: number): number[] {
    return Array.from({ length: MAX_LEVEL - from + 1 }, (_, i) => from + i);
  }

  /** the first skill is open from the day the commander is summoned */
  protected nowLevels(index: number): number[] {
    return this.levels(index === 0 ? 1 : 0);
  }

  protected number(value: number): string {
    return new Intl.NumberFormat(this.i18n.locale()).format(value);
  }

  /** "190", "190 – 690" */
  protected span(best: number, worst: number): string {
    return best === worst ? this.number(best) : `${this.number(best)} – ${this.number(worst)}`;
  }

  protected plural(forms: Record<string, string>, value: number): string {
    const form = forms[new Intl.PluralRules(this.i18n.locale()).select(value)] ?? forms['other'];
    return this.fill(form, value);
  }

  protected fill(text: string, n: number): string {
    return text.replace('{n}', this.number(n));
  }

  private setSkills(skills: Skill[]): void {
    this.skills.set(skills.slice(0, SKILLS));
    this.save();
  }

  protected save(): void {
    this.address.save();
  }
}

function sharedSkills(now: number[] | null, target: number[] | null): Skill[] {
  if (now) return pairUp(now, target ?? now);
  return target ? aim(pairUp(DEFAULT_NOW, DEFAULT_NOW), target.join('')) : pairUp(DEFAULT_NOW, DEFAULT_TARGET);
}

function toHeads(text: string): number | null {
  const digits = countText(text, MAX_HEADS);
  return digits ? Number(digits) : null;
}
