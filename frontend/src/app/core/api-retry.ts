import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { retry, throwError, timer } from 'rxjs';

const EVERY_MS = 3000;
/** the web answers up to 16 s sooner than the API after a deploy (measured 23. 12. 2026) */
const TRIES = 12;
/** no connection to the website at all: the visitor should soon learn it */
const TRIES_WITHOUT_ANSWER = 2;

/**
 * A page opened while a deploy replaces the API (502 for some seconds) keeps its placeholder and asks again, instead of
 * "nepodarilo sa načítať" and a header without the account until the next page. Only reading: a save fails at once and
 * the form keeps what was typed.
 */
export const apiRetry: HttpInterceptorFn = (req, next) => {
  if (req.method !== 'GET' || !req.url.startsWith('/api/')) return next(req);
  return next(req).pipe(
    retry({
      delay: (error: unknown, tried) => {
        const status = error instanceof HttpErrorResponse ? error.status : null;
        const tries = status === 502 || status === 503 || status === 504 ? TRIES : status === 0 && navigator.onLine ? TRIES_WITHOUT_ANSWER : 0;
        return tried <= tries ? timer(EVERY_MS) : throwError(() => error);
      },
    }),
  );
};
