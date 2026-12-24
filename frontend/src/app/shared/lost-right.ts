import { Signal, linkedSignal } from '@angular/core';
import { Player } from '../core/auth';

/** who is signed in, to tell one player from another */
export const userKey = (user: Player | null): string | null => user && (user.discord_id ?? user.name);

/**
 * true once a right the signed-in player had on this page is gone (the superadmin turned its switch off meanwhile) –
 * the page then says why the tab disappeared; false again when it comes back, and for another player signed in instead.
 */
export function lostRight(right: Signal<boolean>, who: () => string | null): Signal<boolean> {
  return linkedSignal<{ has: boolean; user: string | null }, boolean>({
    source: () => ({ has: right(), user: who() }),
    computation: ({ has, user }, before) =>
      !!user && !has && before?.source.user === user && (before.source.has || before.value),
  }).asReadonly();
}
