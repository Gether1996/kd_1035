import { Signal, linkedSignal } from '@angular/core';

/**
 * true once a right the signed-in player had on this page is gone (the superadmin turned its switch off meanwhile) –
 * the page then says why the tab disappeared; false again when it comes back.
 */
export function lostRight(right: Signal<boolean>, signedIn: () => boolean): Signal<boolean> {
  return linkedSignal<{ has: boolean; user: boolean }, boolean>({
    source: () => ({ has: right(), user: signedIn() }),
    computation: ({ has, user }, before) => user && !has && !!before && (before.source.has || before.value),
  }).asReadonly();
}
