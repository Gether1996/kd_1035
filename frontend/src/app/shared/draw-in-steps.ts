import { Signal, computed, effect, linkedSignal, signal } from '@angular/core';

/**
 * Many cards opened at once ("Rozbaliť všetky", a popular commander) are drawn a few at a time: 60 players with 7
 * marches each are 50 000 elements and froze a phone for 10 seconds. The first ones are there at once, the rest follow
 * while the page answers. `open` = the ids of the opened cards in the order of the list; a change of `fresh` (the
 * filters) starts again with the first ones. Call in an injection context.
 */
export function drawInSteps<T>(
  open: () => readonly T[],
  fresh: () => unknown,
  step = 3,
): { ids: Signal<ReadonlySet<T>>; restart: () => void } {
  const run = signal(0);
  const count = linkedSignal<unknown, number>({ source: () => [run(), fresh()], computation: () => step });
  effect((onCleanup) => {
    const now = count();
    if (now >= open().length) return;
    const timer = setTimeout(() => count.set(now + step), 16);
    onCleanup(() => clearTimeout(timer));
  });
  return {
    ids: computed(() => new Set(open().slice(0, count()))),
    restart: () => run.update((n) => n + 1),
  };
}
