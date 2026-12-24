import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { I18n } from '../../core/i18n/i18n';
import { Icon } from '../../shared/icon';
import { PageHeader } from '../../shared/page-header';
import { fold } from '../../shared/search';
import { typedEarly } from '../../shared/typed-early';
import { TERMS, Term, TermGroup } from './terms';

const GROUPS: TermGroup[] = ['kingdom', 'battle', 'account', 'alliance'];

/** /glossary – abbreviations and slang of Rise of Kingdoms in Slovak and Czech, prerendered for search engines; the
 * filter runs in the browser. Each term has an anchor (/glossary#kvk) and a link to its guide when there is one. */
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
  /** ?q= – the filter: it stays when the language is switched and after back from a guide */
  readonly q = input<string>();
  private readonly router = inject(Router);
  private readonly typed = typedEarly('glossary-search');
  protected readonly query = linkedSignal(() => {
    const q = this.q() ?? '';
    return this.typed() || q;
  });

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

  protected filter(value: string): void {
    this.query.set(value);
    void this.router.navigate([], { queryParams: { q: value || null }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  protected name(term: Term): string {
    const lang = this.i18n.lang();
    return (lang === 'cs' && term.termCs) || (lang === 'en' && term.termEn) || term.term;
  }

  protected text(term: Term): string {
    return term[this.i18n.lang()];
  }
}
