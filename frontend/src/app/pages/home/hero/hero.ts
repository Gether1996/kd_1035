import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { I18n } from '../../../core/i18n/i18n';
import { Icon } from '../../../shared/icon';
import { ScrollFx } from '../../../shared/scroll-fx';
import { KvkCountdown } from './kvk-countdown';
import { KingdomApi } from '../../../core/api';
import { INSTANCE } from '../../../core/instance';

/** The artwork (parallax layers, --speed: 0 = moves with the page, 1 = fixed) is the design's: designs.scss --art-*. */
@Component({
  selector: 'app-hero',
  imports: [RouterLink, ScrollFx, Icon, KvkCountdown],
  templateUrl: './hero.html',
  styleUrl: './hero.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Hero {
  protected readonly i18n = inject(I18n);
  protected readonly instance = INSTANCE;
  protected readonly joinAt = inject(KingdomApi).joinAt;
}
