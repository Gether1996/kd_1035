import { HttpErrorResponse } from '@angular/common/http';

/** A delete the server answers with 404 is done too: it was deleted in another tab, on another device. */
export async function gone(request: Promise<unknown>): Promise<void> {
  try {
    await request;
  } catch (error) {
    if (!(error instanceof HttpErrorResponse && error.status === 404)) throw error;
  }
}
