import { isPlatformBrowser } from '@angular/common';
import { httpResource } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  EnvironmentInjector,
  PLATFORM_ID,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  signal,
  untracked,
  viewChild,
  ViewContainerRef,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { SiteUpdate } from '../../core/site-update';
import { MarchNotices } from '../../shared/march-notices';
import { Auth } from '../../core/auth';
import { I18n } from '../../core/i18n/i18n';
import { monthStyle } from '../../core/i18n/dates';
import { KINGDOM_ZONE, otherYear, zoneName } from '../../core/kingdom-zone';
import { MARCH_KINDS, March, MarchKind, marchHasProblem } from '../../core/kvk-api';
import { MarchCommander, MarchesApi, PlayerMarches, marchCommandersUrl } from '../../core/marches-api';
import { Seo } from '../../core/seo';
import { CommanderFilter, marchCommanders } from '../../shared/commander-filter';
import { drawInSteps } from '../../shared/draw-in-steps';
import { Icon } from '../../shared/icon';
import { focusWhenLost } from '../../shared/keep-focus';
import { MarchBuild } from '../../shared/march-build';
import { PageHeader } from '../../shared/page-header';
import { PendingApproval } from '../../shared/pending-approval';
import { reloadOnReturn } from '../../shared/reload-on-return';
import { fold } from '../../shared/search';
import { Marches } from '../account/marches';
import { AccountOverview } from './account-overview';

type Sort = 'updated' | 'count' | 'name' | 'problems';

/**
 * /marches – two tabs (Gether 11. 10. 2026): "Prehľad marchov" = the player's own marches (the Marches component; Gether
 * 12. 10. 2026: "Moje marche" merged into it) – the plain address since 27. 10. 2026 (Gether: "prázdne /marches mi dá
 * moje marche"; the old ?tab=overview and ?tab=moje lead there too), "Marche hráčov" (?tab=players, and a link to one
 * player with ?player=) = the marches of the players who made them public ("aby to mali ako motiváciu"; R4 and the
 * superuser see every player's). Both
 * show each march as a card with its equipment and armaments (MarchBuild). Signed-in players only; a prerendered shell,
 * not indexed, not in the sitemap. ?player=<id> and the "Vyhodnocovanie" link of a card jump between a player here and
 * their row of /evaluation (14. 10. 2026) – only a filter of what /api/marches/ already gives this visitor.
 */
@Component({
  selector: 'app-players-marches',
  imports: [RouterLink, Icon, PageHeader, Marches, MarchBuild, PendingApproval, CommanderFilter, MarchNotices, AccountOverview],
  templateUrl: './players-marches.html',
  styleUrls: ['../reminders/reminders-page.scss', './players-marches.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PlayersMarches {
  /** ?tab=players – the players' marches; ?tab=account – the account at a glance (Gether 10. 11. 2026); none (or the old
   * ?tab=overview / ?tab=moje) – the player's own */
  readonly tab = input<string>();
  /** ?cmd=Attila – only the players with a march of this commander (a shareable link, kept across the tabs) */
  readonly cmd = input<string>();
  /** ?player=12 – only this player, opened (the link from a row of /evaluation); the own tabs drop it */
  readonly playerQuery = input<string>(undefined, { alias: 'player' });

  protected readonly i18n = inject(I18n);
  private readonly update = inject(SiteUpdate);
  private readonly router = inject(Router);
  private readonly environment = inject(EnvironmentInjector);
  /** the player's marches with their equipment and armaments – "Moje marche" merged into it (Gether 12. 10. 2026) */
  protected readonly account = computed(() => this.tab() === 'account' && !this.playerQuery());
  protected readonly mine = computed(() => this.tab() !== 'players' && !this.account() && !this.playerQuery());
  protected readonly auth = inject(Auth);
  protected readonly t = this.i18n.t;

  protected readonly data = inject(MarchesApi).players(() => !!this.auth.user()?.approved);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly commanderData = httpResource<MarchCommander[]>(() => (this.isBrowser ? marchCommandersUrl : undefined));
  protected readonly portraits = computed(
    () => new Map((this.commanderData.hasValue() ? this.commanderData.value() : []).map((c) => [c.name, c.icon])),
  );

  /** kept with this place in the browser's history: back from a guide shows the same players. Not in the address – the
   *  server's log would then keep players' names */
  protected readonly search = signal<string>(this.isBrowser ? (history.state?.search ?? '') : '');
  protected setSearch(value: string): void {
    this.search.set(value);
    history.replaceState({ ...history.state, search: value }, '');
  }
  /** the most recently changed first (Gether 12. 10. 2026), the most marches, or the name; the superadmin also the
   *  most red marches first (Gether 30. 10. 2026: "na vrch chybných vyplnení") – only they get the problems */
  protected readonly sorts = computed<Sort[]>(() =>
    this.auth.user()?.is_superuser ? ['updated', 'problems', 'count', 'name'] : ['updated', 'count', 'name'],
  );
  protected readonly sort = signal<Sort>('updated');
  /** only the players with a march of this type ('' = all) */
  protected readonly kinds = MARCH_KINDS;
  protected readonly kind = signal<MarchKind | ''>('');
  /** only the players with a march of this commander, primary or secondary ('' = all; "who has Attila for rally?") */
  protected readonly commander = linkedSignal(() => this.cmd() ?? '');
  /** the last answer – a reload that fails (back on the phone, no signal yet) keeps the list shown */
  protected readonly answer = linkedSignal<PlayerMarches[] | undefined, PlayerMarches[] | undefined>({
    source: () => (this.data.hasValue() ? this.data.value().players : undefined),
    computation: (now, before) => now ?? before?.value,
  });
  protected readonly players = computed(() => this.answer() ?? []);
  protected readonly commanders = computed(() => marchCommanders(this.players().flatMap((p) => p.marches)));
  /** the player of ?player= (null = everyone); only looked up in what /api/marches/ gave this visitor */
  protected readonly focus = computed(() => {
    const id = Number(this.playerQuery());
    return Number.isInteger(id) && id > 0 ? id : null;
  });
  /** the player of ?player= when this visitor sees them – else the page says so without a name */
  protected readonly focused = computed(() => this.players().find((p) => p.id === this.focus()) ?? null);
  protected readonly shown = computed(() => {
    const focus = this.focus();
    const query = fold(this.search());
    const kind = this.kind();
    const commander = this.commander();
    // the type and the commander of one and the same march: a cavalry march with Attila, not any cavalry and any Attila
    const fits = (m: PlayerMarches['marches'][number]) =>
      (!kind || m.kind === kind) && (!commander || m.primary === commander || m.secondary === commander);
    const byName = (a: PlayerMarches, b: PlayerMarches) => this.name(a).localeCompare(this.name(b), this.i18n.locale());
    const order: Record<Sort, (a: PlayerMarches, b: PlayerMarches) => number> = {
      updated: (a, b) => b.updated_at.localeCompare(a.updated_at) || byName(a, b),
      count: (a, b) => b.marches.length - a.marches.length || byName(a, b),
      name: byName,
      problems: (a, b) => this.problems(b) - this.problems(a) || b.updated_at.localeCompare(a.updated_at) || byName(a, b),
    };
    return this.players()
      .filter((p) => !focus || p.id === focus)
      .filter((p) => !query || fold(`${p.ingame_name} ${p.name}`).includes(query))
      .filter((p) => (!kind && !commander) || p.marches.some(fits))
      .sort(order[this.sort()]);
  });

  /** players whose marches are open – all closed at first, a list of names is quicker to scan */
  protected readonly opened = signal<ReadonlySet<number>>(new Set());
  protected readonly allOpen = computed(() => {
    const opened = this.opened();
    return this.shown().length > 0 && this.shown().every((p) => opened.has(p.id));
  });

  /** the opened cards: `drawn` = those whose marches are drawn already – many opened at once come a few at a time */
  protected readonly cards = drawInSteps(() => {
    const opened = this.opened();
    return this.shown().filter((p) => opened.has(p.id)).map((p) => p.id);
  });

  protected readonly crumbs = computed(() => [
    { label: this.t().nav.home, link: this.i18n.path('home') },
    { label: this.t().playersMarches.title, link: this.i18n.path('playersMarches') },
  ]);

  constructor() {
    // other players change their marches and sign-ups: the list asks again when the visitor comes back to the tab
    reloadOnReturn(() => {
      // also after a failed load (a phone back before its network) – the next return tries again
      if (!this.data.isLoading() && (this.data.hasValue() || this.data.error())) this.data.reload();
    });
    // the old addresses of the own marches (?tab=overview, ?tab=moje – Discord messages, bookmarks) become the plain one
    effect(() => {
      if (this.tab() === 'overview' || this.tab() === 'moje') this.showTab(null);
    });
    // a newly chosen commander opens the players who have them – once, a card closed by hand afterwards stays closed
    // (a reload of the list on return keeps what the visitor opened and closed)
    let expandedFor = '';
    effect(() => {
      const commander = this.commander();
      if (!this.data.hasValue() || commander === expandedFor) return;
      expandedFor = commander;
      if (commander) this.opened.set(new Set(untracked(this.shown).map((p) => p.id)));
    });
    // the player of ?player= opens once, the same way
    let expandedPlayer: number | null = null;
    effect(() => {
      const player = this.focused();
      if (!player || player.id === expandedPlayer) return;
      expandedPlayer = player.id;
      this.opened.update((opened) => new Set(opened).add(player.id));
    });
    const seo = inject(Seo);
    effect(() => seo.set({ ...this.t().seo.playersMarches, noindex: true }));
    inject(DestroyRef).onDestroy(() => seo.set(null));
  }

  protected showTab(tab: 'players' | 'account' | null): void {
    // back on the players' marches after editing the own ones: the list asks again
    if (tab === 'players' && (this.mine() || this.account())) this.data.reload();
    // merged: the tabs keep ?cmd= and the commander keeps ?tab=; ?player= belongs to the players' tab, it would keep it open
    const queryParams = tab === 'players' ? { tab } : { tab, player: null };
    void this.router.navigate([], { queryParams, queryParamsHandling: 'merge', replaceUrl: true, state: { search: this.search() } });
  }

  /** the commander filter in the address (?cmd=), so a reload or a shared link shows the same players */
  protected setCommander(name: string): void {
    this.commander.set(name);
    void this.router.navigate([], { queryParams: { cmd: name || null }, queryParamsHandling: 'merge', replaceUrl: true, state: { search: this.search() } });
  }

  /** the chip of ?player= removed: everyone again, without a new history entry */
  protected clearPlayer(): void {
    // everyone of the players' tab – without ?player= the plain address would be the own marches
    void this.router
      .navigate([], { queryParams: { player: null, tab: 'players' }, queryParamsHandling: 'merge', replaceUrl: true, state: { search: this.search() } })
      // the pressed button is gone; not into the search, that would open a phone's keyboard
      .then(() => focusWhenLost(this.environment, () => [document.querySelector<HTMLElement>('.tabs [aria-pressed="true"]')], { preventScroll: true }));
  }

  /** the visitor's marches, in the whole list – a search or a filter must not take the comparison away */
  private readonly own = computed(() => this.players().find((p) => p.me)?.marches ?? []);
  protected canCompare(player: PlayerMarches): boolean {
    return !player.me && this.own().length > 0;
  }

  private comparing = false;
  private readonly compareHost = viewChild('compareHost', { read: ViewContainerRef });

  /** "Porovnať s mojím" – the dialog's code loads with the first click */
  protected async compare(player: PlayerMarches, march: March, event: Event): Promise<void> {
    if (this.comparing) return;
    const opener = event.currentTarget as HTMLElement;
    this.comparing = true;
    const data = { own: this.own(), other: march, name: this.name(player), portraits: this.portraits() };
    try {
      const { CompareDialog } = await import('./compare-dialog');
      const ref = this.compareHost()!.createComponent(CompareDialog);
      ref.setInput('data', data);
      // also when the tab changes under the open dialog (the browser's Forward), without its close
      ref.onDestroy(() => (this.comparing = false));
      ref.instance.closed.subscribe(() => {
        ref.destroy();
        opener.focus();
      });
    } catch {
      // offline, a new build without the chunk or the tab left meanwhile: the button works again
      this.comparing = false;
      this.update.partMissing();
    }
  }

  protected isOpen(id: number): boolean {
    return this.opened().has(id);
  }

  protected toggle(id: number): void {
    this.opened.update((opened) => {
      const next = new Set(opened);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  /** "Rozbaliť všetky" / "Zbaliť všetky" – the players the search shows */
  protected toggleAll(): void {
    this.opened.set(this.allOpen() ? new Set() : new Set(this.shown().map((p) => p.id)));
  }

  /** a march the KvK evaluation does not like (Gether 14. 10. 2026: it shows on a closed player too) */
  protected readonly bad = marchHasProblem;

  protected problems(player: PlayerMarches): number {
    return player.marches.filter(marchHasProblem).length;
  }

  /** "6 marchov" */
  protected count(n: number): string {
    const [one, few, many] = this.t().playersMarches.count;
    return (n === 1 ? one : n >= 2 && n <= 4 ? few : many).replace('{n}', String(n));
  }

  protected name(player: PlayerMarches): string {
    return player.ingame_name || player.name;
  }

  protected setSort(value: string): void {
    this.sort.set(value as Sort);
  }

  protected setKind(value: string): void {
    this.kind.set(value as MarchKind | '');
  }

  /** one for all the rows – making it for each of 120 players again and again was a tenth of the drawing */
  private readonly dates = computed(() => {
    const format = (year: { year?: 'numeric' }) =>
      new Intl.DateTimeFormat(this.i18n.locale(), {
        day: 'numeric',
        month: monthStyle(this.i18n.locale()),
        ...year,
        hour: '2-digit',
        minute: '2-digit',
        timeZone: KINGDOM_ZONE,
        ...zoneName(this.i18n.locale()),
      });
    return { thisYear: format({}), older: format({ year: 'numeric' }) };
  });

  /** "upravené 12. 10. 14:32" – when one of the player's marches changed last, in the kingdom's time (Gether 12. 10. 2026) */
  protected updated(iso: string): string {
    const changed = new Date(iso);
    const { thisYear, older } = this.dates();
    const date = (otherYear(changed).year ? older : thisYear).format(changed);
    return this.t().playersMarches.updated.replace('{date}', date);
  }
}
