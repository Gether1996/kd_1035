import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { I18n } from '../core/i18n/i18n';
import { StatRow } from './stat-label';

/** The armament bonuses of a march, each with a bar towards the cap of the game; full = gold. Prehľad účtu and the
 * player's own marches. `--bars: paused` holds the bars back until the card is on the screen. */
@Component({
  selector: 'app-stat-bars',
  template: `
    <ul class="bars" [attr.aria-label]="i18n.t().marches.stats.title">
      @for (s of rows(); track s.key) {
        <li [class.is-max]="s.max" [class.is-over]="s.over">
          @if (s.icon) {
            <img class="bars__icon" [src]="s.icon" alt="" width="96" height="96" />
          } @else {
            <span class="bars__icon" aria-hidden="true"></span>
          }
          <span class="bars__label">{{ s.label }}</span>
          <span class="bars__value">{{ s.value }}</span>
          <span class="bars__track" aria-hidden="true"><span [style.--fill]="s.fill"></span></span>
        </li>
      }
    </ul>
  `,
  styleUrl: './stat-bars.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatBars {
  readonly rows = input.required<StatRow[]>();
  protected readonly i18n = inject(I18n);
}
