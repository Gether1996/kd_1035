import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  viewChild,
} from '@angular/core';
import { ARMAMENT_ICONS, ArmoryApi, critIcon, gearTotals, marchTroop, roman } from '../../core/armory';
import { I18n } from '../../core/i18n/i18n';
import { March, marchIcon } from '../../core/kvk-api';
import { FormationIcon } from '../../shared/formation-icon';
import { Icon } from '../../shared/icon';
import { formatBonus, statLabel } from '../../shared/stat-label';
import { buildRows, closest, commanderRows, statRowsOf } from './compare';
import { COMPARE_TEXTS } from './compare-texts';

/** what the dialog compares – as it was when it opened, a reload of the list does not change it */
export interface Compared {
  /** the visitor's marches */
  own: March[];
  other: March;
  /** the other player's name */
  name: string;
  portraits: ReadonlyMap<string, string>;
}

/**
 * "Porovnať s mojím" on /marches?tab=players: a march of the visitor and one of another player in two columns, place by
 * place; what is the same is dimmed. No points, no winner and no notes of the KvK evaluation. Created on demand by
 * PlayersMarches.
 */
@Component({
  selector: 'app-compare-dialog',
  imports: [FormationIcon, Icon, NgTemplateOutlet],
  templateUrl: './compare-dialog.html',
  styleUrl: './compare-dialog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CompareDialog {
  readonly data = input.required<Compared>();
  readonly closed = output<void>();

  protected readonly i18n = inject(I18n);
  private readonly armory = inject(ArmoryApi);
  protected readonly t = computed(() => this.i18n.t().marches);
  protected readonly x = computed(() => COMPARE_TEXTS[this.i18n.lang()]);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  protected readonly own = computed(() => this.data().own);
  protected readonly other = computed(() => this.data().other);
  protected readonly mine = linkedSignal(() => closest(this.data().own, this.data().other)!);

  protected readonly commanders = computed(() => commanderRows(this.mine(), this.other()));
  protected readonly stats = computed(() => statRowsOf(this.mine(), this.other()));
  protected readonly index = this.armory.index;
  protected readonly failed = this.armory.failed;
  protected readonly build = computed(() => {
    const index = this.index();
    return index && buildRows(index, this.mine(), this.other());
  });
  /** the crit badge of each march, as on its card */
  protected readonly crits = computed(() => {
    const index = this.index();
    const icon = (m: March) => critIcon(marchTroop(m.kind, index ? gearTotals(index, m.gear ?? {}).stats : {}));
    return { mine: icon(this.mine()), other: icon(this.other()) };
  });

  protected readonly kindIcon = marchIcon;
  protected readonly pieceIcons = ARMAMENT_ICONS;
  protected readonly roman = roman;

  /** where the mouse went down: a drag that ends on the backdrop also clicks the <dialog> */
  protected pressed: EventTarget | null = null;

  constructor() {
    this.armory.load();
    const doc = inject(DOCUMENT);
    afterNextRender(() => {
      const dialog = this.dialog().nativeElement;
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
      doc.body.style.overflow = 'hidden';
    });
    inject(DestroyRef).onDestroy(() => (doc.body.style.overflow = ''));
  }

  protected choose(id: string): void {
    const march = this.own().find((m) => String(m.id) === id);
    if (march) this.mine.set(march);
  }

  /** "2. Attila + Takeda Shingen" */
  protected label(march: March): string {
    return `${march.position}. ${[march.primary, march.secondary].filter(Boolean).join(' + ') || '–'}`;
  }

  /** "61,5%"; a bonus not filled in is a dash, never 0 */
  protected percent(value: number | null): string {
    return value === null ? '–' : `${formatBonus(value, this.t().decimal)}%`;
  }

  /** "Cav ATK" when both marches are of the same troops */
  protected statName(stat: Parameters<typeof statLabel>[2]): string {
    return statLabel(this.t(), this.mine().kind === this.other().kind ? this.other().kind : '', stat);
  }

  protected backdrop(event: MouseEvent): void {
    const dialog = this.dialog().nativeElement;
    if (event.target === dialog && this.pressed === dialog) this.close();
  }

  protected close(): void {
    this.dialog().nativeElement.close();
  }
}
