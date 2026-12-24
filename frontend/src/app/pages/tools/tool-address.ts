import { DestroyRef, WritableSignal, inject, linkedSignal } from '@angular/core';
import { NavigationEnd, Router } from '@angular/router';
import { first } from 'rxjs';
import { ENABLED_LANGS, I18n } from '../../core/i18n/i18n';

/** the tap that left the field has to land first, see `save` */
export const SAVE_DELAY_MS = 300;

type Params = Record<string, string | undefined>;

/**
 * Keeps the choice of a tool in the address without losing what the player types meanwhile: a field saved on leaving
 * it changes the address a moment later, and by then the next field may already have its number. So our own address
 * coming back changes nothing, only a foreign one (a shared link) does. Call it where a component injects.
 */
export function toolAddress(inputs: () => Params, params: () => Params) {
  const router = inject(Router);
  const i18n = inject(I18n);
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
    written = key(params());
    void router.navigate([], { queryParams: params(), replaceUrl: true });
  };
  inject(DestroyRef).onDestroy(() => {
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
    /**
     * On `change`, not on every key: Safari allows only 100 address changes in 30 seconds. A moment later, because the
     * view transition of a navigation covers the page until it is skipped (app.config.ts) – Chrome on a phone lost the
     * tap on a button that ended the typing.
     */
    save: (): void => {
      page = here();
      clearTimeout(pending);
      pending = setTimeout(write, SAVE_DELAY_MS);
    },
  };
}

function key(params: Params): string {
  return JSON.stringify(Object.entries(params).filter(([, value]) => value).sort(([a], [b]) => (a < b ? -1 : 1)));
}
