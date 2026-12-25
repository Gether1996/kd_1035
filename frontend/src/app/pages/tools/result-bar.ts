import { isPlatformBrowser } from '@angular/common';
import { ChangeDetectionStrategy, Component, DOCUMENT, PLATFORM_ID, afterRenderEffect, inject, input, signal } from '@angular/core';
import { Scroll } from '../../core/scroll';
import { Announce } from '../../shared/announce';
import { CountFields } from '../../shared/count-field';
import { Icon } from '../../shared/icon';

/**
 * On a phone the result of a tool is below its form – changing a field would show nothing. While the result is still
 * below the screen, this bar at the bottom says it in one line; a tap goes down to the whole of it. Wider screens have
 * the result next to the form. `above`: the same while the result is over the screen. Without a `value` (nothing to
 * count yet) there is no bar, nor while a field is marked as unread – the result would be without it.
 */
@Component({
  selector: 'app-result-bar',
  imports: [Announce, Icon],
  template: `
    @if (announce() !== null) {
      <app-announce [text]="fields?.anyUnread() ? '' : announce()!" />
    }
    @if (below() && !fields?.anyUnread() && value(); as text) {
      <button type="button" class="result-bar" (click)="show()">
        <span class="result-bar__title">{{ title() }}</span>
        <strong class="result-bar__value">{{ text }}</strong>
        <svg [appIcon]="up() ? 'chevron-up' : 'chevron-down'"></svg>
      </button>
    }
  `,
  styleUrl: './result-bar.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ResultBar {
  /** id of the heading of the result */
  readonly for = input.required<string>();
  readonly title = input.required<string>();
  readonly value = input.required<string | null>();

  /** said to screen readers, for a result that is no live region itself; empty = nothing to say now */
  readonly announce = input<string | null>(null);
  /** also while the result is above the screen – for a long list under it */
  readonly above = input(false);

  private readonly doc = inject(DOCUMENT);
  private readonly scroll = inject(Scroll);
  protected readonly fields = inject(CountFields, { optional: true });
  protected readonly below = signal(false);
  protected readonly up = signal(false);

  constructor() {
    if (!isPlatformBrowser(inject(PLATFORM_ID)) || typeof IntersectionObserver === 'undefined') return;
    afterRenderEffect((onCleanup) => {
      const heading = this.doc.getElementById(this.for());
      if (!heading) return;
      // the number is under its heading: seen once the heading is this far above the bottom edge
      const observer = new IntersectionObserver(
        (entries) => {
          const last = entries[entries.length - 1];
          this.below.set(!last.isIntersecting);
          this.up.set(this.above() && last.boundingClientRect.top < 0);
        },
        // everything above counts as seen: a jump from above the result to below it changes the state too
        { rootMargin: `${this.above() ? 0 : 100000}px 0px -110px 0px` },
      );
      observer.observe(heading);
      onCleanup(() => observer.disconnect());
    });
  }

  /** The focus goes along: the button disappears once the result is on the screen. */
  protected show(): void {
    const heading = this.doc.getElementById(this.for());
    if (!heading) return;
    heading.tabIndex = -1;
    heading.focus({ preventScroll: true });
    (heading.closest('[data-result], section') ?? heading).scrollIntoView({ block: 'start', behavior: this.scroll.reducedMotion ? 'auto' : 'smooth' });
  }
}
