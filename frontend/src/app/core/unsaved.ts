import { DestroyRef, Injectable, effect, inject } from '@angular/core';
import { CanDeactivateFn } from '@angular/router';
import { I18n } from './i18n/i18n';

const path = (url: string) => url.split(/[?#]/)[0];

/** until when the visitor's "yes, drop it" counts: the full load right after it does not ask once more */
let agreed = 0;
export const agreedToLeave = (now = Date.now()) => void (agreed = now + 5000);

function ask(e: BeforeUnloadEvent): void {
  if (Date.now() < agreed) return;
  e.preventDefault();
  // older Safari asks only with this set
  e.returnValue = true;
}

/** asks in the website's words; after a yes the full load that may follow does not ask again */
export function agreeToDrop(question: string): boolean {
  const yes = confirm(question);
  if (yes) agreedToLeave();
  return yes;
}

/** closing or reloading the tab asks in the browser's own words; the returned function ends it */
export function askBeforeUnload(): () => void {
  const listener = (e: BeforeUnloadEvent) => ask(e);
  addEventListener('beforeunload', listener);
  return () => removeEventListener('beforeunload', listener);
}

/**
 * What is typed on the page and not saved yet: a form registers its `dirty`, then leaving the page (the route's guard
 * below), switching a tab of the page and closing the browser tab ask first.
 */
@Injectable({ providedIn: 'root' })
export class UnsavedWork {
  private readonly i18n = inject(I18n);
  private readonly forms = new Set<() => boolean>();

  /** call it in the constructor of the form; it lasts as long as the form */
  watch(dirty: () => boolean): void {
    this.forms.add(dirty);
    inject(DestroyRef).onDestroy(() => this.forms.delete(dirty));
    // effects do not run while prerendering. Only while dirty: a clean page leaves at once (and stays in the back/forward
    // cache). The browser asks in its own words.
    effect((onCleanup) => {
      if (!dirty()) return;
      onCleanup(askBeforeUnload());
    });
  }

  /** nothing unsaved, or the visitor agrees to drop it */
  canLeave(): boolean {
    return ![...this.forms].some((dirty) => dirty()) || agreeToDrop(this.i18n.t().leaveUnsaved);
  }
}

/** what picks the tab: ?tab=, and ?player= of /marches, which opens the players' tab without it */
const tab = (url: string) => {
  const query = new URLSearchParams(url.split('#')[0].split('?')[1]);
  return `${query.get('tab')} ${query.has('player')}`;
};

/**
 * Another page or another tab of the page (its button, a link to the page in the menu, back) asks first; any other change
 * of the query does not. A page with tabs needs `runGuardsAndResolvers: 'paramsOrQueryParamsChange'` in its route.
 */
export const leaveUnsaved: CanDeactivateFn<unknown> = (_page, _route, current, next) =>
  (path(next.url) === path(current.url) && tab(next.url) === tab(current.url)) || inject(UnsavedWork).canLeave();
