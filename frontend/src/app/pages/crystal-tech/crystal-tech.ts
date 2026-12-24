import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injectable,
  PLATFORM_ID,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { I18n } from '../../core/i18n/i18n';
import { Icon } from '../../shared/icon';
import { CrystalTech, TROOPS, Troop } from './model';
import { walk } from './plan';
import { CRYSTAL_TECH_TEXTS } from './texts';
import { TECHS } from './tree';

export const SIMULATOR_URL = 'https://rok-technology-simulator.netlify.app/';

// the tree's grid: a column per stage like in the game (Research Center first), four rows
const COL = 104;
const ROW = 104;
const PAD = 16;
const ICON = 52;

/** the specialty tag of the troops (the coloured ones of the site) */
const troopIcon = (troop: Troop) => `/static/guides/specialties/${troop === 'siege' ? 'engineering' : troop}.webp`;

/** where the visitor is in the plan – the page in the other language is a new component */
@Injectable({ providedIn: 'root' })
export class CrystalTechChoice {
  readonly troop = signal<Troop>('infantry');
  readonly step = signal(0);
}

/**
 * The Crystal Tech tree of /tools/crystal-tech (until 24. 12. 2026 above the guide; Gether 2. 12. 2026: "klikací so správnymi obrázkami a postupom"): the whole tree of the KvK with
 * the game's icons and lines, and the order of the guide step by step for the chosen main troops – a step shows the
 * levels reached and what it raised, its crystals and the total; a tech opens its detail (bonus, cost, requirements).
 * The arithmetic is the simulator's (plan.ts, model.ts), its data tree.ts (tools/crystal-tech/build.mjs).
 */
@Component({
  selector: 'app-crystal-tech',
  imports: [Icon],
  templateUrl: './crystal-tech.html',
  styleUrl: './crystal-tech.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CrystalTechTree {
  private readonly i18n = inject(I18n);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly box = viewChild<ElementRef<HTMLElement>>('box');

  protected readonly x = computed(() => CRYSTAL_TECH_TEXTS[this.i18n.lang()]);
  protected readonly troops = TROOPS;
  protected readonly troopIcon = troopIcon;
  protected readonly simulator = SIMULATOR_URL;
  protected readonly width = PAD * 2 + 19 * COL;
  protected readonly height = PAD * 2 + 4 * ROW;

  private readonly choice = inject(CrystalTechChoice);
  protected readonly troop = this.choice.troop;
  protected readonly step = this.choice.step;
  protected readonly selected = signal<string | null>(null);

  protected readonly steps = computed(() => walk(TECHS, this.troop()));
  protected readonly current = computed(() => this.steps()[this.step()]);
  private readonly changed = computed(() => new Set(this.current().changes.map((c) => c.id)));

  protected readonly nodes = computed(() => {
    const levels = this.current().levels;
    const changed = this.changed();
    return TECHS.map((tech) => {
      const level = levels[tech.id] ?? 0;
      return {
        tech,
        level,
        left: PAD + (tech.column + 1) * COL,
        top: PAD + tech.slot * ROW,
        state: changed.has(tech.id) ? 'changed' : level > 0 ? 'done' : 'locked',
      };
    });
  });

  /** the lines of the tree: from a tech to the techs that hang on it, gold once both are researched */
  protected readonly edges = computed(() => {
    const levels = this.current().levels;
    const at = new Map(this.nodes().map((n) => [n.tech.id, n]));
    return TECHS.flatMap((tech) =>
      tech.parents.map((parent) => {
        const a = at.get(parent)!;
        const b = at.get(tech.id)!;
        const x1 = a.left + COL / 2 + ICON / 2;
        const y1 = a.top + ICON / 2 + 4;
        const x2 = b.left + COL / 2 - ICON / 2;
        const y2 = b.top + ICON / 2 + 4;
        const mid = (x1 + x2) / 2;
        return {
          key: parent + '>' + tech.id,
          d: `M${x1} ${y1} C${mid} ${y1} ${mid} ${y2} ${x2} ${y2}`,
          on: (levels[parent] ?? 0) > 0 && (levels[tech.id] ?? 0) > 0,
        };
      }),
    );
  });

  protected readonly detail = computed(() => {
    const id = this.selected();
    const tech = TECHS.find((t) => t.id === id);
    if (!tech) return null;
    const level = this.current().levels[tech.id] ?? 0;
    return {
      tech,
      level,
      now: level ? tech.bonus[level - 1] : this.x().noBonus,
      max: tech.bonus[tech.max - 1],
      crystals: tech.crystals.reduce((a, b) => a + b, 0),
      coins: tech.coins.reduce((a, b) => a + b, 0),
    };
  });

  protected tech(id: string): CrystalTech {
    return TECHS.find((t) => t.id === id)!;
  }

  /** "Útok pechoty", "Cena výskumu" – the simulator's stat in our words */
  protected stat(tech: CrystalTech): string {
    const x = this.x();
    if (x.stats[tech.stat]) return x.stats[tech.stat];
    const [troop, ...rest] = tech.stat.split(' ');
    const what = x.stats[rest.join(' ')] ?? rest.join(' ');
    return `${x.troopOf[troop] ?? troop} – ${what}`;
  }

  protected compact(n: number): string {
    return new Intl.NumberFormat(this.i18n.locale(), { notation: 'compact', maximumFractionDigits: 2 }).format(n);
  }

  protected whole(n: number): string {
    return new Intl.NumberFormat(this.i18n.locale()).format(n);
  }

  protected levelText(level: number, max: number): string {
    return this.x().level.replace('{level}', String(level)).replace('{max}', String(max));
  }

  protected stepLabel(n: number): string {
    return this.x().step.replace('{n}', String(n));
  }

  protected pickTroop(troop: Troop): void {
    this.troop.set(troop);
    this.reveal();
  }

  protected pickStep(index: number): void {
    this.step.set(Math.max(0, Math.min(this.steps().length - 1, index)));
    this.reveal();
  }

  protected pick(id: string): void {
    this.selected.set(this.selected() === id ? null : id);
  }

  /** the cross goes with the detail: the focus back on the tech in the tree */
  protected close(id: string): void {
    this.selected.set(null);
    document.getElementById(`ct-${id}`)?.focus({ preventScroll: true });
  }

  /** the tree scrolls to the first tech of the step (browser only, the step is rendered first) */
  private reveal(): void {
    if (!this.isBrowser) return;
    requestAnimationFrame(() => {
      const box = this.box()?.nativeElement;
      const first = this.current().changes[0];
      if (!box || !first) return;
      const node = this.nodes().find((n) => n.tech.id === first.id);
      if (!node) return;
      const smooth = !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      box.scrollTo({ left: Math.max(0, node.left - COL), behavior: smooth ? 'smooth' : 'auto' });
    });
  }
}
