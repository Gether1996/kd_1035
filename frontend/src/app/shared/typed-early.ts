import { DOCUMENT, inject } from '@angular/core';

/**
 * What the visitor typed into a prerendered field (or chose in a select) before Angular took the page over; '' in the
 * prerender and when the page is opened by a link inside the website. Hydration writes the component's empty value into the field first
 * and only then replays the `input` event, so without this the text is gone (seen on a busy iPhone).
 * Returns a function for a linkedSignal: it reads the field at the signal's first read, which is right before that
 * write (the component is created some milliseconds earlier, enough to lose a letter), and gives '' ever after.
 * `initial` = what the prerendered page already has in the field: nobody chose that, so it is '' as well.
 */
export function typedEarly(id: string, initial = ''): () => string {
  const doc = inject(DOCUMENT);
  let read = false;
  return () => {
    if (read) return '';
    read = true;
    const value = (doc.getElementById(id) as HTMLInputElement | HTMLSelectElement | null)?.value ?? '';
    return value === initial ? '' : value;
  };
}
