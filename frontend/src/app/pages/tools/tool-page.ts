import { DestroyRef, Signal, computed, effect, inject } from '@angular/core';
import { I18n, Page } from '../../core/i18n/i18n';
import { INSTANCE } from '../../core/instance';
import { Seo } from '../../core/seo';
import { toolsOpen } from './tool-gate';

/** The breadcrumbs and the meta tags of the page of one tool; call it where a component injects. */
export function toolPage(
  page: Exclude<Page, 'guides' | 'guide'>,
  texts: Signal<{ title: string; seo: { title: string; description: string } }>,
  /** a tool open to everyone (the migration calculator): search engines may have it */
  open = false,
) {
  const i18n = inject(I18n);
  const seo = inject(Seo);
  const tools = toolsOpen();
  const crumbs = computed(() => [
    { label: i18n.t().nav.home, link: i18n.path('home') },
    // the list is closed for visitors: from the tool open to them no link leads to it
    ...(open && !tools() ? [] : [{ label: i18n.t().nav.tools, link: i18n.path('tools') }]),
    { label: texts().title, link: i18n.path(page) },
  ]);
  effect(() => {
    const { title, description } = texts().seo;
    // signed-in players only: not for search engines
    seo.set({ title: `${title} · ${INSTANCE.shortName}`, description, breadcrumbs: crumbs(), ...(open ? {} : { noindex: true }) });
  });
  inject(DestroyRef).onDestroy(() => seo.set(null));
  return crumbs;
}
