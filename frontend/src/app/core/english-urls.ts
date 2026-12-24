import { DefaultUrlSerializer, UrlTree } from '@angular/router';
import { parseUrl } from './i18n/i18n';

/**
 * The query and the #sections of the addresses were Slovak until 24. 12. 2026 (Gether: "prerob ich globálne na eng").
 * Old links live on in Discord messages and bookmarks, so the router reads them as the new ones and writes the new
 * address – the pages know only English values. Only add rows here. The paths themselves are in moved.ts.
 */
const TABS: Record<string, string> = {
  hraci: 'players',
  ucet: 'account',
  upravit: 'edit',
  kanal: 'channel',
  prihlasky: 'signups',
  premenne: 'settings',
  prehlad: 'overview',
  vybava: 'equipment',
  sprava: 'manage',
};
const KEYS: Record<string, string> = { hrac: 'player', vlakno: 'thread', typ: 'type' };
/** per page: the same word can be a section of one page and nothing on another */
const SECTIONS: Record<string, Record<string, string>> = {
  about: { migracia: 'migration' },
  guides: { 'najdi-par': 'pair-finder', 'co-mozem-postavit': 'what-can-i-build' },
  reminders: { budiky: 'alarms' },
  glossary: { migracia: 'migration' },
  account: { meno: 'game-name', hraci: 'players' },
};

export function englishUrl(url: string): string {
  const [, path, query, section] = /^([^?#]*)(?:\?([^#]*))?(?:#(.*))?$/s.exec(url)!;
  if (!query && !section) return url;
  const read = query
    ?.split('&')
    .map((pair) => {
      const [key, ...value] = pair.split('=');
      const tab = key === 'tab' ? own(TABS, value.join('=')) : undefined;
      if (tab) return `tab=${tab}`;
      return [own(KEYS, key) ?? key, ...value].join('=');
    })
    .join('&');
  const page = parseUrl(path).rest.split('/').filter(Boolean)[0] ?? '';
  const place = section && (own(own(SECTIONS, page) ?? {}, section) ?? section);
  return path + (query === undefined ? '' : `?${read}`) + (section === undefined ? '' : `#${place}`);
}

/** only what the table itself holds – "constructor" in an address is no row */
function own<T>(table: Record<string, T>, key: string): T | undefined {
  return Object.hasOwn(table, key) ? table[key] : undefined;
}

export class EnglishUrlSerializer extends DefaultUrlSerializer {
  override parse(url: string): UrlTree {
    return super.parse(englishUrl(url));
  }
}
