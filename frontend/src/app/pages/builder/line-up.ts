import { ChangeDetectionStrategy, Component, computed, inject, input, model } from '@angular/core';
import { RouterLink } from '@angular/router';
import { commanderKey } from '../../core/commander-index';
import { I18n } from '../../core/i18n/i18n';
import { pick } from '../../core/i18n/pick';
import { March, marchIcon } from '../../core/kvk-api';
import { ResultBar } from '../tools/result-bar';
import { FIELD_TROOPS, FieldGuide, FieldMarch, FieldTroop, MOST_MARCHES, MOST_OF_ONE, Mix, lineUp, startMix, sum } from './solve';
import { BUILDER_TEXTS } from './texts';

/**
 * The line-up on /tools/what-can-i-build: the marches for the field from the ticked commanders, nobody twice, by the
 * line-ups of our guides (solve.ts). How many of which troops is the player's choice – the guides recommend no mix.
 */
@Component({
  selector: 'app-line-up',
  imports: [RouterLink, ResultBar],
  templateUrl: './line-up.html',
  styleUrl: './line-up.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LineUp {
  protected readonly i18n = inject(I18n);
  protected readonly t = computed(() => BUILDER_TEXTS[this.i18n.lang()].lineup);
  readonly guides = input.required<FieldGuide[]>();
  readonly owned = input.required<ReadonlySet<string>>();
  /** the player's own marches */
  readonly marches = input<March[]>([]);

  protected readonly icon = marchIcon;
  /** only troops whose guide is published */
  protected readonly troops = computed(() => FIELD_TROOPS.filter((troop) => this.guides().some((g) => g.troop === troop)));
  /** what the player set; until then the own marches decide. The page keeps it: this section goes with an empty choice */
  readonly chosen = model<Mix | null>(null);
  protected readonly mix = computed(() => {
    const mix = { ...(this.chosen() ?? startMix(this.marches().map((m) => m.kind))) };
    for (const troop of FIELD_TROOPS) if (!this.troops().includes(troop)) mix[troop] = 0;
    return mix;
  });
  protected readonly total = computed(() => sum(this.mix()));
  protected readonly plan = computed(() => {
    let n = 0;
    return lineUp(this.guides(), this.mix(), this.owned()).map((part) => ({
      ...part,
      marches: part.marches.map((march) => ({ ...march, n: ++n, own: this.isOwn(march) })),
    }));
  });
  protected readonly filled = computed(() => this.plan().reduce((n, part) => n + part.marches.length, 0));
  protected readonly summary = computed(() =>
    this.t().summary.replace('{n}', String(this.filled())).replace('{all}', String(this.total())),
  );

  protected readonly atLimit = computed(() => this.troops().some((troop) => !this.canAdd(troop)));

  protected canAdd(troop: FieldTroop): boolean {
    return this.mix()[troop] < MOST_OF_ONE && this.total() < MOST_MARCHES;
  }

  protected canRemove(troop: FieldTroop): boolean {
    return this.mix()[troop] > 0 && this.total() > 1;
  }

  /** aria-disabled buttons keep the focus at the limit */
  protected change(troop: FieldTroop, by: 1 | -1): void {
    if (by > 0 ? this.canAdd(troop) : this.canRemove(troop)) this.chosen.set({ ...this.mix(), [troop]: this.mix()[troop] + by });
  }

  protected title(guide: FieldGuide): string {
    return pick(guide, 'title', this.i18n.lang());
  }

  protected emptyText(n: number): string {
    const rule = new Intl.PluralRules(this.i18n.lang()).select(n);
    const forms = this.t().empty;
    return (rule === 'one' ? forms.one : rule === 'few' ? forms.few : forms.other).replace('{n}', String(n));
  }

  private isOwn(march: FieldMarch): boolean {
    return this.marches().some(
      (m) =>
        (FIELD_TROOPS as string[]).includes(m.kind) &&
        `${commanderKey(m.primary)}+${commanderKey(m.secondary)}` === march.key,
    );
  }
}
