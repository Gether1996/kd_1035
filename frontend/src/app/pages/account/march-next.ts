import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { I18n, Lang } from '../../core/i18n/i18n';
import { March } from '../../core/kvk-api';
import { MarchCommander } from '../../core/marches-api';
import { Icon } from '../../shared/icon';
import { Skill, plan } from '../heads/model';
import { mySkills, nextTarget } from '../heads/my-skills';
import { ROMAN, pieceCost, tiersOf, writePieces } from '../materials/items';
import { Bag } from '../materials/model';
import { nextSteps } from '../materials/my-gear';

type Forms = { one: string; few: string; many: string; other: string };

const TEXTS: Record<Lang, { title: string; both: string; skill: string; piece: string; cost: string; heads: Forms; materials: Forms; blueprint: string; locked: string }> = {
  sk: {
    title: 'Čo ďalej',
    both: 'Najbližší skill a kus výbavy.',
    skill: 'Najbližší skill.',
    piece: 'Najbližší kus výbavy.',
    cost: 'Je to celá cena, bez toho, čo už máš.',
    heads: { one: 'hlava', few: 'hlavy', many: 'hlavy', other: 'hláv' },
    materials: { one: 'zlatý materiál', few: 'zlaté materiály', many: 'zlatého materiálu', other: 'zlatých materiálov' },
    blueprint: 'blueprint',
    locked: 'ak máš odomknuté všetky skilly',
  },
  cs: {
    title: 'Co dál',
    both: 'Nejbližší skill a kus výbavy.',
    skill: 'Nejbližší skill.',
    piece: 'Nejbližší kus výbavy.',
    cost: 'Je to celá cena, bez toho, co už máš.',
    heads: { one: 'hlava', few: 'hlavy', many: 'hlavy', other: 'hlav' },
    materials: { one: 'zlatý materiál', few: 'zlaté materiály', many: 'zlatého materiálu', other: 'zlatých materiálů' },
    blueprint: 'blueprint',
    locked: 'pokud máš odemčené všechny skilly',
  },
  en: {
    title: 'What next',
    both: 'The closest skill and piece of equipment.',
    skill: 'The closest skill.',
    piece: 'The closest piece of equipment.',
    cost: 'It is the full cost, without what you already have.',
    heads: { one: 'head', few: 'heads', many: 'heads', other: 'heads' },
    materials: { one: 'gold material', few: 'gold materials', many: 'gold materials', other: 'gold materials' },
    blueprint: 'blueprint',
    locked: 'if all skills are unlocked',
  },
};

/** the rows left open, so that back from a calculator finds them as they were */
const opened = new Set<number>();

const NONE = [0, 0, 0, 0, 0];
const EMPTY_BAG: Bag = { leather: NONE, iron: NONE, ebony: NONE, bone: NONE };
const written = (skills: readonly Skill[], key: keyof Skill) => skills.map((s) => s[key]).join('');

/** the commander of the march whose next usual target takes the fewest heads in the worst case; a tie = the primary one */
export function closestSkill(march: March, marches: readonly March[], commanders: readonly MarchCommander[]) {
  const names = [march.primary, march.secondary];
  // a commander of more marches has its highest levels from any of them
  return mySkills(marches, commanders)
    .filter(({ name }) => names.includes(name))
    .sort((a, b) => names.indexOf(a.name) - names.indexOf(b.name))
    .flatMap(({ name, levels }) => {
      const skills = nextTarget(levels);
      if (!skills) return [];
      const { best, worst } = plan('legendary', skills);
      // a march does not tell a locked skill from one on the first level
      return [{ name, from: written(skills, 'now'), to: written(skills, 'target'), best: best.heads, worst: worst.heads, unsure: levels.slice(1).includes('1') }];
    })
    .sort((a, b) => a.worst - b.worst)[0];
}

/** the next Iconic tier of an awakened piece of the march that takes the fewest materials; a tie = the order of the slots */
export function closestPiece(march: March) {
  const step = nextSteps([march], EMPTY_BAG, NONE).closest[0];
  if (!step) return undefined;
  const [from, to] = tiersOf(step.step);
  const materials = Object.values(pieceCost(step)).reduce((sum, n) => sum + n, 0);
  return { name: step.item.name, from: ROMAN[from], to: ROMAN[to], materials, g: writePieces([step])! };
}

/**
 * "Čo ďalej" under an own march (autopilot 25. 12. 2026, kd-critic: closed, two links at most, not on top of /tools): what
 * is closest to be finished on it and the full cost, each opens its calculator filled in. "Closest", never "best" – we do
 * not know the bag. Nothing to raise = no row.
 */
@Component({
  selector: 'app-march-next',
  imports: [Icon, RouterLink],
  template: `
    @if (skill() || piece() || waiting()) {
      @let t = x();
      <details class="next" [open]="open()" (toggle)="keep($event)">
        <summary><span>{{ t.title }}<span class="sr-only">: {{ i18n.t().marches.march.replace('{n}', '' + march().position) }}</span></span><svg appIcon="chevron-down"></svg></summary>
        <p class="next__hint">{{ skill() ? (piece() ? t.both : t.skill) : t.piece }} {{ t.cost }}</p>
        @if (skill(); as s) {
          <a class="next__link" [routerLink]="i18n.path('heads')" [queryParams]="{ n: s.from, t: s.to }">
            <svg appIcon="crown"></svg>
            <span>
              <b>{{ s.name }} {{ s.from }} → {{ s.to }}</b>
              <small>{{ heads(s.best, s.worst) }}{{ s.unsure ? ', ' + t.locked : '' }}</small>
            </span>
            <svg appIcon="arrow-right"></svg>
          </a>
        }
        @if (piece(); as p) {
          <a class="next__link" [routerLink]="i18n.path('materials')" [queryParams]="{ g: p.g }">
            <svg appIcon="shield"></svg>
            <span>
              <b>{{ p.name }} Iconic {{ p.from }} → {{ p.to }}</b>
              <small>{{ count(p.materials, t.materials) }} + 1 {{ t.blueprint }}</small>
            </span>
            <svg appIcon="arrow-right"></svg>
          </a>
        }
      </details>
    }
  `,
  styleUrl: './march-next.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MarchNext {
  readonly march = input.required<March>();
  readonly marches = input.required<readonly March[]>();
  /** null = still loading */
  readonly commanders = input.required<readonly MarchCommander[] | null>();

  /** the player came back by the browser's back button */
  readonly back = input(false);

  protected readonly i18n = inject(I18n);
  protected readonly x = computed(() => TEXTS[this.i18n.lang()]);
  protected readonly skill = computed(() => closestSkill(this.march(), this.marches(), this.commanders() ?? []));
  protected readonly piece = computed(() => closestPiece(this.march()));
  /** the row keeps its place while the commanders load, the cards under it would jump */
  protected readonly waiting = computed(() => {
    const { primary_skills, secondary_skills } = this.march();
    return !this.commanders() && [primary_skills, secondary_skills].some((levels) => levels && levels !== '5555');
  });

  protected readonly open = computed(() => this.back() && opened.has(this.march().id));

  protected keep(event: Event): void {
    if ((event.target as HTMLDetailsElement).open) opened.add(this.march().id);
    else opened.delete(this.march().id);
  }

  protected count(n: number, forms: Forms): string {
    return `${new Intl.NumberFormat(this.i18n.locale()).format(n)}\u00a0${forms[new Intl.PluralRules(this.i18n.lang()).select(n) as keyof Forms]}`;
  }

  protected heads(best: number, worst: number): string {
    return (best === worst ? '' : `${best} – `) + this.count(worst, this.x().heads);
  }
}
