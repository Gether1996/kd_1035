import { ViewportScroller } from '@angular/common';
import { HttpErrorResponse, httpResource } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  signal,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { ArmoryApi } from '../../core/armory';
import { Auth } from '../../core/auth';
import { decimalText } from '../../shared/decimal';
import { I18n } from '../../core/i18n/i18n';
import { monthStyle } from '../../core/i18n/dates';
import { KINGDOM_ZONE, otherYear, zoneName } from '../../core/kingdom-zone';
import { MarchCommander, marchCommandersUrl } from '../../core/marches-api';
import { Seo } from '../../core/seo';
import { agreeToDrop, askBeforeUnload } from '../../core/unsaved';
import { PageHeader } from '../../shared/page-header';
import { PendingApproval } from '../../shared/pending-approval';
import { lastValue } from '../../shared/last-value';
import { lostRight, userKey } from '../../shared/lost-right';
import { reloadOnReturn } from '../../shared/reload-on-return';
import { EvalEquipmentTab } from './equipment-tab';
import { EvaluationApi, EvaluationData, RecordChange } from './evaluation-api';
import { Overview, overviewChanges, overviewRows } from './overview';
import { EvalOverviewTab } from './overview-tab';
import { BulkDraft, EvalResultsTab } from './results-tab';
import { EvalPlayer, evaluate } from './scoring';
import { EvalSettings, badPair, normalizeSettings, toSave } from './settings';
import { EvalSettingsTab } from './settings-tab';
import { EVAL_TEXTS } from './texts';

type Tab = 'settings' | 'results' | 'overview' | 'equipment';
/** ?tab= of the variables, the published overview and "Top 5 equip" (the table has none, only its quick filter ?f=) */
const QUERY: Record<Tab, string | null> = { settings: 'settings', results: null, overview: 'overview', equipment: 'equipment' };
/** the order of the tab buttons */
const TABS: Tab[] = ['settings', 'results', 'overview', 'equipment'];

/**
 * /evaluation – the KvK evaluation of the superadmin (Gether 13. 10. 2026: the spreadsheet "KVK Requirements" on
 * the web, better). "Premenné" edits the variables, "Odhad acclaimu" shows what each player should reach from the
 * marches they clicked together; a changed variable counts in the table at once, "Uložiť" keeps it. Power is optional
 * (not asked from the players yet): when the superadmin writes it down, the marches it asks for and the excess count.
 * "Požadovaný acclaim" (Gether 14. 10. 2026) is what an evaluator published from the table: a plain overview, the only
 * tab of a player with the overview switch. In the account menu of the superadmin and the players the superadmin lets
 * in (Player.evaluation_settings; the published overview every approved player, Gether 23. 10. 2026 – they see approved
 * players only); a prerendered shell,
 * not indexed, not in the sitemap.
 * Unsaved Premenné are not lost by leaving (14. 10. 2026): a link or back asks first (leave-guard.ts), closing or
 * reloading the tab gets the browser's own question – so does the full page load of a newer build (core/site-update.ts).
 * ?player=<id> (the "Vyhodnocovanie" link of a player on /marches, 14. 10. 2026) opens that player's row of the table, or
 * highlights it in the overview, and scrolls to it once after the load.
 * "Top 5 equip" (Gether 19. 10. 2026) is R4's (Player.kvk_reviewer, and the superadmin's): the best equipment and
 * formation of each player per troop type – a tab of its own next to whatever else the reader may see.
 */
@Component({
  selector: 'app-evaluation-page',
  imports: [RouterLink, PageHeader, PendingApproval, EvalSettingsTab, EvalResultsTab, EvalOverviewTab, EvalEquipmentTab],
  template: `
    @let x = texts();
    <app-page-header [crumbs]="crumbs()" [eyebrow]="x.eyebrow" [title]="x.title" [intro]="intro()" />

    <div class="container content is-evaluation">
      @if (!auth.ready()) {
        <div class="placeholder" aria-hidden="true"></div>
      } @else if (auth.failed()) {
        <p class="state">{{ x.loadError }}</p>
      } @else if (!auth.user()) {
        <p class="state">{{ x.onlySuperuser }} <a [routerLink]="login().path" [queryParams]="login().query">{{ t().nav.login }}</a></p>
      } @else if (!allowed()) {
        <app-pending-approval />
      } @else {
        @if (revoked()) {
          <p class="notice notice--error" role="alert">{{ x.revoked }}</p>
        }
        @if (tabs().length > 1) {
          <div class="segmented ev-tabs" role="group" [attr.aria-label]="x.title">
            @for (t of tabs(); track t) {
              <button type="button" [attr.aria-pressed]="tab() === t" (click)="showTab(t)">
                {{ x.tabs[t] }}@if (t === 'settings' && dirty()) {<span class="ev-dot" aria-hidden="true"></span>}
              </button>
            }
          </div>
        }
        @if (tab() === 'equipment') {
          @if (equipmentShown(); as shown) {
            <app-eval-equipment
              [data]="shown"
              [armory]="armory.index()"
              [armoryFailed]="armory.failed()"
              [texts]="x"
              [focus]="focus()"
            />
          } @else if (equipment.error()) {
            <p class="state">{{ x.loadError }}</p>
          } @else {
            <div class="placeholder" aria-hidden="true"></div>
          }
        } @else if (tab() === 'overview') {
          @if (overviewShown(); as shown) {
            <app-eval-overview [overview]="shown" [texts]="x" [focus]="focus()" />
          } @else if (overview.error()) {
            <p class="state">{{ x.loadError }}</p>
          } @else {
            <div class="placeholder" aria-hidden="true"></div>
          }
        } @else if (data.error() && !loaded()) {
          <p class="state">{{ x.loadError }}</p>
        } @else if (loaded()) {
          @if (armory.failed()) {
            <p class="notice notice--error">{{ x.armoryError }}</p>
          }
          @if (tab() === 'settings') {
            <app-eval-settings
              [(settings)]="draft"
              [evaluation]="evaluation()"
              [players]="players()"
              [commanders]="commanderNames()"
              [armory]="armory.index()"
              [texts]="x"
            />
            <div class="ev-actions" role="group" [attr.aria-label]="x.tabs.settings">
              <p class="ev-actions__state" role="status">
                @if (failed()) {
                  <span class="is-error">{{ badPairs() ? x.badPairs : stalePairs() ? x.stalePairs : unknownNames().length ? x.unknownCommanders.replace('{names}', unknownNames().join(', ')) : x.settingsFailed }}</span>
                } @else if (dirty()) {
                  {{ x.dirty }}
                } @else if (savedAt(); as at) {
                  {{ x.savedAt.replace('{date}', at) }}
                } @else {
                  {{ x.neverSaved }}
                }
              </p>
              <button type="button" class="pill-btn" [attr.aria-disabled]="(!dirty() || saving()) || null" (click)="save()">
                {{ saving() ? x.saving : x.save }}
              </button>
              <button type="button" class="pill-btn pill-btn--quiet" [attr.aria-disabled]="(!dirty() || saving()) || null" (click)="discard()">
                {{ x.discard }}
              </button>
              <button type="button" class="pill-btn pill-btn--quiet" [attr.aria-disabled]="(saving()) || null" (click)="defaults()">{{ x.defaults }}</button>
            </div>
          } @else {
            <app-eval-results
              [evaluation]="evaluation()"
              [settings]="draft()"
              [armory]="armory.index()"
              [texts]="x"
              [dirty]="dirty()"
              [superuser]="superuser()"
              [failed]="failedNames()"
              [agreed]="agreed()"
              [bulk]="bulk"
              [(usePower)]="usePower"
              [filter]="filterQuery()"
              [focus]="focus()"
              (record)="saveRecord($event.id, $event.change)"
              (records)="saveRecords($event.list, $event.done)"
              [publishedAt]="published().published_at"
              [changes]="changes()"
              [publishing]="publishing()"
              [publishFailed]="publishFailed()"
              [publishOutdated]="publishOutdated()"
              (publish)="publish()"
            />
          }
        } @else {
          <div class="placeholder" aria-hidden="true"></div>
        }
      }
    </div>
  `,
  styleUrls: ['../reminders/reminders-page.scss', './evaluation-page.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EvaluationPage {
  protected readonly i18n = inject(I18n);
  protected readonly auth = inject(Auth);
  protected readonly t = this.i18n.t;
  /** a visitor signs in and comes back here */
  protected readonly login = computed(() => this.auth.accountLink());
  protected readonly armory = inject(ArmoryApi);
  private readonly api = inject(EvaluationApi);
  private readonly router = inject(Router);
  protected readonly texts = computed(() => EVAL_TEXTS[this.i18n.lang()]);

  protected readonly superuser = computed(() => !!this.auth.user()?.is_superuser);
  /** the superadmin and the players let in with the switches in Hráči on /account (Gether 13. and 14. 10. 2026): the
   * estimate with the variables (all three tabs), or only the published required acclaim */
  protected readonly canEdit = computed(() => this.superuser() || !!this.auth.user()?.evaluation_settings);
  /** the switch was turned off while the page was open: the tab is gone and what was being written with it */
  protected readonly revoked = lostRight(this.canEdit, () => userKey(this.auth.user()));
  private readonly canOverview = computed(() => this.canEdit() || !!this.auth.user()?.evaluation_overview);
  /** R4 (Gether 19. 10. 2026): "Top 5 equip" */
  private readonly canEquipment = computed(() => this.superuser() || !!this.auth.user()?.reviewer);
  protected readonly allowed = computed(() => this.canOverview() || this.canEquipment());
  /** the tabs the reader may open, in the order of the buttons */
  protected readonly tabs = computed(() =>
    TABS.filter((t) => (t === 'overview' ? this.canOverview() : t === 'equipment' ? this.canEquipment() : this.canEdit())),
  );
  protected readonly data = this.api.data(() => this.canEdit());
  private readonly commanders = httpResource<MarchCommander[]>(() => (this.canEdit() ? marchCommandersUrl : undefined));
  protected readonly commanderNames = computed(() => (this.commanders.hasValue() ? this.commanders.value().map((c) => c.name) : []));

  /** what the page counts with: the first answer, then a newer one (refresh) */
  private readonly loaded = linkedSignal<EvaluationData | undefined>(() => (this.data.hasValue() ? this.data.value() : undefined));
  /** one more when a save starts and when it ends – an answer asked before it may not know it yet */
  private writes = 0;

  /** the players as loaded, with the notes the superadmin changed since */
  protected readonly players = linkedSignal<EvalPlayer[]>(() => (this.loaded() ? this.loaded()!.players : []));
  /** the variables as saved on the server (normalised into the defaults) */
  private readonly saved = linkedSignal<EvalSettings>(() =>
    this.loaded()
      ? normalizeSettings(this.loaded()!.settings, this.loaded()!.pairs, this.loaded()!.formations)
      : normalizeSettings(null),
  );
  private readonly savedIso = linkedSignal(() => (this.loaded() ? this.loaded()!.updated_at : null));
  /** the version of the variables this page loaded – another evaluator's save in the meantime is not undone */
  private readonly settingsVersion = linkedSignal(() => (this.loaded() ? this.loaded()!.settings_version : ''));
  /** the version of the pair table this page loaded – a save of the table is refused over another one */
  private readonly pairsVersion = linkedSignal(() => (this.loaded() ? this.loaded()!.pairs_version : ''));
  /** the same for the commanders' formations */
  private readonly formationsVersion = linkedSignal(() => (this.loaded() ? this.loaded()!.formations_version : ''));
  /** the variables being edited – the table counts with them right away */
  protected readonly draft = linkedSignal(() => this.saved());
  protected readonly dirty = computed(() => JSON.stringify(this.draft()) !== JSON.stringify(this.saved()));
  protected readonly saving = signal(false);
  protected readonly failed = signal(false);
  /** commanders of the pair table a march cannot name – the server refused the save */
  protected readonly unknownNames = signal<string[]>([]);
  /** the variables, the pair table or the formations were changed elsewhere meanwhile – the save was refused */
  protected readonly stalePairs = signal(false);
  /** a half-filled pair in the table: nothing was sent */
  protected readonly badPairs = signal(false);
  /** whose note was not saved, until that player's next save; 0 = the pasted list */
  private readonly unsaved = signal<readonly number[]>([]);
  protected readonly failedNames = computed(() =>
    this.unsaved().flatMap((id) => {
      if (!id) return '';
      const player = this.players().find((p) => p.id === id);
      const lost = this.lost()[id];
      return player ? (player.ingame_name || player.name) + (lost ? ` (${lost})` : '') : []; // gone meanwhile: nobody to save it for
    }),
  );
  /** the number that was not saved, by player: the field shows the saved one again */
  private readonly lost = signal<Readonly<Record<number, string>>>({});
  protected readonly bulk = new BulkDraft();
  /** a pasted list not saved yet, of someone who still may save it */
  private readonly listWaits = computed(() => this.canEdit() && !!this.bulk.text().trim() && this.bulk.text() !== this.bulk.rest());
  /** ?tab=settings opens the variables, ?tab=overview the published overview, so a reload or a shared link shows
   * them; no query = the table */
  readonly query = input<string>(undefined, { alias: 'tab' });
  /** ?f= – a quick filter of the table (read by the table only; the tabs keep it) */
  readonly filterQuery = input<string>(undefined, { alias: 'f' });
  /** ?player=12 – that player's row (only among the players this page's API gives the visitor) */
  readonly playerQuery = input<string>(undefined, { alias: 'player' });
  protected readonly focus = computed(() => {
    const id = Number(this.playerQuery());
    return Number.isInteger(id) && id > 0 ? id : null;
  });
  /** the tab in the address; an unknown value or a tab the reader may not open = the table, else the first one allowed */
  protected readonly tab = computed<Tab>(() => {
    const tabs = this.tabs();
    const query = this.query();
    const asked = TABS.find((t) => QUERY[t] !== null && QUERY[t] === query);
    if (asked && tabs.includes(asked)) return asked;
    return tabs.includes('results') ? 'results' : (tabs[0] ?? 'overview');
  });
  /** the overview as the players see it – loaded each time its tab opens */
  protected readonly overview = this.api.overview(() => this.canOverview() && this.tab() === 'overview');
  /** "Top 5 equip" – loaded each time its tab opens */
  protected readonly equipment = this.api.equipment(() => this.canEquipment() && this.tab() === 'equipment');
  /** what stays on the page while it loads again, also when that fails (no signal) */
  protected readonly overviewShown = lastValue(this.overview);
  protected readonly equipmentShown = lastValue(this.equipment);
  protected readonly intro = computed(() => {
    const x = this.texts();
    if (this.canEdit()) return x.intro;
    return this.tab() === 'equipment' ? x.introEquipment : x.introOverview;
  });

  /** "Rátať s power": off = the estimate from the marches only (a view switch, not saved) */
  protected readonly usePower = signal(true);
  protected readonly evaluation = computed(() => evaluate(this.draft(), this.players(), this.armory.index(), this.usePower()));

  /** what is published now and how many players would see another value after publishing again */
  protected readonly published = linkedSignal<Overview>(() =>
    this.loaded() ? this.loaded()!.overview : { published_at: null, rows: [] },
  );
  protected readonly agreed = computed(() => new Map(this.published().rows.map((r) => [r.id, r.required])));
  protected readonly changes = computed(() => overviewChanges(this.published().rows, overviewRows(this.evaluation())));
  protected readonly publishing = signal(false);
  protected readonly publishFailed = signal(false);
  /** the numbers changed since the page was opened: nothing was published, the table is up to date now */
  protected readonly publishOutdated = signal(false);

  protected readonly savedAt = computed(() => {
    const iso = this.savedIso();
    if (!iso) return null;
    return new Intl.DateTimeFormat(this.i18n.locale(), {
      day: 'numeric',
      month: monthStyle(this.i18n.locale()),
      hour: 'numeric',
      minute: '2-digit',
      timeZone: KINGDOM_ZONE,
      ...zoneName(this.i18n.locale()),
      ...otherYear(new Date(iso)),
    }).format(new Date(iso));
  });

  protected readonly crumbs = computed(() => [
    { label: this.i18n.t().nav.home, link: this.i18n.path('home') },
    { label: this.texts().title, link: this.i18n.path('evaluation') },
  ]);

  constructor() {
    this.armory.load();
    // the marches, the power and the variables change elsewhere meanwhile
    reloadOnReturn(() => {
      const shown = this.tab() === 'overview' ? this.overview : this.tab() === 'equipment' ? this.equipment : null;
      if (shown && !shown.isLoading()) shown.reload();
      if (!this.canEdit() || this.data.isLoading()) return;
      if (!this.loaded()) this.data.reload();
      else if (!this.publishing()) this.refresh().catch(() => undefined); // no signal yet: the table stays as it was
    });
    const seo = inject(Seo);
    effect(() => seo.set({ ...this.i18n.t().seo.evaluation, noindex: true }));
    inject(DestroyRef).onDestroy(() => seo.set(null));

    const injector = inject(Injector);
    // a link with ?player= scrolls to the player's row once, as soon as the tab shows its data – one render after it, no
    // timers; back/forward is left to App, which puts the page where the visitor left it
    const back = this.router.currentNavigation()?.trigger === 'popstate';
    const scroller = inject(ViewportScroller);
    let scroll: boolean | undefined;
    effect(() => {
      // decided with the address the page was opened with
      scroll ??= !back && this.focus() !== null;
      const id = this.focus();
      if (!scroll || id === null) return;
      const tab = this.tab();
      const ready =
        tab === 'overview'
          ? this.overview.hasValue()
          : tab === 'equipment'
            ? this.equipment.hasValue() && !!this.armory.index()
            : tab === 'results' && !!this.loaded();
      if (!ready) return;
      scroll = false;
      afterNextRender({ read: () => scroller.scrollToAnchor(`ev-player-${id}`) }, { injector });
    });

    // closing or reloading the tab with unsaved variables: the browser asks in its own words (no text of ours); only
    // while dirty, a clean page leaves at once (and stays in the back/forward cache)
    afterNextRender(() => {
      effect(
        (onCleanup) => {
          if (!this.dirty() && !this.listWaits()) return;
          onCleanup(askBeforeUnload());
        },
        { injector },
      );
    });
  }

  /**
   * Everything as it is on the server now. false = not taken over: variables are being changed here or something was
   * saved meanwhile (the answer may be older than the save).
   */
  private async refresh(): Promise<boolean> {
    if (this.dirty() || this.saving()) return false;
    const writes = this.writes;
    const now = await this.api.load();
    if (this.dirty() || this.writes !== writes) return false;
    this.loaded.set(now);
    this.publishOutdated.set(false);
    return true;
  }

  private wrote(): void {
    this.writes++;
    this.publishOutdated.set(false);
  }

  /** for the route's leave guard: nothing unsaved, or the user agrees to drop it */
  canLeave(): boolean {
    if (this.dirty()) return agreeToDrop(this.texts().leaveUnsaved);
    return !this.listWaits() || agreeToDrop(this.texts().leaveList);
  }

  /** the tab in the address without a new history entry – back leaves the page, not the tab */
  protected showTab(tab: Tab): void {
    const queryParams = { tab: QUERY[tab] };
    void this.router.navigate([], { queryParams, queryParamsHandling: 'merge', replaceUrl: true });
  }

  /**
   * The variables, and the pair table only when it was changed here – over the version it was loaded in, so a table
   * changed meanwhile in the admin is not undone. The server sends the table back sorted by points (Slim 13. 10. 2026)
   * and, when this page did not touch it, as it is now.
   */
  protected async save(): Promise<void> {
    // aria-disabled, not disabled: the button keeps the focus once there is nothing left to save
    if (!this.dirty() || this.saving()) return;
    const half = this.draft().pairs.rows.some(badPair);
    this.badPairs.set(half);
    if (half) return this.failed.set(true);
    this.saving.set(true);
    this.wrote();
    this.failed.set(false);
    this.unknownNames.set([]);
    this.stalePairs.set(false);
    try {
      const sent = this.draft();
      const body = toSave(sent);
      const changed = JSON.stringify(sent.pairs.rows) !== JSON.stringify(this.saved().pairs.rows);
      const pairs = changed ? { rows: body.pairs, version: this.pairsVersion() } : null;
      const moved = JSON.stringify(sent.formations.byCommander) !== JSON.stringify(this.saved().formations.byCommander);
      const formations = moved ? { map: body.formations, version: this.formationsVersion() } : null;
      const res = await this.api.saveSettings(body.settings, this.settingsVersion(), pairs, formations);
      // changed while saving: that stays, unsaved
      const later = this.draft() === sent ? null : this.draft();
      this.saved.set(normalizeSettings(res.settings, res.pairs, res.formations));
      this.savedIso.set(res.updated_at);
      this.settingsVersion.set(res.settings_version);
      this.pairsVersion.set(res.pairs_version);
      this.formationsVersion.set(res.formations_version);
      this.draft.set(later ?? this.saved());
    } catch (error) {
      const answer = error instanceof HttpErrorResponse ? error.error : null;
      if (Array.isArray(answer?.names)) this.unknownNames.set(answer.names);
      this.stalePairs.set(answer?.settings === 'stale' || answer?.pairs === 'stale' || answer?.formations === 'stale');
      this.failed.set(true);
    } finally {
      this.wrote();
      this.saving.set(false);
    }
  }

  protected discard(): void {
    if (!this.dirty() || this.saving()) return;
    this.draft.set(this.saved());
    this.badPairs.set(false);
    this.failed.set(false);
    this.unknownNames.set([]);
    // someone else saved meanwhile: on from theirs, over the old ones every next save would be refused again
    if (this.stalePairs()) this.refresh().catch(() => undefined);
    this.stalePairs.set(false);
  }

  /** the default variables – the pair table and the formations stay (they have no default in the code) – saved only
   * with "Uložiť" */
  protected defaults(): void {
    if (this.saving()) return;
    this.draft.set(normalizeSettings(null, this.draft().pairs.rows, this.draft().formations.byCommander));
  }

  /** "Zverejniť": the required acclaim as the table counts it now (not with unsaved variables nor before
   * the equipment catalog is there, without it every march counts as without equipment – the button waits). Everyone
   * sees it, so the page asks for the newest marches, power and variables first: with other numbers than on the screen
   * nothing is published, the evaluator looks at the new ones and publishes again. */
  protected async publish(): Promise<void> {
    if (this.dirty() || this.publishing() || !this.armory.index()) return;
    this.publishing.set(true);
    this.publishFailed.set(false);
    this.publishOutdated.set(false);
    try {
      const shown = JSON.stringify(overviewRows(this.evaluation()));
      // a power saved at that moment makes the first answer too old
      if (!((await this.refresh()) || (await this.refresh()))) return this.publishFailed.set(true);
      const rows = overviewRows(this.evaluation());
      if (JSON.stringify(rows) !== shown) return this.publishOutdated.set(true);
      this.wrote();
      this.published.set(await this.api.publish(rows));
    } catch {
      this.publishFailed.set(true);
    } finally {
      this.writes++;
      this.publishing.set(false);
    }
  }

  private noteFailed(id: number, failed: boolean): void {
    this.unsaved.update((ids) => [...ids.filter((x) => x !== id), ...(failed ? [id] : [])]);
  }

  /** many players at once (the power or the acclaim pasted for everyone): saved first, then shown */
  protected async saveRecords(list: (RecordChange & { id: number })[], done: (saved: boolean) => void): Promise<void> {
    this.noteFailed(0, false);
    this.wrote();
    try {
      const { players } = await this.api.saveRecords(list);
      const saved = new Map(players.map((p) => [p.id, p]));
      const sent = new Map(list.map((change) => [change.id, change]));
      this.players.update((all) =>
        all.map((p) => {
          const s = saved.get(p.id);
          const change = sent.get(p.id);
          if (!s || !change) return p;
          // only what this save changed: T4 ticked meanwhile is another request on its way
          return {
            ...p,
            ...('power' in change && { power: s.power ?? null }),
            ...('current_acclaim' in change && { current_acclaim: s.current_acclaim ?? null }),
          };
        }),
      );
      this.unsaved.update((ids) => ids.filter((id) => !sent.has(id)));
      done(true);
    } catch (error) {
      // approval taken back or account deleted since the page was opened: without them the next try saves the rest and
      // their lines are among those not recognised
      const gone: unknown = error instanceof HttpErrorResponse ? error.error?.unknown : null;
      if (Array.isArray(gone)) this.players.update((all) => all.filter((p) => !gone.includes(p.id)));
      this.noteFailed(0, true);
      done(false);
    } finally {
      this.wrote();
    }
  }

  /** a note about a player: shown at once, back as it was when saving fails */
  protected async saveRecord(id: number, change: RecordChange): Promise<void> {
    const before = this.players().find((p) => p.id === id);
    const put = (values: RecordChange) => this.players.update((list) => list.map((p) => (p.id === id ? { ...p, ...values } : p)));
    const only = (values: RecordChange): RecordChange =>
      Object.fromEntries(Object.entries(values).filter(([key]) => key in change));
    put(change);
    this.noteFailed(id, false);
    this.wrote();
    try {
      const saved = await this.api.saveRecord(id, change);
      // only what this save changed: T4 ticked right after the power is another request on its way
      put(only({ power: saved.power, t4: saved.t4, acclaim_bonus: saved.acclaim_bonus ?? 0, missed_last: !!saved.missed_last }));
    } catch {
      if (before) {
        put(
          only({
            power: before.power,
            t4: before.t4,
            acclaim_bonus: before.acclaim_bonus ?? 0,
            missed_last: !!before.missed_last,
            current_acclaim: before.current_acclaim ?? null,
          }),
        );
      }
      const { power, current_acclaim, acclaim_bonus } = change;
      const millions = power ?? (current_acclaim ?? acclaim_bonus ?? 0) / 1e6;
      this.lost.update((all) => ({ ...all, [id]: millions ? `${decimalText(millions, this.i18n.lang())} M` : '' }));
      this.noteFailed(id, true);
    } finally {
      this.wrote();
    }
  }
}
