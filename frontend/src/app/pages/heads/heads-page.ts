import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { I18n } from '../../core/i18n/i18n';
import { Icon } from '../../shared/icon';
import { PageHeader } from '../../shared/page-header';
import { typedEarly } from '../../shared/typed-early';
import { toolAddress } from '../tools/tool-address';
import { ToolGate, toolsOpen } from '../tools/tool-gate';
import { toolPage } from '../tools/tool-page';
import { ToolShare } from '../tools/tool-share';
import { MAX_LEVEL, RARITIES, Rarity, SKILLS, Skill, StepState, afford, aim, pairUp, parseLevels, plan, setLevel } from './model';
import { HEAD_TEXTS } from './texts';

/** two open skills to 5, the usual way to start a commander */
const DEFAULT_NOW = [1, 1, 0, 0];
const DEFAULT_TARGET = [5, 5, 0, 0];
const MAX_HEADS = 99_999;

/**
 * /tools/heads – sculptures for the skills of a commander: what a target costs at best and at worst (autopilot,
 * Gether 23. 12. 2026: new tools for players). The arithmetic is in model.ts; everything set is in the address
 * (?n=5100&t=5500&h=300&r=epic).
 */
@Component({
  selector: 'app-heads-page',
  imports: [RouterLink, Icon, PageHeader, ToolShare, ToolGate],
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

  protected readonly i18n = inject(I18n);

  protected readonly x = computed(() => HEAD_TEXTS[this.i18n.lang()]);
  protected readonly crumbs = toolPage('heads', this.x);
  protected readonly open = toolsOpen();
  protected readonly rarities = RARITIES;
  protected readonly presets = ['5111', '5511', '5551', '5555'];
  protected readonly legend: readonly StepState[] = ['done', 'need', 'maybe', 'rest', 'locked'];

  private readonly address = toolAddress(
    () => ({ n: this.n(), t: this.t(), h: this.h(), r: this.r() }),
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
    const skills = this.skills();
    const own = this.heads();
    return {
      n: skills.map((s) => s.now).join(''),
      t: skills.map((s) => s.target).join(''),
      ...(own === null ? {} : { h: String(own) }),
      ...(this.rarity() === 'epic' ? { r: 'epic' } : {}),
    } as Record<string, string>;
  });

  protected setRarity(rarity: Rarity): void {
    this.rarity.set(rarity);
    this.save();
  }

  protected setNow(index: number, level: number): void {
    this.opened.clear();
    this.setSkills(setLevel(this.skills(), index, level));
  }

  protected setTarget(index: number, level: number): void {
    this.setSkills(this.skills().map((s, i) => (i === index ? { ...s, target: level } : s)));
  }

  protected preset(target: string): void {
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

  /** returns what the field should show – only what is counted */
  protected setHeads(text: string): string {
    this.heads.set(toHeads(text));
    this.address.typed();
    return String(this.heads() ?? '');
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
  const digits = text.replace(/\D/g, '');
  return digits ? Math.min(Number(digits), MAX_HEADS) : null;
}
