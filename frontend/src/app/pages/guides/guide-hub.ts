import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject, input, linkedSignal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { GUIDE_SPECIALTIES, GuideSpecialty, GuideSummary, GuidesApi } from '../../core/guides-api';
import { GUIDE_CATEGORIES, I18n } from '../../core/i18n/i18n';
import { Seo } from '../../core/seo';
import { FeaturedGuide } from '../../shared/featured-guide';
import { Icon } from '../../shared/icon';
import { PageHeader } from '../../shared/page-header';
import { Reveal } from '../../shared/reveal';
import { fold } from '../../shared/search';
import { typedEarly } from '../../shared/typed-early';
import { TOOL_TEXTS } from '../tools/texts';
import { toolsOpen } from '../tools/tool-gate';

/**
 * /guides – every published guide on one page, grouped by category. Above them a search (titles in every
 * language and the intro, without diacritics, every word must match) and chips of the commander specialties that some guide has;
 * while either is set, a flat list of the matches takes the place of the rest of the hub. Both live in the URL
 * (?q=, ?type=garrison,cavalry) – a shared link and back/forward keep them.
 */
@Component({
  selector: 'app-guide-hub',
  imports: [RouterLink, RouterLinkActive, FeaturedGuide, Icon, PageHeader, Reveal],
  templateUrl: './guide-hub.html',
  styleUrl: './guides.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GuideHub {
  /** ?q= – the search */
  readonly q = input<string>();
  /** ?type= – the chosen specialties, comma separated */
  readonly type = input<string>();

  private readonly router = inject(Router);

  protected readonly i18n = inject(I18n);
  protected readonly guides = inject(GuidesApi);
  protected readonly categories = GUIDE_CATEGORIES;
  protected readonly tools = computed(() => TOOL_TEXTS[this.i18n.lang()].items);
  /** the buttons to the tools only for who may open them (approved players, Gether 24. 12. 2026) */
  protected readonly toolsOpen = toolsOpen();

  /** categories with at least one guide, in the fixed order */
  protected readonly groups = computed(() =>
    GUIDE_CATEGORIES.map((key) => ({ key, items: this.guides.byCategory(key) })).filter((g) => g.items.length),
  );
  private readonly typed = typedEarly('guide-search');
  // set at once, the address follows: a navigation waits for a view transition, on a busy phone for seconds
  protected readonly query = linkedSignal(() => {
    const q = this.q() ?? '';
    return this.typed() || q;
  });
  protected readonly chosen = linkedSignal(
    () => new Set((this.type() ?? '').split(',').filter((s): s is GuideSpecialty => GUIDE_SPECIALTIES.includes(s as GuideSpecialty))),
  );
  /** the specialties some guide has, in the fixed order, with the game's tag */
  protected readonly specialties = computed(() => {
    const icons = new Map(this.guides.all().map((g) => [g.specialty, g.specialty_icon]));
    return GUIDE_SPECIALTIES.filter((key) => icons.get(key)).map((key) => ({ key, icon: icons.get(key)! }));
  });
  protected readonly searching = computed(() => !!fold(this.query()) || this.chosen().size > 0);
  protected readonly results = computed(() => {
    const words = fold(this.query()).split(/\s+/).filter(Boolean);
    const chosen = this.chosen();
    return this.guides
      .all()
      .filter((g) => !chosen.size || chosen.has(g.specialty as GuideSpecialty))
      .filter((g) => {
        const text = this.haystack(g);
        return words.every((word) => text.includes(word));
      });
  });

  protected readonly crumbs = computed(() => [
    { label: this.i18n.t().nav.home, link: this.i18n.path('home') },
    { label: this.i18n.t().nav.guides, link: this.i18n.path('guideHub') },
  ]);

  /** what a guide is found by: its titles in every language, its (English) address, the intro in the page language, its category and specialty */
  private haystack(g: GuideSummary): string {
    const t = this.i18n.t().guides;
    const specialty = g.specialty ? t.search.specialties[g.specialty] : '';
    return fold(
      [g.title_sk, g.title_cs, g.title_en ?? '', g.slug.replaceAll('-', ' '), this.guides.excerpt(g), t.categories[g.category].title, specialty].join(' '),
    );
  }

  protected setQuery(value: string): void {
    this.query.set(value);
    this.navigate();
  }

  protected toggle(key: GuideSpecialty): void {
    const chosen = new Set(this.chosen());
    if (chosen.has(key)) chosen.delete(key);
    else chosen.add(key);
    this.chosen.set(chosen);
    this.navigate();
  }

  protected clear(): void {
    this.query.set('');
    this.chosen.set(new Set());
    this.navigate();
    // the button goes with the results
    document.getElementById('guide-search')?.focus();
  }

  /** both, always: a navigation replaces the one still under way */
  private navigate(): void {
    const type = GUIDE_SPECIALTIES.filter((s) => this.chosen().has(s)).join(',');
    const queryParams = { q: this.query() || null, type: type || null };
    void this.router.navigate([], { queryParams, queryParamsHandling: 'merge', replaceUrl: true });
  }

  constructor() {
    this.guides.retry();
    const seo = inject(Seo);
    effect(() => seo.set({ ...this.i18n.t().seo.guideHub, breadcrumbs: this.crumbs() }));
    inject(DestroyRef).onDestroy(() => seo.set(null));
  }
}
