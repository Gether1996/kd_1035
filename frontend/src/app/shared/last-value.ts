import { HttpErrorResponse, HttpResourceRef } from '@angular/common/http';
import { Signal, linkedSignal } from '@angular/core';

/**
 * What a resource loaded last, also while it loads again and when that fails for want of a signal (its own value is gone
 * then). Dropped when nothing is asked for any more or the server refuses (401, 403, 404).
 */
export function lastValue<T>(resource: HttpResourceRef<T | undefined>): Signal<T | undefined> {
  return linkedSignal<{ value: T | undefined; keep: boolean }, T | undefined>({
    source: () => {
      if (resource.hasValue()) return { value: resource.value(), keep: false };
      const error = resource.error();
      const refused = error instanceof HttpErrorResponse && error.status >= 400 && error.status < 500 && error.status !== 429;
      return { value: undefined, keep: resource.status() !== 'idle' && !refused };
    },
    computation: ({ value, keep }, previous) => (keep ? previous?.value : value),
  }).asReadonly();
}
