import { Signal, WritableSignal, effect, linkedSignal, untracked } from '@angular/core';

/** The part of an httpResource read here */
interface Answers<T> {
  hasValue(): boolean;
  value(): T;
}

/**
 * The last answer of a resource: asked again on the return to the tab (reloadOnReturn), often before the phone has a
 * signal, a failed one keeps what is shown – and what is being typed under it. In an injection context.
 */
export function lastAnswer<T>(resource: Answers<T | undefined>): Signal<T | undefined> {
  const last = linkedSignal<T | undefined, T | undefined>({
    source: () => (resource.hasValue() ? resource.value() : undefined),
    computation: (now, before) => now ?? before?.value,
  });
  // read as it comes: a signal nobody has read yet (the reminders before a dialog opens) would remember nothing
  effect(() => void last());
  return last;
}

/**
 * Around a save: the click that came back to the window also asked again (reloadOnReturn), and that answer is older than
 * what is saved now – it is dropped, or it would put the old state back on the page. Setting the value cancels it.
 */
export function dropReload<T>(resource: { isLoading(): boolean; hasValue(): boolean; value: WritableSignal<T> }): void {
  untracked(() => {
    if (resource.isLoading() && resource.hasValue()) resource.value.set(resource.value());
  });
}
