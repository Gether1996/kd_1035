import { INSTANCE } from './instance';

/** Key in the browser's storage: "kd1035.lang" – every kingdom has its own (the privacy page names them as {id}.…). */
export function storageKey(name: string): string {
  return `${INSTANCE.id}.${name}`;
}
