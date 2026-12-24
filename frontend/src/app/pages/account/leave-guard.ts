import { CanDeactivateFn } from '@angular/router';
// a type only: the routes must not pull the page out of its lazy chunk
import type { Account } from './account';

const path = (url: string) => url.split(/[?#]/)[0];

/** leaving /account with the profile not saved asks first; the same page in the other language goes on with what is typed */
export const leaveAccount: CanDeactivateFn<Account> = (page, _route, current, next) =>
  !page || path(next.url) === path(current.url) || page.canLeave(next.url);
