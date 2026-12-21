import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { I18n } from '../../core/i18n/i18n';
import { dayMonthOfIso } from '../../core/i18n/dates';
import { Icon } from '../../shared/icon';
import { PageHeader } from '../../shared/page-header';
import { Reveal } from '../../shared/reveal';

/** "Podmienky používania" – unofficial fan site, no link to Lilith Games, trademarks, no warranty on guides. */
@Component({
  selector: 'app-terms',
  imports: [RouterLink, Icon, PageHeader, Reveal],
  templateUrl: './terms.html',
  styleUrl: '../../shared/legal-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Terms {
  protected readonly i18n = inject(I18n);
  protected readonly t = this.i18n.t;
  protected readonly crumbs = computed(() => [
    { label: this.t().nav.home, link: this.i18n.path('home') },
    { label: this.t().nav.terms, link: this.i18n.path('terms') },
  ]);
  // change it when the terms change – and TERMS_VERSION in
  // backend/accounts/models.py, so every signed-in player agrees to the new terms (shared/terms-gate.ts)
  private readonly since = '2026-10-12';
  protected readonly validFrom = computed(() => ({ iso: this.since, text: dayMonthOfIso(this.since, this.i18n.locale(), true) }));
}
