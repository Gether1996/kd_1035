import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { I18n } from '../../core/i18n/i18n';
import { CountField, CountFields, CountNote } from '../../shared/count-field';
import { PageHeader } from '../../shared/page-header';
import { parseCounts, writeCounts } from '../materials/model';
import { ResultBar } from '../tools/result-bar';
import { toolAddress } from '../tools/tool-address';
import { ToolGate, toolsOpen } from '../tools/tool-gate';
import { toolPage } from '../tools/tool-page';
import { ToolShare } from '../tools/tool-share';
import { MAX_LEVEL, MAX_TOMES, RARITIES, Rarity, TARGETS, TOMES, reached, stars, targetFor, xpBetween, xpOf } from './model';
import { LEVEL_TEXTS } from './texts';

const DEFAULT_LEVEL = 40;
const DEFAULT_TARGET = 50;

/**
 * /tools/commander-level – the XP to a level and how far the own tomes go (autopilot 25. 12. 2026, kd-critic: only
 * legendary and epic, nothing remembered). Address: ?l=37 (level, 40 when missing) &t=60 (target, 50) &r=epic
 * &b=5.0.12 (tomes from the smallest).
 */
@Component({
  selector: 'app-level-page',
  imports: [PageHeader, ToolShare, ToolGate, ResultBar, CountField, CountNote],
  providers: [CountFields],
  templateUrl: './level-page.html',
  styleUrl: './level-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LevelPage {
  readonly l = input<string>();
  readonly t = input<string>();
  readonly r = input<string>();
  readonly b = input<string>();

  private readonly i18n = inject(I18n);
  protected readonly marked = inject(CountFields);
  protected readonly x = computed(() => LEVEL_TEXTS[this.i18n.lang()]);
  protected readonly crumbs = toolPage('level', this.x);
  protected readonly open = toolsOpen();
  protected readonly rarities = RARITIES;
  protected readonly sizes = TOMES;
  protected readonly maxTomes = MAX_TOMES;
  protected readonly levels = Array.from({ length: MAX_LEVEL }, (_, i) => i + 1);

  private readonly address = toolAddress(
    () => ({ l: this.l(), t: this.t(), r: this.r(), b: this.b() }),
    () => this.params(),
  );
  protected readonly rarity = this.address.linked<Rarity>(() => (this.r() === 'epic' ? 'epic' : 'legendary'));
  protected readonly level = this.address.linked<number>(() => this.levels.find((n) => String(n) === this.l()) ?? DEFAULT_LEVEL);
  /** as chosen; a level over it moves on to the next one, back under it the choice is there again */
  private readonly wanted = this.address.linked<number>(() => TARGETS.find((n) => String(n) === this.t()) ?? DEFAULT_TARGET);
  protected readonly tomes = this.address.linked<readonly number[]>(() => parseCounts(this.b(), TOMES.length));

  protected readonly target = computed(() => targetFor(this.level(), this.wanted()));
  protected readonly targets = computed(() => TARGETS.filter((n) => n > this.level()));

  protected readonly result = computed(() => {
    const target = this.target();
    if (!target) return null;
    const need = xpBetween(this.rarity(), this.level(), target);
    const own = xpOf(this.tomes());
    return { target, need, own, reach: reached(this.rarity(), this.level(), target, own), missing: Math.max(0, need - own), left: Math.max(0, own - need) };
  });

  protected readonly params = computed(() => {
    const target = this.target();
    const params = {
      l: this.level() === DEFAULT_LEVEL ? '' : String(this.level()),
      t: !target || target === DEFAULT_TARGET ? '' : String(target),
      r: this.rarity() === 'epic' ? 'epic' : '',
      b: writeCounts(this.tomes()) ?? '',
    };
    return Object.fromEntries(Object.entries(params).filter(([, value]) => value)) as Record<string, string>;
  });

  /** the result in one line for the bar on phones */
  protected readonly brief = computed(() => {
    const r = this.result();
    if (!r || this.marked.anyUnread()) return null;
    const t = this.x().result;
    if (!r.own) return this.xp(r.need);
    return r.missing ? t.short.replace('{n}', this.xp(r.missing)) : t.enough;
  });

  protected title(): string {
    return this.x().result.title.replace('{n}', String(this.target() ?? MAX_LEVEL));
  }

  protected starsLine(target: number): string {
    const s = stars(target);
    const t = this.x().result;
    return (s < 5 ? t.starsFew : t.stars).replace('{n}', String(target)).replace('{s}', String(s));
  }

  protected setRarity(rarity: Rarity): void {
    this.rarity.set(rarity);
    this.address.save();
  }

  protected setLevel(level: string): void {
    this.level.set(Number(level));
    this.address.save();
  }

  protected setTarget(target: number): void {
    this.wanted.set(target);
    this.address.save();
  }

  protected setTomes(index: number, text: string): void {
    this.tomes.update((tomes) => tomes.map((n, i) => (i === index ? Number(text) : n)));
    this.address.typed();
  }

  protected save(): void {
    this.address.save();
  }

  protected format(value: number): string {
    return new Intl.NumberFormat(this.i18n.locale()).format(value);
  }

  protected xp(value: number): string {
    return `${this.format(value)}\u00a0XP`;
  }
}
