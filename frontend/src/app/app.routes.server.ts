import { RenderMode, ServerRoute } from '@angular/ssr';
import { GUIDE_CATEGORIES, PREFIXED_LANGS, categorySegment } from './core/i18n/i18n';

const categories = async () => GUIDE_CATEGORIES.map((category) => ({ category: categorySegment(category) }));

// every language: the default one at the root, the others under their prefix (/cz on KD 1035)
const prefixes = ['', ...PREFIXED_LANGS.map(({ segment }) => `${segment}/`)];

export const serverRoutes: ServerRoute[] = [
  // single guides come from the database → rendered in the browser; nginx serves the app shell with the guide's
  // meta from Django (guides.views.guide_page, scripts/guide-shell.mjs)
  ...prefixes.map((prefix): ServerRoute => ({ path: `${prefix}guides/:category/:slug`, renderMode: RenderMode.Client })),
  // category pages are fixed → prerendered, their lists load in the browser
  ...prefixes.map(
    (prefix): ServerRoute => ({
      path: `${prefix}guides/:category`,
      renderMode: RenderMode.Prerender,
      getPrerenderParams: categories,
    }),
  ),
  { path: '**', renderMode: RenderMode.Prerender },
];
