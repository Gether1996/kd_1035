import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { Injector, inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { Auth } from './auth';

/** A refused request (403) of a signed-in player may mean the session ended meanwhile (signed out in another tab,
 * expired): Auth asks the server and the page says so – the forms only know that the save failed. */
export const sessionWatch: HttpInterceptorFn = (req, next) => {
  const injector = inject(Injector);
  return next(req).pipe(
    catchError((error: unknown) => {
      // not injected before: Auth itself needs HttpClient
      if (error instanceof HttpErrorResponse && error.status === 403 && !(req.url === '/api/auth/me/' && req.method === 'GET'))
        injector.get(Auth).checkSession();
      return throwError(() => error);
    }),
  );
};
