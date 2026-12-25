import { HttpClient } from '@angular/common/http';
import { monthStyle } from '../../core/i18n/dates';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { Auth } from '../../core/auth';
import { ENABLED_LANGS, GUIDE_CATEGORIES, I18n, Page, categorySegment, type GuideCategory } from '../../core/i18n/i18n';
import { INSTANCE } from '../../core/instance';
import { Icon } from '../icon';
import { fold } from '../search';
import { TOOL_TEXTS } from '../../pages/tools/texts';
import { SEARCH_TEXTS } from './texts';
import { pick } from '../../core/i18n/pick';

/** a found thing: what it is called, a short line under it, where it leads (an in-site path with its query) */
export interface Hit {
  title: string;
  detail: string;
  link: string;
}

type Group = 'pages' | 'guides' | 'glossary' | 'commanders' | 'events';

const GROUPS: Group[] = ['pages', 'guides', 'glossary', 'commanders', 'events'];
/** results shown per group */
const PER_GROUP = 6;
/** public pages worth finding by name; the signed-in ones are in load() */
const PAGES: Parameters<I18n['path']>[0][] = ['home', 'about', 'calendar', 'guideHub', 'tools', 'glossary', 'changelog', 'reminders', 'kvk', 'terms', 'privacy'];

interface Source {
  title: string;
  /** also searched, not shown (the full name of a term, the other language) */
  extra?: string;
  detail: string;
  /** the detail says the same for every source of the group – not searched */
  plain?: boolean;
  /** leads to a tool: only for approved players and the superadmin */
  tool?: boolean;
  /** a page of the account menu: found by who has it there (layout/header) */
  who?: 'signed' | 'approved' | 'evaluator' | 'superuser';
  /** where the source leads who may not open the tools ('' = nowhere: not found) */
  open?: string;
  link: string;
}

/** a longer word without its last letter: "jazda" finds "Výbava pre jazdu", "pairs" finds "pair" */
const stem = (word: string) => (word.length < 5 ? word : word.slice(0, -1));

/** how well a source answers the query: 0 = it is called exactly that, 4 = only its text mentions it, 5 = with another
 *  ending; null = not found. Every word has to be there, in any order (like the filter of the guides). */
function rank(source: Source, query: string): number | null {
  const names = [fold(source.title), fold(source.extra ?? '')];
  const text = [...names, source.plain ? '' : fold(source.detail)].join(' ');
  const words = query.split(/\s+/);
  if (!words.every((word) => text.includes(word))) return words.every((word) => text.includes(stem(word))) ? 5 : null;
  if (names.includes(query)) return 0;
  if (names.some((name) => name.startsWith(query))) return 1;
  if (names.some((name) => ` ${name}`.includes(` ${query}`))) return 2;
  return names.some((name) => words.every((word) => name.includes(word))) ? 3 : 4;
}

/**
 * Search the whole website from the header (Gether 3. 11. 2026, idea 9): pages, guides, glossary terms, commanders
 * of our pairs and events, without diacritics. Loaded on its first opening only (a @defer in the header), its data
 * then too; a source whose request fails is left out, the rest still answers. Public data only – no player names.
 */
@Component({
  selector: 'app-site-search',
  imports: [Icon],
  templateUrl: './site-search.html',
  styleUrl: './site-search.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SiteSearch {
  readonly closed = output<void>();

  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  protected readonly i18n = inject(I18n);
  private readonly auth = inject(Auth);
  protected readonly t = computed(() => SEARCH_TEXTS[this.i18n.lang()]);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');
  private readonly results = viewChild<ElementRef<HTMLElement>>('results');

  protected readonly query = signal('');
  private readonly sources = signal<Record<Group, Source[]>>({ pages: [], guides: [], glossary: [], commanders: [], events: [] });
  protected readonly loading = signal(true);
  /** some source did not load: "nothing found" would not be true */
  protected readonly partial = signal(false);

  protected readonly count = computed(() => this.groups().reduce((n, g) => n + g.hits.length, 0));
  protected readonly groups = computed(() => {
    const query = fold(this.query().trim());
    if (query.length < 2) return [];
    const sources = this.sources();
    // the tools are for approved players only (Gether 24. 12. 2026): nobody else finds them here; asked now, not when the
    // search opened – the answer who is signed in can come later
    const user = this.auth.user();
    const tools = !!user?.approved || !!user?.is_superuser;
    return GROUPS.map((group) => ({
      group,
      hits: sources[group]
        .filter((source) => (tools || (!source.tool && source.open !== '')) && this.allowed(source))
        .map((source) => ({ source, rank: rank(source, query) }))
        .filter((hit) => hit.rank !== null)
        .sort((a, b) => a.rank! - b.rank!)
        .slice(0, PER_GROUP)
        .map(({ source }) => (tools || !source.open ? source : { ...source, link: source.open })),
    })).filter((g) => g.hits.length);
  });

  private allowed({ who }: Source): boolean {
    const user = this.auth.user();
    if (!who) return true;
    if (!user) return false;
    if (who === 'evaluator') return this.auth.canEvaluate();
    return who === 'signed' || user.is_superuser || (who === 'approved' && !!user.approved);
  }

  constructor() {
    afterNextRender(() => {
      this.dialog().nativeElement.showModal();
      void this.load();
    });
  }

  private async load(): Promise<void> {
    const lang = this.i18n.lang();
    const cs = lang === 'cs';
    const t = this.i18n.t();
    const pages: Source[] = PAGES.filter((page) => page !== 'changelog' || INSTANCE.news).map((page) => ({
      title: this.pageTitle(page),
      detail: '',
      link: this.i18n.path(page),
      tool: page === 'tools',
    }));
    pages.push(
      ...GUIDE_CATEGORIES.map((key) => ({
        title: t.guides.categories[key].title,
        extra: categorySegment(key),
        detail: t.nav.guides,
        plain: true,
        link: this.i18n.guidePath(key),
      })),
    );
    const nav = t.nav;
    const own: [string, Page, NonNullable<Source['who']>][] = [
      [nav.account, 'account', 'signed'],
      [nav.marches, 'playersMarches', 'approved'],
      [nav.hall, 'hall', 'approved'],
      [nav.violations, 'violations', 'approved'],
      [nav.forum, 'forum', 'signed'],
      [nav.evaluation, 'evaluation', 'evaluator'],
      [nav.players, 'players', 'superuser'],
      [nav.design, 'design', 'superuser'],
    ];
    pages.push(...own.map(([title, page, who]) => ({ title, detail: '', link: this.i18n.path(page as 'account'), who })));
    // the sections a player looks for by name, each with the words players use for it
    const words = SEARCH_TEXTS[lang].sections;
    pages.push(
      { title: t.aboutPage.migration.title, extra: words.migration, detail: '', link: `${this.i18n.path('about')}#migration` },
      { title: t.nav.alliance, extra: words.alliance, detail: '', link: `${this.i18n.path('home')}#alliance` },
      { title: t.nav.community, extra: words.community, detail: '', link: `${this.i18n.path('home')}#community` },
      // the one tool open to everyone: for players who are not in the kingdom yet
      { title: TOOL_TEXTS[lang].items.passports.title, extra: words.passports, detail: '', link: this.i18n.path('passports') },
    );
    pages.push(
      ...[
        { title: t.guides.featured.skins.title, extra: words.skins, detail: '', link: this.i18n.path('skins') },
        { title: TOOL_TEXTS[lang].items.heads.title, extra: words.heads, detail: '', link: this.i18n.path('heads') },
        { title: TOOL_TEXTS[lang].items.gems.title, extra: words.gems, detail: '', link: this.i18n.path('gems') },
        { title: TOOL_TEXTS[lang].items.materials.title, extra: words.materials, detail: '', link: this.i18n.path('materials') },
        { title: TOOL_TEXTS[lang].items.armaments.title, extra: words.armaments, detail: '', link: this.i18n.path('armaments') },
        { title: TOOL_TEXTS[lang].items.ap.title, extra: words.ap, detail: '', link: this.i18n.path('ap') },
        { title: TOOL_TEXTS[lang].items.healing.title, extra: words.healing, detail: '', link: this.i18n.path('healing') },
        { title: TOOL_TEXTS[lang].items.level.title, extra: words.level, detail: '', link: this.i18n.path('level') },
        { title: TOOL_TEXTS[lang].items.crystal.title, extra: words.crystal, detail: '', link: this.i18n.path('crystal') },
        { title: TOOL_TEXTS[lang].items.finder.title, extra: words.finder, detail: '', link: this.i18n.path('finder') },
        { title: TOOL_TEXTS[lang].items.builder.title, extra: words.builder, detail: '', link: this.i18n.path('builder') },
      ].map((source) => ({ ...source, tool: true })),
    );
    this.sources.update((s) => ({ ...s, pages }));
    const tasks: Promise<void>[] = [
      firstValueFrom(this.http.get<GuideRow[]>('/api/guides/')).then((rows) =>
        this.set(
          'guides',
          rows.map((g) => ({
            title: pick(g, 'title', lang),
            // the other language's title finds a guide too (KD 1035: SK on the Czech web and back)
            // – and its address: "cavalry pairs" finds "Páry pre jazdu"
            extra: [lang === 'en' ? '' : cs ? g.title_sk : g.title_cs, g.slug.replaceAll('-', ' ')].join(' '),
            detail: pick(g, 'excerpt', lang),
            link: this.i18n.guidePath(g.category, g.slug),
          })),
        ),
      ),
      import('../../pages/glossary/terms').then(({ TERMS }) =>
        this.set(
          'glossary',
          TERMS.map((term) => ({
            title: (cs && term.termCs) || (lang === 'en' && term.termEn) || term.term,
            extra: term.full ?? '',
            detail: term[lang],
            link: `${this.i18n.path('glossary')}#${term.id}`,
          })),
        ),
      ),
      Promise.all([
        firstValueFrom(this.http.get<CommanderRow[]>('/api/commanders/')),
        import('../../core/hidden-commanders'),
        import('../../core/commander-index'),
      ]).then(([rows, { shownCommander }, { commanderKey }]) =>
        this.set(
          'commanders',
          rows
            .filter((c) => shownCommander(c.name))
            .map((c) => ({
              title: c.name,
              detail: this.t().commanderDetail,
              plain: true,
              // the pair finder is a tool: a visitor gets the first guide with a pair of the commander
              open: c.entries?.[0] ? this.i18n.guidePath(c.entries[0].category, c.entries[0].slug) : '',
              link: `${this.i18n.path('finder')}?commander=${encodeURIComponent(commanderKey(c.name))}`,
            })),
        ),
      ),
      Promise.all([
        Promise.all([import('../../pages/calendar/month'), import('../../core/kingdom-zone')]).then(
          ([{ addDays, dayKey }, { KINGDOM_ZONE }]) => {
            // the longest cycle is 12 weeks and the API answers at most 62 days: the last four weeks and 13 ahead in two
            const today = dayKey(new Date(), KINGDOM_ZONE);
            const days = (from: number, to: number) =>
              firstValueFrom(
                this.http.get<EventsRow>('/api/events/', { params: { from: addDays(today, from), to: addDays(today, to) } }),
              );
            // without the later ones the near events are still found
            return Promise.all([days(-28, 32), days(33, 94).catch((): EventsRow => ({ occurrences: [] }))]);
          },
        ),
        import('../../pages/calendar/deep-link'),
      ]).then(([[near, far], { eventLink }]) => {
        const now = new Date();
        const over = (e: EventRow) => Date.parse(e.end ?? e.start ?? '') <= now.getTime();
        const runs = [...(near.occurrences ?? []), ...(far.occurrences ?? [])];
        // one hit per event: the running or next run; a run that is over (the newest one) is left only for an event
        // with nothing ahead
        const seen = new Set<number>();
        // found by its other name too: the other language of the website, the types of an event (Ark, MGE…)
        const names = new Map<number, Set<string>>();
        for (const e of [...runs, ...(near.irregular ?? [])]) {
          const own = names.get(e.id) ?? new Set<string>();
          for (const row of [e, e.variant]) if (row) for (const l of ENABLED_LANGS) own.add(pick(row, 'name', l));
          names.set(e.id, own);
        }
        const events = [...runs.filter((e) => !over(e)), ...(near.irregular ?? []), ...runs.filter(over).reverse()].filter(
          (e) => !seen.has(e.id) && seen.add(e.id),
        );
        this.set(
          'events',
          events.map((e) => ({
            title: pick(e, 'name', lang),
            extra: [...(names.get(e.id) ?? [])].join(' '),
            detail: e.start ? new Intl.DateTimeFormat(this.i18n.locale(), { day: 'numeric', month: monthStyle(this.i18n.locale()) }).format(new Date(e.start)) : '',
            link: `${this.i18n.path('calendar')}${eventLink(e, now)}`,
          })),
        );
      }),
    ];
    // a source that fails is left out; the others still answer
    const done = await Promise.allSettled(tasks);
    this.partial.set(done.some((task) => task.status === 'rejected'));
    this.loading.set(false);
  }

  private set(group: Group, list: Source[]): void {
    this.sources.update((s) => ({ ...s, [group]: list }));
  }

  private pageTitle(page: Parameters<I18n['path']>[0]): string {
    const t = this.i18n.t();
    const nav = t.nav as Record<string, string>;
    const names: Partial<Record<Page, string>> = {
      home: nav['home'],
      about: nav['about'],
      calendar: nav['calendar'],
      guideHub: nav['guides'],
      tools: nav['tools'],
      glossary: t.glossary.title,
      changelog: t.changelog.title,
      reminders: nav['reminders'],
      kvk: nav['kvk'],
      terms: nav['terms'],
      privacy: nav['privacy'],
    };
    return names[page] ?? page;
  }

  /** arrows move through the results and back to the field; Enter follows the focused link */
  protected key(event: KeyboardEvent): void {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const links = Array.from(this.results()?.nativeElement.querySelectorAll<HTMLAnchorElement>('a') ?? []);
    if (!links.length) return;
    event.preventDefault();
    const at = links.indexOf(document.activeElement as HTMLAnchorElement);
    const next = event.key === 'ArrowDown' ? at + 1 : at - 1;
    if (next < 0) this.dialog().nativeElement.querySelector<HTMLInputElement>('input')?.focus();
    else links[Math.min(next, links.length - 1)].focus();
  }

  protected go(event: MouseEvent, link: string): void {
    // in-site links through the router, so the page does not reload; a new tab keeps the browser's way
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.button !== 0) return;
    event.preventDefault();
    this.dialog().nativeElement.close();
    void this.router.navigateByUrl(link);
  }

  close(): void {
    this.dialog().nativeElement.close();
  }
}

interface GuideRow {
  slug: string;
  category: Parameters<I18n['guidePath']>[0];
  title_sk: string;
  title_cs: string;
  title_en?: string;
  excerpt_sk?: string;
  excerpt_cs?: string;
  excerpt_en?: string;
}

interface CommanderRow {
  name: string;
  entries?: { category: GuideCategory; slug: string }[];
}

interface EventRow {
  id: number;
  name_sk: string;
  name_cs: string;
  name_en?: string;
  start?: string | null;
  end?: string | null;
  variant?: { name_sk: string; name_cs: string; name_en?: string } | null;
}

interface EventsRow {
  occurrences?: EventRow[];
  irregular?: EventRow[];
}
