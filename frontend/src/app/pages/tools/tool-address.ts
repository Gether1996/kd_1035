import { Location } from '@angular/common';
import { DestroyRef, WritableSignal, inject, linkedSignal } from '@angular/core';
import { NavigationEnd, NavigationStart, Router } from '@angular/router';
import { filter, first } from 'rxjs';
import { ENABLED_LANGS, I18n } from '../../core/i18n/i18n';

/** the tap that left the field has to land first, see `save` */
export const SAVE_DELAY_MS = 300;
/** a pause in typing: a reload with the cursor still in the field keeps the number too */
export const TYPED_DELAY_MS = 1000;

type Params = Record<string, string | undefined>;

/**
 * Keeps the choice of a tool in the address without losing what the player types meanwhile: a field saved on leaving
 * it changes the address a moment later, and by then the next field may already have its number. So our own address
 * coming back changes nothing, only a foreign one (a shared link) does. Call it where a component injects.
 */
export function toolAddress(inputs: () => Params, params: () => Params) {
  const router = inject(Router);
  const i18n = inject(I18n);
  const location = inject(Location);
  /** the page without its language; the router knows it only after the navigation, so not before `save` */
  const here = () => i18n.switchPath(ENABLED_LANGS[0]);
  let page = '';
  /** the address we wrote and are still on */
  let written: string | null = null;
  let pending: ReturnType<typeof setTimeout> | undefined;
  const write = () => {
    // a page the player has just opened may still be loading its code: writing now would cancel it
    if (router.currentNavigation()) return void (pending = setTimeout(write, SAVE_DELAY_MS));
    pending = undefined;
    if (key(params()) === key(inputs())) return;
    written = key(params());
    void router.navigate([], { queryParams: params(), replaceUrl: true });
  };
  const later = (delay: number) => {
    page = here();
    clearTimeout(pending);
    pending = setTimeout(write, delay);
  };
  // a link tapped right from the field: the page being left still gets its address, "back" returns to what was typed.
  // Not on back/forward, the browser is on the other page by then.
  const leaving = router.events
    .pipe(filter((event) => event instanceof NavigationStart && event.navigationTrigger === 'imperative'))
    .subscribe(() => {
      if (!pending || here() !== page) return;
      const url = router.serializeUrl(router.createUrlTree([], { queryParams: params() }));
      location.replaceState(url, '', location.getState());
    });
  inject(DestroyRef).onDestroy(() => {
    leaving.unsubscribe();
    if (!pending) return;
    clearTimeout(pending);
    // left before it was saved: the other language of this tool takes the choice over, any other page has its own address
    const queryParams = params();
    router.events.pipe(first((event) => event instanceof NavigationEnd)).subscribe(() => {
      if (here() === page) void router.navigate([], { queryParams, replaceUrl: true });
    });
  });
  return {
    /** a signal with the value read from the address */
    linked: <T>(read: () => T): WritableSignal<T> =>
      linkedSignal<{ address: string; value: T }, T>({
        source: () => ({ address: key(inputs()), value: read() }),
        computation: ({ address, value }, previous) => {
          if (previous && address === written) return previous.value;
          written = null; // a foreign address: ours is no longer the one shown, going back to it counts again
          return value;
        },
      }),
    /** while typing */
    typed: (): void => later(TYPED_DELAY_MS),
    /**
     * On `change`, not on every key: Safari allows only 100 address changes in 30 seconds. A moment later, because the
     * view transition of a navigation covers the page until it is skipped (app.config.ts) – Chrome on a phone lost the
     * tap on a button that ended the typing.
     */
    save: (): void => later(SAVE_DELAY_MS),
  };
}

function key(params: Params): string {
  return JSON.stringify(Object.entries(params).filter(([, value]) => value).sort(([a], [b]) => (a < b ? -1 : 1)));
}
