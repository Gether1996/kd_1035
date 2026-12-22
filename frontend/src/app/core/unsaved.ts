import { DestroyRef, Injectable, effect, inject } from '@angular/core';
import { CanDeactivateFn } from '@angular/router';
import { I18n } from './i18n/i18n';

const path = (url: string) => url.split(/[?#]/)[0];

/**
 * What is typed on the page and not saved yet: a form registers its `dirty`, then leaving the page (the route's guard
 * below), switching a tab of the page (`canLeave()`) and closing the browser tab ask first.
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
      const ask = (e: BeforeUnloadEvent) => {
        e.preventDefault();
        // older Safari asks only with this set
        e.returnValue = true;
      };
      addEventListener('beforeunload', ask);
      onCleanup(() => removeEventListener('beforeunload', ask));
    });
  }

  /** nothing unsaved, or the visitor agrees to drop it */
  canLeave(): boolean {
    return ![...this.forms].some((dirty) => dirty()) || confirm(this.i18n.t().leaveUnsaved);
  }
}

/** a change of the query only stays on the page and does not ask */
export const leaveUnsaved: CanDeactivateFn<unknown> = (_page, _route, current, next) =>
  path(next.url) === path(current.url) || inject(UnsavedWork).canLeave();
