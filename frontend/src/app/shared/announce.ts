import { isPlatformBrowser } from '@angular/common';
import { ChangeDetectionStrategy, Component, PLATFORM_ID, effect, inject, input, signal } from '@angular/core';

/** a pause in typing after which the result is said */
export const ANNOUNCE_DELAY_MS = 1000;

/**
 * One short sentence for screen readers, said once the player stops typing – a live region around a whole result would
 * read all of it after every letter. What the page opened with is not said.
 */
@Component({
  selector: 'app-announce',
  template: `<p class="sr-only" role="status">{{ said() }}</p>`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Announce {
  readonly text = input.required<string>();
  protected readonly said = signal('');

  constructor() {
    if (!isPlatformBrowser(inject(PLATFORM_ID))) return;
    let first = true;
    effect((onCleanup) => {
      const text = this.text();
      if (first) return void (first = false);
      const timer = setTimeout(() => this.said.set(text), ANNOUNCE_DELAY_MS);
      onCleanup(() => clearTimeout(timer));
    });
  }
}
