import { NgTemplateOutlet, isPlatformBrowser } from '@angular/common';
import { HttpErrorResponse, httpResource } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  EnvironmentInjector,
  Injector,
  PLATFORM_ID,
  afterNextRender,
  computed,
  effect,
  inject,
  linkedSignal,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { AddOnce } from '../../core/add-once';
import { Router } from '@angular/router';
import { emptyParts, hasBuild } from '../../core/armory';
import { I18n } from '../../core/i18n/i18n';
import { March, REQUIRED_STATS, marchHasProblem } from '../../core/kvk-api';
import { MarchChange, MarchCommander, MarchesApi, OwnMarches, marchCommandersUrl } from '../../core/marches-api';
import { UnsavedWork } from '../../core/unsaved';
import { Icon } from '../../shared/icon';
import { focusWhenLost, KeepFocus, showInvalid, toField } from '../../shared/keep-focus';
import { ArmyDraft, ArmyError, MarchFields, armyDraft, armyError } from '../../shared/march-fields';
import { reloadOnReturn } from '../../shared/reload-on-return';
import { MarchBuild } from '../../shared/march-build';
import { MarchNext } from './march-next';
import { BuildEditor } from '../players-marches/build-editor';

/** The march being edited: a new one (id null) or a saved one; nothing is sent before "Uložiť". */
type Draft = ArmyDraft & { id: number | null };

/**
 * The player's marches on /marches – "Prehľad marchov" (Gether 12. 10. 2026: "Moje marche" merged into it,
 * no equipment screenshot): up to 10 marches (7 before), each a card with its equipment and armaments (MarchBuild).
 * A march is filled in (MarchFields: type, commanders and their skills) and saved – a new one goes on to its equipment
 * and armaments right away (BuildEditor: ATK, DEF, HP, All DMG there too, the inscription counts follow from it); only
 * then the next one can be added.
 * Seen by the player, the reviewers (R4) and the superuser – and every signed-in player when the player makes them
 * public.
 */
@Component({
  selector: 'app-marches',
  imports: [BuildEditor, Icon, KeepFocus, MarchBuild, MarchFields, MarchNext, NgTemplateOutlet],
  templateUrl: './marches.html',
  styleUrls: ['../kvk/kvk.scss', './marches.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Marches {
  private readonly api = inject(MarchesApi);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly environment = inject(EnvironmentInjector);
  private readonly router = inject(Router);
  /** opened by the browser's back button; the page waits for the account, by then the navigation is over */
  protected readonly back = (this.router.currentNavigation() ?? this.router.lastSuccessfulNavigation())?.trigger === 'popstate';
  protected readonly i18n = inject(I18n);
  protected readonly t = computed(() => this.i18n.t().marches);

  private readonly data = this.api.list();
  /** the last answer – a reload that fails (back on the phone, no signal yet) keeps the list shown */
  private readonly answer = signal<OwnMarches | undefined>(undefined);
  /** `api.writes` when the list was asked for */
  private asked = this.api.writes;
  protected readonly loaded = computed(() => !!this.answer());
  protected readonly failed = computed(() => !!this.data.error() && !this.answer());
  protected readonly marches = linkedSignal<March[]>(() => this.answer()?.marches ?? []);
  protected readonly max = computed(() => this.answer()?.max ?? 10);
  /** who sees the marches: every signed-in player (true) or only R4 and the superuser */
  protected readonly isPublic = linkedSignal(() => this.answer()?.public ?? false);
  protected readonly visibilityFailed = signal(false);
  /** "Do vyhodnocovania KvK sa počíta 5 najsilnejších marchov typu …" (the best X by score, Premenné) */
  protected readonly counted = computed(() => {
    const counting = this.answer()?.counting;
    if (!counting?.kinds.length) return null;
    const t = this.t().order;
    const lang = this.i18n.lang();
    const rule = new Intl.PluralRules(lang).select(counting.count);
    const first = rule === 'one' ? t.first.one : rule === 'few' ? t.first.few : t.first.other;
    const names = counting.kinds.map((kind) => this.t().kinds[kind].toLocaleLowerCase(lang));
    const kinds = names.length > 1 ? `${names.slice(0, -1).join(', ')} ${t.and} ${names.at(-1)}` : names[0];
    return t.counted.replace('{first}', first.replace('{n}', String(counting.count))).replace('{kinds}', kinds);
  });

  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  /** every commander a march may name with its portrait (backend/guides/roster.py) */
  private readonly commanderData = httpResource<MarchCommander[]>(() => (this.isBrowser ? marchCommandersUrl : undefined));
  protected readonly allCommanders = computed(() => (this.commanderData.hasValue() ? this.commanderData.value() : []));
  /** null while they load; a failed request = none, the cards work without them */
  protected readonly known = computed(() => (this.commanderData.isLoading() ? null : this.allCommanders()));
  // every portrait – a march saved before a commander was left out keeps its picture
  protected readonly portraits = computed(() => new Map(this.allCommanders().map((c) => [c.name, c.icon])));

  protected readonly draft = signal<Draft | null>(null);
  protected readonly draftError = signal<ArmyError | null>(null);
  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);
  /** the march whose move up or down was not saved – the message is on its card */
  protected readonly notMoved = signal<number | null>(null);
  protected readonly armed = signal<number | null>(null);
  private readonly buildEditor = viewChild.required(BuildEditor);
  /**
   * marches with something red: the bonuses missing (saved before they were required, v1.15.1), no item or no armament
   * at all (Gether 12. 10. 2026) – the owner is asked to fill them in
   */
  protected readonly incomplete = computed(
    () =>
      this.marches().filter((m) => {
        const empty = emptyParts(m);
        return empty.gear || empty.armaments || REQUIRED_STATS.some((stat) => m[stat] == null);
      }).length,
  );
  /**
   * marches with a pair or a formation the KvK evaluation does not like – the red border alone is easy to scroll past
   * with 8 marches; one only without its equipment or armaments is counted in `incomplete` and has no red sentence here
   */
  protected readonly toFix = computed(() => this.marches().filter((m) => marchHasProblem({ ...m, gear_problem: null })));
  /** a new march can be added once nothing is being edited */
  protected readonly canAdd = computed(() => !this.draft() && this.marches().length < this.max());

  /** what the opened form started with */
  private untouched = '';

  constructor() {
    inject(UnsavedWork).watch(() => this.changed());
    // the marches changed on another device: an old card opened here would save its old equipment over the new one
    reloadOnReturn(() => {
      // (an untouched editor shows the newest one, showNewest)
      if (!this.draft() && !this.busy() && !this.buildEditor().unsaved()) this.reload();
    });
    effect(() => {
      if (!this.data.hasValue()) return;
      const now = this.data.value();
      untracked(() => {
        // asked before the last change made here: it would put the old state back
        if (this.asked !== this.api.writes) return this.reload();
        const first = !this.answer();
        this.answer.set(now);
        if (!first) this.showNewest(now.marches);
        // the card of the removed march took the focus with it
        if (this.cardLost) focusWhenLost(this.environment, () => [this.host.nativeElement.querySelector<HTMLElement>('.add-march')]);
        this.cardLost = false;
      });
    });
  }

  private reload(): void {
    this.asked = this.api.writes;
    this.data.reload();
  }

  /** a form or the equipment opened while the list was loading, still untouched: with what the server has now */
  private showNewest(marches: March[]): void {
    const draft = this.draft();
    const march = marches.find((m) => m.id === draft?.id);
    if (draft?.id && !march) {
      this.cancel(); // removed on another device: its card with the form is not there any more
      this.sayGone();
    } else if (march && !this.changed()) {
      const newest = { id: march.id, ...armyDraft(march) };
      if (JSON.stringify(newest) !== JSON.stringify(draft)) this.start(newest);
    }
    if (this.buildEditor().closeRemoved(marches)) this.sayGone();
    for (const m of marches) this.buildEditor().refresh(m);
  }

  /** the opened form differs from what it started with */
  private changed(): boolean {
    const draft = this.draft();
    return !!draft && JSON.stringify({ ...draft, id: null }) !== this.untouched;
  }

  /** the equipment of a march removed on another device was being saved */
  protected gone(): void {
    this.reload();
    this.sayGone();
  }

  private cardLost = false;

  private sayGone(): void {
    this.cardLost = true;
    this.notMoved.set(null); // its message on a card would hide this one
    this.error.set(this.t().gone);
  }

  protected async setPublic(value: boolean): Promise<void> {
    if (value === this.isPublic()) return;
    const before = this.isPublic();
    this.isPublic.set(value);
    this.visibilityFailed.set(false);
    try {
      // set again: a list loaded meanwhile may still have had the old one
      this.isPublic.set((await this.api.setPublic(value)).public);
    } catch {
      this.isPublic.set(before);
      this.visibilityFailed.set(true);
    }
  }

  protected addLabel(): string {
    const ordinals = this.t().ordinals;
    return this.t().add.replace('{n}', ordinals[this.marches().length] ?? String(this.marches().length + 1));
  }

  /** the number of the march being edited */
  protected draftPosition(): number {
    const draft = this.draft();
    return (draft?.id && this.marches().find((m) => m.id === draft.id)?.position) || this.marches().length + 1;
  }

  // ---------------------------------------------------------------- editing

  protected add(): void {
    if (!this.canAdd()) return;
    this.start({ id: null, ...armyDraft() });
  }

  protected edit(march: March): void {
    if (this.draft()) return this.toDraft();
    this.start({ id: march.id, ...armyDraft(march) });
  }

  private start(draft: Draft): void {
    this.untouched = JSON.stringify({ ...draft, id: null });
    this.draft.set(draft);
    this.draftError.set(null);
    this.armed.set(null);
    this.error.set(null);
    this.notMoved.set(null);
    this.adding = draft.id === null;
    this.unsure = false;
    this.editing++;
  }

  /** one more with every form opened – an answer to a save must not touch another form */
  private editing = 0;
  /** a save of this form is on its way or got no answer */
  private unsure = false;
  /** the form is of a new march – its equipment comes next, also when it was changed while being saved */
  private adding = false;

  protected cancel(): void {
    this.armed.set(null);
    this.draft.set(null);
    this.draftError.set(null);
    this.error.set(null);
    this.editing++;
  }

  /** another card tapped while a march is being filled in: on to that form – it is saved or cancelled first */
  protected toDraft(): void {
    const title = this.host.nativeElement.querySelector<HTMLElement>('.march--editing .march__title');
    if (title) toField(title);
  }

  /** a change in MarchFields */
  protected update(value: ArmyDraft): void {
    this.draft.update((d) => (d ? { ...d, ...value } : d));
    this.draftError.set(null);
    this.armed.set(null);
  }

  /** type and commanders; a new march goes on to its equipment and armaments (with ATK, DEF, HP) right away */
  protected async save(): Promise<void> {
    const draft = this.draft();
    if (!draft || this.busy()) return;
    this.armed.set(null);
    const missing = armyError(draft);
    if (missing) return this.draftError.set(missing), showInvalid(this.injector, this.host.nativeElement);
    const whole = {
      kind: draft.kind,
      primary: draft.primary,
      secondary: draft.secondary,
      primary_skills: draft.skills.primary,
      secondary_skills: draft.skills.secondary,
    };
    const before = JSON.parse(this.untouched) as ArmyDraft;
    const same = <K extends 'primary' | 'secondary'>(key: K) => draft[key] === before[key] && draft.skills[key] === before.skills[key];
    // only what was changed here: a form left open must not put back what another device saved meanwhile; the skills
    // go with their commander. After a save without an answer all of it, the server may have either.
    const change: MarchChange = {
      ...((this.unsure || draft.kind !== before.kind) && { kind: whole.kind }),
      ...((this.unsure || !same('primary')) && { primary: whole.primary, primary_skills: whole.primary_skills }),
      ...((this.unsure || !same('secondary')) && { secondary: whole.secondary, secondary_skills: whole.secondary_skills }),
    };
    const known = Object.keys(change).length ? undefined : this.marches().find((m) => m.id === draft.id);
    const editing = this.editing;
    const unsure = this.unsure;
    this.unsure = true;
    const send = () => (draft.id === null ? this.adds.add(whole, this.marches()) : this.api.update(draft.id, change));
    await this.run(async () => {
      const march =
        known ??
        (await send().catch((error: unknown) => {
          // refused: nothing was saved, unlike with no answer
          const refused = error instanceof HttpErrorResponse && error.status >= 400 && error.status < 500;
          if (refused && this.editing === editing) this.unsure = unsure;
          throw error;
        }));
      this.store(march);
      if (this.editing === editing) this.unsure = false;
      // cancelled meanwhile, perhaps another march is being filled in
      if (this.editing !== editing) return;
      // changed while saving: the form stays with it, now of the saved march
      if (this.draft() !== draft) {
        this.untouched = JSON.stringify({ ...draft, id: null });
        return this.draft.update((d) => d && { ...d, id: march.id });
      }
      this.draft.set(null);
      if (!this.adding) return;
      // once the new card is there: its build button gets the focus back when the editor closes
      afterNextRender(
        () => {
          const button = this.host.nativeElement.querySelector<HTMLElement>(`[data-march="${march.id}"] .march__build`);
          this.buildEditor().open(march, button);
        },
        { injector: this.injector },
      );
    });
  }

  /** the march has its equipment or armaments clicked together */
  protected built(march: March): boolean {
    return hasBuild(march);
  }

  private readonly adds = new AddOnce<MarchChange, March>({
    post: (change) => this.api.add(change),
    list: async () => (await this.api.load()).marches,
    same: (march, change) => (Object.keys(change) as (keyof MarchChange & keyof March)[]).every((key) => JSON.stringify(march[key]) === JSON.stringify(change[key])),
    change: (march, change) => this.api.update(march.id, change),
  });

  /** a new or changed march into the list */
  protected store(march: March): void {
    this.marches.update((list) =>
      list.some((m) => m.id === march.id) ? list.map((m) => (m.id === march.id ? march : m)) : [...list, march],
    );
  }

  /**
   * One place up (-1) or down (1) in the player's order. The list moves at
   * once and goes back when the server says no (a stale order from another tab: the list is loaded again).
   */
  protected async move(march: March, step: -1 | 1): Promise<void> {
    if (this.draft() || (this.busy() && !this.moving())) return;
    const before = this.marches();
    const from = before.findIndex((m) => m.id === march.id);
    const to = from + step;
    if (from < 0 || to < 0 || to >= before.length) return;
    const order = [...before];
    [order[from], order[to]] = [order[to], order[from]];
    this.notMoved.set(null);
    this.marches.set(order.map((m, i) => ({ ...m, position: i + 1 })));
    this.refocus(march.id, step);
    // tapped again while the last move is being saved: that one sends the newest order once it is done
    this.lastMoved = march.id;
    if (this.moving()) return;
    this.moving.set(true);
    const ids = () => this.marches().map((m) => m.id);
    let saved = before;
    await this.run(async () => {
      try {
        for (let sent: number[] = []; sent.join() !== ids().join(); ) {
          sent = ids();
          saved = (await this.api.reorder(sent)).marches;
        }
        this.marches.set(saved);
      } catch (error) {
        this.marches.set(saved);
        this.refocus(this.lastMoved, step);
        this.notMoved.set(this.lastMoved);
        if (error instanceof HttpErrorResponse && error.status === 400) this.reload();
        throw error;
      } finally {
        this.moving.set(false);
      }
    });
  }

  /** an order is being saved; more moves may follow */
  protected readonly moving = signal(false);
  private lastMoved = 0;

  /** where the focus goes once the form of the march closes: its pencil, after a removal the one of its neighbour */
  protected backTo(index: number): string[] {
    const near = [index, index + 1, index - 1].map((i) => this.marches()[i]?.id).filter(Boolean);
    return [...near.map((id) => `[data-march="${id}"] .march__edit`), '.add-march'];
  }

  /**
   * The moved card is moved in the DOM too and its button loses the focus: the same arrow gets it back, or the other
   * one when the card became the first or the last. The page moves along with the card, so the next tap on the same
   * place hits the arrow again.
   */
  private refocus(id: number, step: -1 | 1): void {
    const top = () => this.host.nativeElement.querySelector(`[data-march="${id}"] .march__tools`)?.getBoundingClientRect().top ?? 0;
    const before = top();
    afterNextRender(
      () => {
        const card = this.host.nativeElement.querySelector(`[data-march="${id}"]`);
        const same = step < 0 ? '.march__up' : '.march__down';
        const other = step < 0 ? '.march__down' : '.march__up';
        (card?.querySelector<HTMLElement>(same) ?? card?.querySelector<HTMLElement>(other))?.focus({ preventScroll: true });
        const moved = top() - before;
        if (moved) window.scrollBy({ top: moved, behavior: 'instant' });
      },
      { injector: this.injector },
    );
  }

  /** "Na opravu pre vyhodnocovanie KvK: 2": the first such card comes into view and its first control gets the focus */
  protected showFirstProblem(): void {
    const card = this.host.nativeElement.querySelector<HTMLElement>(`app-march-build[data-march="${this.toFix()[0]?.id}"]`);
    if (!card) return;
    card.scrollIntoView({ block: 'start', behavior: this.reducedMotion ? 'auto' : 'smooth' });
    card.querySelector<HTMLElement>('button, a[href], input, select, textarea, [tabindex]:not([tabindex="-1"])')?.focus({ preventScroll: true });
  }

  private readonly reducedMotion = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

  /** "Odstrániť" in the editor of a saved march; the second click removes it */
  protected async removeDraft(): Promise<void> {
    const draft = this.draft();
    if (draft?.id == null || this.busy()) return;
    const id = draft.id;
    if (this.armed() !== id) {
      this.armed.set(id);
      return;
    }
    this.armed.set(null);
    const editing = this.editing;
    await this.run(async () => {
      await this.api.remove(id);
      if (this.editing === editing) this.draft.set(null);
      // the later marches move up on the server too
      this.marches.update((list) => list.filter((m) => m.id !== id).map((m, i) => ({ ...m, position: i + 1 })));
    });
  }

  private async run(action: () => Promise<void>): Promise<void> {
    this.busy.set(true);
    this.error.set(null);
    const editing = this.editing;
    try {
      await action();
    } catch (error) {
      if (this.editing !== editing) return;
      // removed on another device: the list without it, the message under it
      if (error instanceof HttpErrorResponse && error.status === 404) {
        this.cancel();
        return this.gone();
      }
      // the last free place was taken on another device
      const full = error instanceof HttpErrorResponse && error.error?.detail === 'limit';
      if (full) this.reload();
      this.error.set(full ? this.t().full : this.t().failed);
    } finally {
      this.busy.set(false);
    }
  }
}
