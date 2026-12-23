import { DestroyRef, Signal, computed, effect, inject } from '@angular/core';
import { I18n, Page } from '../../core/i18n/i18n';
import { INSTANCE } from '../../core/instance';
import { Seo } from '../../core/seo';

/** The breadcrumbs and the meta tags of the page of one tool; call it where a component injects. */
export function toolPage(page: Exclude<Page, 'guides' | 'guide'>, texts: Signal<{ title: string; seo: { title: string; description: string } }>) {
  const i18n = inject(I18n);
  const seo = inject(Seo);
  const crumbs = computed(() => [
    { label: i18n.t().nav.home, link: i18n.path('home') },
    { label: i18n.t().nav.tools, link: i18n.path('tools') },
    { label: texts().title, link: i18n.path(page) },
  ]);
  effect(() => {
    const { title, description } = texts().seo;
    seo.set({ title: `${title} · ${INSTANCE.shortName}`, description, breadcrumbs: crumbs() });
  });
  inject(DestroyRef).onDestroy(() => seo.set(null));
  return crumbs;
}
