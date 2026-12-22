import { Directive, ElementRef, EnvironmentInjector, OnDestroy, afterNextRender, inject, input } from '@angular/core';

/** nothing has the focus: the element that had it left the page */
const lost = () => !document.activeElement || document.activeElement === document.body;

/**
 * After the next render, when the focus fell off the page: the first of these that takes it gets it. The injector is
 * the environment's: the component may be gone when the answer of a request comes.
 */
export function focusWhenLost(injector: EnvironmentInjector, find: () => (HTMLElement | null | undefined)[]): void {
  afterNextRender(
    {
      // after `write`: what was just opened (KeepFocus) goes first, a question closed by it does not call back
      mixedReadWrite: () => {
        if (!lost()) return;
        for (const element of find()) {
          element?.focus();
          if (element && document.activeElement === element) return;
        }
      },
    },
    { injector },
  );
}

/**
 * On something that replaces the button just pressed – a form in place of a card, "Naozaj zmazať?" in place of the
 * bin. The button leaves the page and the focus with it: a keyboard or a screen reader starts again from the top.
 * Here the focus goes on to what came instead and, once that is gone, back to the button.
 */
@Directive({ selector: '[appKeepFocus]' })
export class KeepFocus implements OnDestroy {
  /** what gets the focus when shown: this element or one inside; '' = nothing (it was not opened by a button) */
  readonly appKeepFocus = input.required<string>();
  /** where the focus goes back, looked up in the parent element; the first one that is there and enabled */
  readonly focusBack = input<string[]>(['button:not(:disabled)']);

  private readonly injector = inject(EnvironmentInjector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private parent: HTMLElement | null = null;

  constructor() {
    afterNextRender({
      write: () => {
        this.parent = this.host.parentElement;
        const selector = this.appKeepFocus();
        if (!selector || !lost()) return;
        (this.host.matches(selector) ? this.host : this.host.querySelector<HTMLElement>(selector))?.focus();
      },
    });
  }

  ngOnDestroy(): void {
    const parent = this.parent;
    if (!parent) return;
    const back = this.focusBack();
    focusWhenLost(this.injector, () => (parent.isConnected ? back.map((s) => parent.querySelector<HTMLElement>(s)) : []));
  }
}
