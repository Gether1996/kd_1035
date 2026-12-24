import { provideHttpClient, withFetch, withInterceptors, withXsrfConfiguration } from '@angular/common/http';
import { ApplicationConfig, inject, provideAppInitializer, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideClientHydration, withEventReplay } from '@angular/platform-browser';
import {
  ActivatedRouteSnapshot,
  UrlSerializer,
  provideRouter,
  withComponentInputBinding,
  withInMemoryScrolling,
  withRouterConfig,
  withViewTransitions,
} from '@angular/router';
import { routes } from './app.routes';
import { apiRetry } from './core/api-retry';
import { EnglishUrlSerializer } from './core/english-urls';
import { I18n } from './core/i18n/i18n';
import { sessionWatch } from './core/session-watch';

const leaf = (s: ActivatedRouteSnapshot): ActivatedRouteSnapshot => (s.firstChild ? leaf(s.firstChild) : s);

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    // the dictionary of the page's language before the first render (prerender and hydration show the same text)
    provideAppInitializer(() => inject(I18n).ready()),
    // Django's CSRF cookie → header on POST/DELETE (logout, deleting the account)
    provideHttpClient(
      withFetch(),
      withXsrfConfiguration({ cookieName: 'csrftoken', headerName: 'X-CSRFToken' }),
      withInterceptors([sessionWatch, apiRetry]),
    ),
    provideClientHydration(withEventReplay()),
    // ?tab=hraci, #budiky… of older links
    { provide: UrlSerializer, useClass: EnglishUrlSerializer },
    provideRouter(
      routes,
      withComponentInputBinding(),
      // scroll-to-top for page changes is handled in App, so switching language keeps the position
      withInMemoryScrolling({ anchorScrolling: 'enabled', scrollPositionRestoration: 'disabled' }),
      // clicking the same section link twice scrolls again; 'computed': back refused by a leave guard (unsaved work)
      // stays on its place in the history – the next back would skip a page otherwise
      withRouterConfig({ onSameUrlNavigation: 'reload', canceledNavigationResolution: 'computed' }),
      withViewTransitions({
        skipInitialTransition: true,
        onViewTransitionCreated: ({ transition, from, to }) => {
          // jumping to a section on the same page or a query change (the calendar's open event) needs no cross-fade.
          // Skipped once it is ready: skipping earlier rejects `ready`, which Angular logs as an error in dev mode.
          const same = leaf(from).routeConfig === leaf(to).routeConfig;
          const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
          if (same || reduce) transition.ready.then(() => transition.skipTransition(), () => {});
        },
      }),
    ),
  ],
};
