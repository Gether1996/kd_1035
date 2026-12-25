import { PlatformLocation, isPlatformBrowser } from '@angular/common';
import { DOCUMENT, Injectable, PLATFORM_ID, computed, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { CanActivateChildFn, NavigationEnd, Router } from '@angular/router';
import { filter, map } from 'rxjs';
import { DEFAULT_DICT, DEFAULT_TEXTS, INSTANCE } from '../instance';
import { storageKey } from '../storage';
import { LANGS, Lang, isLang } from './langs';
import type { PackTexts } from './pack-texts';
import type { Dict } from './sk';

export type { Lang } from './langs';
export type Page =
  | 'home'
  | 'about'
  | 'calendar'
  | 'terms'
  | 'privacy'
  | 'account'
  | 'reminders'
  | 'guideHub'
  | 'glossary'
  | 'changelog'
  | 'tools'
  | 'skins'
  | 'heads'
  | 'gems'
  | 'materials'
  | 'armaments'
  | 'ap'
  | 'healing'
  | 'level'
  | 'crystal'
  | 'finder'
  | 'builder'
  | 'passports'
  | 'kvk'
  | 'playersMarches'
  | 'evaluation'
  | 'players'
  | 'violations'
  | 'design'
  | 'forum'
  | 'hall'
  | 'guides'
  | 'guide';
export type GuideCategory = 'commanderi' | 'vybava' | 'eventy' | 'tipy';

export const GUIDE_CATEGORIES: GuideCategory[] = ['commanderi', 'vybava', 'eventy', 'tipy'];
/** A category in the address – English, whatever it is called in the database (Gether 24. 12. 2026); the backend has
 * the same table (guides/models.py). */
const CATEGORY_SEGMENTS: Record<GuideCategory, string> = { commanderi: 'commanders', vybava: 'equipment', eventy: 'events', tipy: 'tips' };
export const categorySegment = (category: string): string => CATEGORY_SEGMENTS[category as GuideCategory] ?? category;
export const categoryOfSegment = (segment: string): GuideCategory | null =>
  GUIDE_CATEGORIES.find((category) => CATEGORY_SEGMENTS[category] === segment) ?? null;

/** The languages of this website (instances/<id>/site.json): the default one at the root, the others under a prefix. */
export const ENABLED_LANGS: readonly Lang[] = INSTANCE.langs;
export const DEFAULT_LANG: Lang = INSTANCE.defaultLang;
/** The languages that live under a prefix (/cz, /en…), with that prefix's segment. */
export const PREFIXED_LANGS = ENABLED_LANGS.filter((lang) => lang !== DEFAULT_LANG).map((lang) => ({
  lang,
  segment: LANGS[lang].segment,
}));

/** "" for the default language, "/cz" for Czech on KD 1035 – each language has its own indexable URLs, same slugs. */
export function prefixOf(lang: Lang): string {
  return lang === DEFAULT_LANG ? '' : `/${LANGS[lang].segment}`;
}

const STORAGE_KEY = storageKey('lang');
/** Pages with one fixed address (without the language prefix) – parseUrl() and path() both read it. */
const FIXED_PATHS = {
  home: '',
  about: '/about',
  calendar: '/calendar',
  terms: '/terms',
  privacy: '/privacy',
  account: '/account',
  reminders: '/reminders',
  guideHub: '/guides',
  glossary: '/glossary',
  changelog: '/news',
  tools: '/tools',
  skins: '/tools/skins',
  heads: '/tools/heads',
  gems: '/tools/gems',
  materials: '/tools/materials',
  armaments: '/tools/armaments',
  ap: '/tools/action-points',
  healing: '/tools/healing',
  level: '/tools/commander-level',
  crystal: '/tools/crystal-tech',
  finder: '/tools/pair-finder',
  builder: '/tools/what-can-i-build',
  passports: '/tools/migration',
  kvk: '/kvk',
  playersMarches: '/marches',
  evaluation: '/evaluation',
  players: '/players',
  violations: '/violations',
  design: '/design',
  forum: '/forum',
  hall: '/hall-of-fame',
} satisfies Partial<Record<Page, string>>;
type FixedPage = keyof typeof FIXED_PATHS;

export interface ParsedUrl {
  lang: Lang;
  page: Page;
  /** path without the language prefix, e.g. "/guides/equipment" ("" for home) */
  rest: string;
}

export function parseUrl(url: string): ParsedUrl {
  const path = url.split(/[?#]/)[0].replace(/\/+$/, '');
  const prefixed = PREFIXED_LANGS.find(({ segment }) => path === `/${segment}` || path.startsWith(`/${segment}/`));
  const lang: Lang = prefixed?.lang ?? DEFAULT_LANG;
  const rest = path.slice(prefixOf(lang).length);
  const fixed = (Object.keys(FIXED_PATHS) as FixedPage[]).find((page) => FIXED_PATHS[page] === rest);
  const page: Page =
    fixed ?? (/^\/guides\/[^/]+$/.test(rest) ? 'guides' : /^\/guides\/[^/]+\/[^/]+$/.test(rest) ? 'guide' : 'home');
  return { lang, page, rest };
}

// ------------------------------------------------------------------------------------------------ dictionaries
// Only the default language's dictionary is in the initial bundle (core/instance.ts); the others load when a page in
// that language opens – before the first render (provideAppInitializer → I18n.ready) or before the router shows it
// (langReady). The initial bundle has a budget (angular.json) and each dictionary weighs ~60 kB.
// sk.ts, cs.ts and en.ts are true of any kingdom; what is said about one kingdom only (KD 1035: the only Czech-Slovak
// one) is in its pack, instances/<id>/texts.json, and lies over them (./pack/*.ts, written by scripts/instance.mjs).
const LOADERS: Record<Lang, () => Promise<{ dict: Dict; texts: PackTexts }>> = {
  sk: () => import('./pack/sk'),
  cs: () => import('./pack/cs'),
  en: () => import('./pack/en'),
};
const dicts: Partial<Record<Lang, Dict>> = { [DEFAULT_LANG]: withKingdom(withOverrides(DEFAULT_DICT, DEFAULT_TEXTS)) };
const pending: Partial<Record<Lang, Promise<Dict>>> = {};
/** bumped when a dictionary arrives, so I18n.t() recomputes */
const loaded = signal(0);

export function dictLoaded(lang: Lang): boolean {
  return !!dicts[lang];
}

export function loadDict(lang: Lang): Promise<Dict> {
  const ready = dicts[lang];
  if (ready) return Promise.resolve(ready);
  return (pending[lang] ??= LOADERS[lang]().then(({ dict, texts }) => {
    dicts[lang] = withKingdom(withOverrides(dict, texts));
    loaded.update((n) => n + 1);
    return dicts[lang];
  }));
}

/** Route guard of every language: the page renders only once its dictionary is there (the language switch). */
export const langReady: CanActivateChildFn = (_route, state) => {
  const { lang } = parseUrl(state.url);
  return dictLoaded(lang) || loadDict(lang).then(() => true);
};

/** The pack's own texts over the dictionary; a list is replaced whole, or only its items named by their index. */
export function withOverrides<T>(texts: T, overrides: unknown): T {
  if (overrides === undefined) return texts;
  if (typeof overrides !== 'object' || overrides === null || Array.isArray(overrides)) return overrides as T;
  const out = (Array.isArray(texts) ? [...texts] : { ...texts }) as Record<string, unknown>;
  for (const [key, value] of Object.entries(overrides)) out[key] = withOverrides(out[key], value);
  return out as T;
}

/** "{kd}" in a dictionary → the kingdom's number, "{id}" → its pack's id (no number is written in the texts). */
function withKingdom(dict: Dict): Dict {
  const source = JSON.stringify(dict, (_key, value) => (typeof value === 'function' ? String(value) : value));
  return source.includes('{kd}') ? fill(dict) : dict;
}

function fill<T>(value: T): T {
  if (typeof value === 'string') return value.replaceAll('{kd}', INSTANCE.kd).replaceAll('{id}', INSTANCE.id) as T;
  if (typeof value === 'function') return ((...args: unknown[]) => fill(value(...args))) as T;
  if (Array.isArray(value)) return value.map(fill) as T;
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, fill(item)])) as T;
  }
  return value;
}

/** Language comes from the URL. Templates read `i18n.t().section.key`. */
@Injectable({ providedIn: 'root' })
export class I18n {
  private readonly router = inject(Router);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly location = inject(PlatformLocation);
  private readonly url = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map((e) => e.urlAfterRedirects),
    ),
    // before the first navigation ends, read the address directly (keeps hydration consistent)
    { initialValue: this.location.pathname },
  );
  private readonly route = computed(() => parseUrl(this.url()));

  readonly lang = computed(() => this.route().lang);
  readonly page = computed(() => this.route().page);
  readonly t = computed(() => {
    loaded();
    return dicts[this.lang()] ?? dicts[DEFAULT_LANG]!;
  });
  readonly locale = computed(() => LANGS[this.lang()].locale);
  /** more than one language → the switch in the header, hreflang alternates */
  readonly multilingual = ENABLED_LANGS.length > 1;

  constructor() {
    const doc = inject(DOCUMENT);
    effect(() => {
      doc.documentElement.lang = this.lang();
    });
  }

  /** The dictionary of the address the page opened with – awaited before the first render (app.config.ts). */
  ready(): Promise<unknown> {
    return loadDict(parseUrl(this.location.pathname).lang);
  }

  /** A language this website shows (a profile may still name another one). */
  enabled(lang: string | null | undefined): lang is Lang {
    return isLang(lang) && ENABLED_LANGS.includes(lang);
  }

  /** URL of a fixed page in `lang` (current language by default). */
  path(page: FixedPage, lang: Lang = this.lang()): string {
    return prefixOf(lang) + FIXED_PATHS[page] || '/';
  }

  /** URL of a guide category list (`category` as the database has it), or of one guide when `slug` is given. */
  guidePath(category: string, slug?: string, lang: Lang = this.lang()): string {
    return `${prefixOf(lang)}/guides/${categorySegment(category)}${slug ? `/${slug}` : ''}`;
  }

  /**
   * The page currently shown, in `lang` – used by the language switch and hreflang links.
   * Path only, on purpose: canonical, hreflang and the login `next` must never carry a query.
   * Callers that keep a shared link's parameters add them themselves (language switch, preferred-language redirect).
   */
  switchPath(lang: Lang): string {
    return prefixOf(lang) + this.route().rest || '/';
  }

  /** a path of this website with its query and #section, in `lang` */
  inLang(url: string, lang: Lang): string {
    const end = url.search(/[?#]/);
    const path = end < 0 ? url : url.slice(0, end);
    return (prefixOf(lang) + parseUrl(path).rest || '/') + url.slice(path.length);
  }

  /** Stores an explicit choice made with the language switch. */
  remember(lang: Lang): void {
    if (!this.isBrowser) return;
    try {
      localStorage.setItem(STORAGE_KEY, lang);
    } catch {
      // storage blocked (private mode) – the choice just isn't remembered
    }
  }

  /** Explicit choice from an earlier visit, otherwise the browser's language when it lives under a prefix (on KD 1035:
   * Czech for a Czech browser). The first of the browser's languages this website has decides – a Slovak browser lists
   * Czech too, right after Slovak. */
  preferred(): Lang | null {
    if (!this.isBrowser || !this.multilingual) return null;
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (this.enabled(saved)) return saved;
    } catch {
      // ignore
    }
    const browser = (navigator.languages ?? []).map((l) => l.toLowerCase());
    const own = browser.map((l) => ENABLED_LANGS.find((lang) => l === lang || l.startsWith(`${lang}-`))).find((lang) => !!lang);
    return PREFIXED_LANGS.find(({ lang }) => lang === own)?.lang ?? null;
  }
}
