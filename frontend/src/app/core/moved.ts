import { inject } from '@angular/core';
import { CanActivateFn, RedirectCommand, Router } from '@angular/router';
import { parseUrl, prefixOf } from './i18n/i18n';

/**
 * The addresses of the pages were Slovak until 24. 12. 2026 (Gether: "prerob ich globálne na eng"). Old links live on in
 * Discord messages, in the guides' own texts and in search engines: nginx answers them with a 301
 * (frontend/nginx/default.conf.template, the same table), this guard moves a click inside the app.
 */
const MOVED: Record<string, string> = {
  'o-nas': 'about',
  kalendar: 'calendar',
  podmienky: 'terms',
  'ochrana-udajov': 'privacy',
  ucet: 'account',
  pripomienky: 'reminders',
  navody: 'guides',
  slovnik: 'glossary',
  novinky: 'news',
  nastroje: 'tools',
  marche: 'marches',
  vyhodnocovanie: 'evaluation',
  hraci: 'players',
  priestupky: 'violations',
  dizajn: 'design',
  'sien-slavy': 'hall-of-fame',
};
/** the second part of an address, under its old first part */
const MOVED_UNDER: Record<string, Record<string, string>> = {
  navody: { commanderi: 'commanders', vybava: 'equipment', eventy: 'events', tipy: 'tips' },
  nastroje: { skiny: 'skins', hlavy: 'heads', materialy: 'materials', armamenty: 'armaments', 'akcne-body': 'action-points', par: 'pair-finder', 'co-mozem-postavit': 'what-can-i-build', migracia: 'migration' },
};

/** the new address of an old one, with its language, query and #section; null = not an old address */
export function movedUrl(url: string): string | null {
  const end = url.search(/[?#]/);
  const tail = end < 0 ? '' : url.slice(end);
  const { lang, rest } = parseUrl(url);
  const [first, second, ...more] = rest.split('/').filter(Boolean);
  // own keys only: /constructor is no old address
  if (!first || !Object.hasOwn(MOVED, first)) return null;
  const renamed = MOVED_UNDER[first] ?? {};
  const under = second === undefined ? [] : [Object.hasOwn(renamed, second) ? renamed[second] : second, ...more];
  return [prefixOf(lang), MOVED[first], ...under].join('/') + tail;
}

/** on the route of unknown addresses: an old address goes to its new one instead of the 404 page */
export const movedPage: CanActivateFn = (_route, state) => {
  const to = movedUrl(state.url);
  return to ? new RedirectCommand(inject(Router).parseUrl(to), { replaceUrl: true }) : true;
};
