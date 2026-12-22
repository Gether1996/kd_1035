import type { Dict } from './sk';

type Over<T> = T extends string | ((...args: never[]) => unknown)
  ? T
  : T extends readonly (infer Item)[]
    ? T | { [index: number]: Over<Item> }
    : { [K in keyof T]?: Over<T[K]> };

/** Some texts of the dictionary (instances/<id>/texts.json) – a key the dictionary does not have fails the build. */
export type PackTexts = Over<Dict>;
