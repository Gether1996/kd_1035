import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { retry, tap, throwError, timer } from 'rxjs';

const EVERY_MS = 3000;
/** the web answers up to 16 s sooner than the API after a deploy (measured 23. 12. 2026); a slow server is not asked
 * for longer either */
const DOWN_MS = 36_000;
/** no connection to the website at all: the visitor should soon learn it */
const OFFLINE_MS = 6000;

/**
 * A page opened while a deploy replaces the API (502 for some seconds) keeps its placeholder and asks again, instead of
 * "nepodarilo sa načítať" and a header without the account until the next page. Only reading: a save fails at once and
 * the form keeps what was typed.
 */
export const apiRetry: HttpInterceptorFn = (req, next) => {
  if (req.method !== 'GET' || !req.url.startsWith('/api/')) return next(req);
  let since = 0;
  return next(req).pipe(
    tap({ subscribe: () => (since ||= Date.now()) }),
    retry({
      delay: (error: unknown) => {
        const status = error instanceof HttpErrorResponse ? error.status : null;
        const most = status === 502 || status === 503 || status === 504 ? DOWN_MS : status === 0 && navigator.onLine ? OFFLINE_MS : 0;
        return Date.now() - since < most ? timer(EVERY_MS) : throwError(() => error);
      },
    }),
  );
};
