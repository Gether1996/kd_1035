import { Signal, effect, linkedSignal } from '@angular/core';

/**
 * Many cards opened at once ("Rozbaliť všetky", a popular commander) are drawn a few at a time: 60 players with 7
 * marches each are 50 000 elements and froze a phone for 10 seconds. The first ones are there at once, the rest follow
 * while the page answers. `open` = the ids of the opened cards in the order of the list. Call in an injection context.
 *
 * `drawn`: the cards to draw. A card once drawn stays drawn as long as it is open and in the list – what the visitor
 * opened inside is not lost.
 * `settled`: those drawn a step earlier, so the browser knows their real height – only these may be skipped off the
 * screen (`content-visibility: auto`). Skipped from the start they had a guessed height and Back in the browser landed
 * on another player.
 */
export function drawInSteps<T>(
  open: () => readonly T[],
  step = 3,
): { drawn: Signal<ReadonlySet<T>>; settled: Signal<ReadonlySet<T>> } {
  const more = (ids: readonly T[], drawn: ReadonlySet<T>) =>
    new Set([...drawn, ...ids.filter((id) => !drawn.has(id)).slice(0, step)]);
  const drawn = linkedSignal<readonly T[], ReadonlySet<T>>({
    source: open,
    computation: (ids, before) => more(ids, new Set(ids.filter((id) => before?.value.has(id)))),
  });
  const settled = linkedSignal<ReadonlySet<T>, ReadonlySet<T>>({
    source: drawn,
    computation: (now, before) => new Set([...now].filter((id) => before?.source.has(id))),
  });
  effect((onCleanup) => {
    if (drawn().size >= open().length) return;
    const timer = setTimeout(() => drawn.update((now) => more(open(), now)), 16);
    onCleanup(() => clearTimeout(timer));
  });
  return { drawn: drawn.asReadonly(), settled: settled.asReadonly() };
}
