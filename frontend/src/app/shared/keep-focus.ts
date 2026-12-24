import { Directive, ElementRef, EnvironmentInjector, Injector, OnDestroy, afterNextRender, inject, input } from '@angular/core';

/** nothing has the focus: the element that had it left the page */
const lost = () => !document.activeElement || document.activeElement === document.body;

/**
 * After the next render, when the focus fell off the page: the first of these that takes it gets it. The injector is
 * the environment's: the component may be gone when the answer of a request comes.
 */
export function focusWhenLost(
  injector: EnvironmentInjector,
  find: () => (HTMLElement | null | undefined)[],
  options?: FocusOptions,
): void {
  afterNextRender(
    {
      // after `write`: what was just opened (KeepFocus) goes first, a question closed by it does not call back
      mixedReadWrite: () => {
        if (!lost()) return;
        for (const element of find()) {
          element?.focus(options);
          if (element && document.activeElement === element) return;
        }
      },
    },
    { injector },
  );
}

/**
 * A row deleted with its own button: afterwards on to the same button of the row now in its place, else to the first of
 * `rest`. Called before the row goes; what it returns, once it is gone. A pointer in Safari does not focus the button –
 * then nothing moves.
 */
export function nextInPlace(injector: EnvironmentInjector, selector: string, ...rest: string[]): () => void {
  const index = Array.from(document.querySelectorAll(selector)).indexOf(document.activeElement!);
  return () => {
    if (index < 0) return;
    focusWhenLost(injector, () => {
      const now = document.querySelectorAll<HTMLElement>(selector);
      return [now[Math.min(index, now.length - 1)], ...rest.map((s) => document.querySelector<HTMLElement>(s))];
    });
  };
}

/** the focus into the middle of the screen: Safari leaves a field it scrolled to under the fixed header */
export function toField(field: HTMLElement, around = field): void {
  field.focus({ preventScroll: true });
  around.scrollIntoView?.({ block: 'center' });
}

/**
 * A form refused: on to its first wrong field, which can be far above the button on a phone. A field gets the focus; a
 * group of buttons (.is-invalid) its first button.
 */
export function showInvalid(injector: Injector, host: HTMLElement): void {
  afterNextRender(
    () => {
      const wrong = host.querySelector<HTMLElement>('[aria-invalid="true"], .is-invalid');
      if (!wrong) return;
      const field = wrong.matches('input, select, textarea, button') ? wrong : (wrong.querySelector<HTMLElement>('[aria-invalid="true"]') ?? wrong.querySelector<HTMLElement>('input, select, textarea, button'));
      if (field) toField(field, wrong);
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
