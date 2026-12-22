import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { I18n } from '../../core/i18n/i18n';
import { Icon } from '../../shared/icon';
import { PageHeader } from '../../shared/page-header';
import { fold } from '../../shared/search';
import { typedEarly } from '../../shared/typed-early';
import { TERMS, Term, TermGroup } from './terms';

const GROUPS: TermGroup[] = ['kingdom', 'battle', 'account', 'alliance'];

/** /slovnik – abbreviations and slang of Rise of Kingdoms in Slovak and Czech, prerendered for search engines; the
 * filter runs in the browser. Each term has an anchor (/slovnik#kvk) and a link to its guide when there is one. */
@Component({
  selector: 'app-glossary',
  imports: [RouterLink, Icon, PageHeader],
  templateUrl: './glossary.html',
  styleUrl: './glossary.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Glossary {
  protected readonly i18n = inject(I18n);
  protected readonly t = computed(() => this.i18n.t().glossary);
  protected readonly query = linkedSignal(typedEarly('glossary-search'));

  protected readonly crumbs = computed(() => [
    { label: this.i18n.t().nav.home, link: this.i18n.path('home') },
    { label: this.i18n.t().nav.guides, link: this.i18n.path('guideHub') },
    { label: this.t().title, link: this.i18n.path('glossary') },
  ]);

  /** the groups with the terms matching the filter (term, its full name or the text, without diacritics) */
  protected readonly groups = computed(() => {
    const query = fold(this.query().trim());
    return GROUPS.map((group) => ({
      group,
      terms: TERMS.filter((term) => term.group === group).filter(
        (term) =>
          !query ||
          [this.name(term), term.full ?? '', this.text(term)].some((text) => fold(text).includes(query)),
      ),
    })).filter((g) => g.terms.length);
  });

  constructor() {
    // a link to a term (the search in the header) the filter hides right now: every term again, App then scrolls to it
    inject(ActivatedRoute)
      .fragment.pipe(takeUntilDestroyed())
      .subscribe((id) => {
        const hidden = TERMS.some((term) => term.id === id) && !this.groups().some((g) => g.terms.some((term) => term.id === id));
        if (hidden) this.query.set('');
      });
  }

  protected name(term: Term): string {
    const lang = this.i18n.lang();
    return (lang === 'cs' && term.termCs) || (lang === 'en' && term.termEn) || term.term;
  }

  protected text(term: Term): string {
    return term[this.i18n.lang()];
  }
}
