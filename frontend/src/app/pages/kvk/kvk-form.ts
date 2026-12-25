import { isPlatformBrowser } from '@angular/common';
import { HttpErrorResponse, httpResource } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  EnvironmentInjector,
  Injector,
  PLATFORM_ID,
  WritableSignal,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { hasBuild } from '../../core/armory';
import { Auth } from '../../core/auth';
import { I18n } from '../../core/i18n/i18n';
import {
  KVK_BUDGETS,
  KVK_KINDS,
  KVK_ONLINE,
  KVK_ROLES,
  KvkApi,
  KvkBudget,
  KvkOnline,
  KvkRole,
  KvkSignup, SignupForm,
  KvkState,
  March,
  asMarch,
  surveyMissing,
} from '../../core/kvk-api';
import { MarchChange, MarchCommander, MarchesApi, marchCommandersUrl } from '../../core/marches-api';
import { agreeToDrop, askBeforeUnload } from '../../core/unsaved';
import { Icon } from '../../shared/icon';
import { KeepFocus, focusWhenLost, showInvalid } from '../../shared/keep-focus';
import { lastAnswer } from '../../shared/last-answer';
import { MarchBuild } from '../../shared/march-build';
import { ArmyDraft, ArmyError, MarchFields, armyDraft, armyError } from '../../shared/march-fields';
import { reloadOnReturn } from '../../shared/reload-on-return';
import { BuildEditor } from '../players-marches/build-editor';
import { buildChange, draftOf } from './from-march';
import { surveyText } from './survey';

/** up to two sign-ups per role (Gether 22. 10. 2026): rally 1, rally 2, garrison 1, garrison 2 */
type Slot = KvkSignup['slot'];
type Key = `${KvkRole}-${Slot}`;
type PerKey<T> = Record<Key, T>;
const KEYS: Key[] = ['rally-1', 'rally-2', 'garrison-1', 'garrison-2'];
const keyOf = (role: KvkRole, slot: Slot): Key => `${role}-${slot}`;

const perKey = <T,>(make: (key: Key) => T): PerKey<T> =>
  Object.fromEntries(KEYS.map((key) => [key, make(key)])) as PerKey<T>;

/** the player's saved sign-ups */
type Saved = PerKey<KvkSignup | null>;

/**
 * Which form's input the form of `key` goes on with once the saved sign-ups changed: the one of the same sign-up (the
 * second one moves up when the first goes), or the same new form – a new second one becomes the first when the first is
 * withdrawn. null = it starts anew: just saved, or its sign-up is gone.
 */
const inputFrom = (key: Key, now: Saved, was: Saved): Key | null => {
  const signup = now[key];
  if (signup) return KEYS.find((k) => was[k]?.id === signup.id) ?? null;
  const role = key.split('-')[0] as KvkRole;
  const [first, second] = [keyOf(role, 1), keyOf(role, 2)];
  if (key === second) return now[first] && !was[second] ? second : null;
  if (!was[first]) return first;
  return was[second] ? null : second;
};

/** what a form would send, comparable: the note trimmed and the online times in the form's order, as saving does */
const sent = (army: ArmyDraft, note: string, budget: KvkBudget | '', online: KvkOnline[]) =>
  JSON.stringify([
    army.kind,
    army.primary,
    army.secondary,
    army.skills.primary,
    army.skills.secondary,
    note.trim(),
    budget,
    KVK_ONLINE.filter((key) => online.includes(key)),
  ]);

/**
 * The player's KvK sign-ups on /kvk – filled in exactly like "Moje marche" (Gether 12. 10. 2026: "žiadne screenshoty
 * a všetko sa dá naklikať, presne ako moje marche"), plus a note. The in-game name, then a tab for rally and one for
 * garrison (a player may sign up for both). Without a sign-up: the form – troops, commanders with their skills, note –
 * and "Prihlásiť sa a naklikať výbavu" opens the build editor. With one: its card (equipment, armaments, bonuses) with
 * "Upraviť výbavu", the pencil for the form, the note and withdrawing. Only the reviewers and the superuser see it; it
 * stays for every KvK until the player or the superuser withdraws it.
 * The form also asks a short survey (Gether 20. 10. 2026): how much the player puts into the KvK (one) and when they are
 * online (any) – a rough guess; the second sign-up starts with the answers of the first. A sign-up from before the
 * survey asks for it on its card (and the header's red "!" leads here); one survey counts for all the sign-ups.
 * Up to two sign-ups per role (Gether 22. 10. 2026: "2x rally a 2x garrison"): under the role tabs "1. prihláška" and
 * "2. prihláška" (or "+ 2. prihláška" once the first is saved); withdrawing the first makes the second the first.
 * "Vyplniť z marchu" (24. 10. 2026) fills the form from one of the player's marches and copies its build on saving.
 */
@Component({
  selector: 'app-kvk-form',
  imports: [BuildEditor, Icon, KeepFocus, MarchBuild, MarchFields, RouterLink],
  templateUrl: './kvk-form.html',
  styleUrls: ['./kvk.scss', './kvk-form.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class KvkForm {
  readonly state = input.required<KvkState>();
  /** a sign-up was added or withdrawn – the page asks for the state again */
  readonly changed = output<void>();

  private readonly api = inject(KvkApi);
  private readonly marchesApi = inject(MarchesApi);
  private readonly auth = inject(Auth);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly environment = inject(EnvironmentInjector);
  protected readonly i18n = inject(I18n);
  protected readonly t = computed(() => this.i18n.t().kvk);
  protected readonly roles = KVK_ROLES;
  protected readonly kinds = KVK_KINDS;
  protected readonly budgetChoices = KVK_BUDGETS;
  protected readonly onlineChoices = KVK_ONLINE;
  protected readonly surveyOf = (signup: KvkSignup) => surveyText(signup, this.t().survey);
  private readonly buildEditor = viewChild.required(BuildEditor);

  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly commanderData = httpResource<MarchCommander[]>(() => (this.isBrowser ? marchCommandersUrl : undefined));
  protected readonly commanders = computed(() => (this.commanderData.hasValue() ? this.commanderData.value() : []));
  protected readonly portraits = computed(() => new Map(this.commanders().map((c) => [c.name, c.icon])));

  /** the player's sign-ups – the forms start from them */
  protected readonly signups = linkedSignal<Saved>(() => {
    const all = this.state().signups;
    return perKey((key) => all.find((s) => keyOf(s.role, s.slot ?? 1) === key) ?? null);
  });
  // a computed first: the state asked again with the same name keeps what is typed
  private readonly stateName = computed(() => this.state().ingame_name);
  protected readonly savedName = linkedSignal(this.stateName);
  protected readonly ingameName = linkedSignal(this.savedName);
  /** a player without Discord signs in with the name – the server changes it on /account only */
  protected readonly nameLocked = computed(() => !!this.auth.user()?.local);
  protected readonly notes = this.perForm((key, saved) => saved[key]?.note ?? '');
  protected readonly armies = this.perForm((key, saved) => armyDraft(saved[key]));
  /** the survey of each form: its own answers, else those of another sign-up (the same player, the same KvK) */
  protected readonly budgets = this.perForm((key, saved) => this.surveyStart(key, saved).budget);
  protected readonly onlines = this.perForm((key, saved) => this.surveyStart(key, saved).online);
  /** the sign-ups whose form is open (the pencil) – one with changes stays open while another tab is shown */
  protected readonly editing = signal<readonly Key[]>([]);

  /** the tab: rally, or garrison when the player signed up only for that */
  private readonly startRole = computed<KvkRole>(() =>
    !this.state().signups.some((s) => s.role === 'rally') && this.state().signups.some((s) => s.role === 'garrison')
      ? 'garrison'
      : 'rally',
  );
  /** stays where the player is when the state is asked again */
  protected readonly role = linkedSignal<KvkRole, KvkRole>({ source: this.startRole, computation: (start, previous) => previous?.value ?? start });
  /** the first or the second sign-up of the role */
  protected readonly slot = linkedSignal<KvkRole, Slot>({ source: this.role, computation: () => 1 });
  protected readonly key = computed(() => keyOf(this.role(), this.slot()));
  protected readonly signup = computed(() => this.signups()[this.key()]);
  /** the role has its first sign-up – it may add a second one */
  protected readonly hasFirst = computed(() => !!this.signups()[keyOf(this.role(), 1)]);
  protected readonly hasSecond = computed(() => !!this.signups()[keyOf(this.role(), 2)]);
  protected readonly army = computed(() => this.armies()[this.key()]);
  protected readonly note = computed(() => this.notes()[this.key()]);
  protected readonly budget = computed(() => this.budgets()[this.key()]);
  /** one survey counts for all the sign-ups (Gether 20. 10. 2026): the shown one's, else another's; null = none yet */
  protected readonly survey = computed(() => {
    const all = this.signups();
    return [all[this.key()], ...KEYS.map((key) => all[key])].find((s) => s && !surveyMissing(s)) ?? null;
  });
  protected readonly online = computed(() => this.onlines()[this.key()]);
  /** the form shows without a sign-up and while the pencil is on */
  protected readonly formOpen = computed(() => !this.signup() || this.editing().includes(this.key()));
  /** "Rally", "Garrison 2" – the heading of the form and the withdraw button */
  protected readonly label = computed(
    () => (this.role() === 'rally' ? 'Rally' : 'Garrison') + (this.slot() > 1 ? ` ${this.slot()}` : ''),
  );

  /** the player's marches for "Vyplniť z marchu" and the build editor's "Načítať z marchu" – asked once the form or a
   *  sign-up shows for the first time */
  private readonly wantMarches = linkedSignal<boolean, boolean>({
    source: () => (this.formOpen() || !!this.signup()) && this.state().approved,
    computation: (now, previous) => now || !!previous?.value,
  });
  private readonly marchData = this.marchesApi.list(() => this.wantMarches());
  /** none while loading or when the request failed – the select stays hidden */
  private readonly ownMarches = lastAnswer(this.marchData);
  protected readonly marches = computed(() => this.ownMarches()?.marches ?? []);
  /** the march each form copies its build from on saving */
  protected readonly copies = this.perForm<March | null>(() => null);
  protected readonly copy = computed(() => this.copies()[this.key()]);
  /** the march whose copy waits for the confirmation – it would overwrite a filled form */
  protected readonly confirmCopy = signal<March | null>(null);

  protected readonly saving = signal(false);
  protected readonly saved = signal(false);
  protected readonly formError = signal<'name' | 'survey' | 'moved' | 'failed' | null>(null);
  protected readonly armyProblem = signal<ArmyError | null>(null);
  /** the sign-up (its id) whose withdraw waits for the confirmation – not its place: another one may move up into it */
  protected readonly confirmWithdraw = signal<number | null>(null);
  /** a second click must not withdraw the sign-up that moves up meanwhile */
  protected readonly withdrawing = signal(false);
  protected readonly withdrawFailed = signal(false);

  /**
   * Unsaved changes (3. 11. 2026): a form on screen differs from its saved sign-up (a new one from the empty form and
   * the survey it started with) – the route's leave guard and closing the tab ask first. A saved sign-up's form counts
   * while its pencil is on; with changes it stays so under the other tabs too (tester 25. 12. 2026: they were lost).
   */
  readonly dirty = computed(() =>
    // the name is saved with a form, here or under another tab
    ((this.formOpen() || this.editing().length > 0) && this.nameChanged()) ||
    KEYS.some((key) => (!this.signups()[key] || this.editing().includes(key)) && this.formChanged(key)),
  );

  private nameChanged(): boolean {
    return !this.nameLocked() && this.ingameName().trim() !== this.savedName();
  }

  private formChanged(key: Key): boolean {
    const signup = this.signups()[key];
    const start = this.surveyStart(key);
    const now = sent(this.armies()[key], this.notes()[key], this.budgets()[key], this.onlines()[key]);
    return now !== sent(armyDraft(signup), signup?.note ?? '', start.budget, start.online);
  }

  private openForm(key: Key): void {
    this.editing.update((open) => (open.includes(key) ? open : [...open, key]));
  }

  private closeForm(key: Key): void {
    this.editing.update((open) => open.filter((k) => k !== key));
  }

  protected readonly asMarch = asMarch;
  protected readonly built = hasBuild;

  constructor() {
    // a march changed on another device: "Vyplniť z marchu" would copy its old equipment
    reloadOnReturn(() => this.marchData.reload());
    // closing or reloading the tab with an unsaved sign-up: the browser asks in its own words; only while dirty, a clean
    // page leaves at once (and stays in the back/forward cache)
    afterNextRender(() => {
      effect(
        (onCleanup) => {
          if (!this.dirty()) return;
          onCleanup(askBeforeUnload());
        },
        { injector: this.injector },
      );
    });
  }

  /**
   * A value of every form: it begins with `start` of the saved sign-ups. When these change (one saved or withdrawn, the
   * state asked again) the unsaved input of the other forms stays – only a form whose start changed takes the new one.
   */
  private perForm<T>(start: (key: Key, saved: Saved) => T): WritableSignal<PerKey<T>> {
    return linkedSignal<Saved, PerKey<T>>({
      source: this.signups,
      computation: (saved, previous) =>
        perKey<T>((key) => {
          const value = start(key, saved);
          const from = previous ? inputFrom(key, saved, previous.source) : null;
          if (!previous || !from) return value;
          return JSON.stringify(start(from, previous.source)) === JSON.stringify(value) ? previous.value[from] : value;
        }),
    });
  }

  /** first sign-ups still waiting for their equipment (the form was changed while being saved) */
  private readonly unbuilt = new Set<Key>();

  /** one more when a save or a withdrawal starts and when it ends – an answer about the sign-ups asked before it may not
   * know it yet (the page's refresh) */
  writes = 0;

  /** nothing is being filled in or saved – the page may ask for the newest sign-ups */
  idle(): boolean {
    return !this.dirty() && !this.editing().length && !this.saving() && !this.withdrawing() && !this.buildEditor().isOpen();
  }

  /** for the route's leave guard (through the page): nothing unsaved, or the player agrees to drop it */
  canLeave(): boolean {
    return (!this.dirty() && !this.buildEditor().unsaved()) || agreeToDrop(this.i18n.t().kvk.leaveUnsaved);
  }

  /** the build editor saves into the sign-up it was opened for */
  protected readonly saveBuild = (march: March, change: MarchChange): Promise<March> => {
    const signup = march as Partial<KvkSignup>;
    this.writes++;
    return this.api.saveBuild(signup.role ?? this.role(), signup.slot ?? this.slot(), change, signup.id).then(asMarch);
  };

  protected hasRole(role: KvkRole): boolean {
    return !!this.signups()[keyOf(role, 1)];
  }

  protected showRole(role: KvkRole): void {
    this.leaveForm();
    this.role.set(role);
    this.showSlot(1);
  }

  /** another tab: an untouched form closes, one with changes waits there */
  private leaveForm(): void {
    const key = this.key();
    if (this.formOpen() && !this.formChanged(key) && !this.nameChanged() && !this.copies()[key]) this.closeForm(key);
  }

  protected showSlot(slot: Slot): void {
    this.leaveForm();
    this.slot.set(slot);
    this.formError.set(null);
    this.armyProblem.set(null);
    this.confirmWithdraw.set(null);
    this.confirmCopy.set(null);
  }

  /** "Infantry · Primary + Secondary" */
  protected marchLabel(march: March): string {
    const kind = march.kind ? `${this.i18n.t().marches.kinds[march.kind]} · ` : '';
    return kind + [march.primary, march.secondary].filter(Boolean).join(' + ');
  }

  /** a march picked in "Vyplniť z marchu": a filled form asks first (the second click, like withdrawing) */
  protected pickMarch(select: HTMLSelectElement): void {
    const march = this.marches().find((m) => String(m.id) === select.value) ?? null;
    select.value = String(this.copy()?.id ?? '');
    if (!march) {
      this.copies.update((all) => ({ ...all, [this.key()]: null }));
      return this.confirmCopy.set(null);
    }
    const army = this.army();
    if (army.kind || army.primary || army.secondary) return this.confirmCopy.set(march);
    this.copyMarch(march);
  }

  protected copyMarch(march: March): void {
    this.confirmCopy.set(null);
    this.setArmy(draftOf(march));
    this.copies.update((all) => ({ ...all, [this.key()]: march }));
  }

  protected setArmy(value: ArmyDraft): void {
    this.armies.update((all) => ({ ...all, [this.key()]: value }));
    this.armyProblem.set(null);
  }

  protected setNote(value: string): void {
    this.notes.update((all) => ({ ...all, [this.key()]: value }));
  }

  protected setBudget(value: KvkBudget): void {
    this.budgets.update((all) => ({ ...all, [this.key()]: value }));
    if (this.formError() === 'survey') this.formError.set(null);
  }

  protected toggleOnline(value: KvkOnline): void {
    this.onlines.update((all) => {
      const now = all[this.key()];
      return { ...all, [this.key()]: now.includes(value) ? now.filter((v) => v !== value) : [...now, value] };
    });
    if (this.formError() === 'survey') this.formError.set(null);
  }

  /** the answers a form starts with */
  private surveyStart(key: Key, signups: Saved = this.signups()): { budget: KvkBudget | ''; online: KvkOnline[] } {
    // the saved sign-ups – a sign-up just sent gives its answers to the other tabs
    const own = signups[key];
    const other = KEYS.map((k) => signups[k]).find((s) => s && !surveyMissing(s));
    const from = own && !surveyMissing(own) ? own : (other ?? own);
    return { budget: from?.budget ?? '', online: [...(from?.online ?? [])] };
  }

  /** the pencil: the form of the sign-up shown */
  protected edit(): void {
    this.formError.set(null);
    this.withdrawFailed.set(false);
    this.openForm(this.key());
  }

  /** "Zrušiť" in the form of a saved sign-up: back to its card, the changes dropped */
  protected cancel(): void {
    this.ingameName.set(this.savedName());
    const key = this.key();
    const signup = this.signups()[key];
    this.armies.update((all) => ({ ...all, [key]: armyDraft(signup) }));
    this.notes.update((all) => ({ ...all, [key]: signup?.note ?? '' }));
    const start = this.surveyStart(key);
    this.budgets.update((all) => ({ ...all, [key]: start.budget }));
    this.onlines.update((all) => ({ ...all, [key]: start.online }));
    this.copies.update((all) => ({ ...all, [key]: null }));
    this.confirmCopy.set(null);
    this.closeForm(key);
    this.armyProblem.set(null);
    this.formError.set(null);
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    if (this.saving()) return;
    const role = this.role();
    const slot = this.slot();
    const army = this.army();
    const copy = this.copy();
    const key = this.key();
    const tidy = (text: string) => text.split(/\s+/).filter(Boolean).join(' '); // as the server keeps it
    const name = tidy(this.ingameName());
    const input = () => ({ army: this.armies()[key], note: this.notes()[key], budget: this.budgets()[key], online: this.onlines()[key] });
    let before = JSON.stringify(input());
    this.formError.set(null);
    this.confirmCopy.set(null);
    this.armyProblem.set(null);
    const refuse = () => showInvalid(this.injector, this.host.nativeElement);
    if (!name) return this.formError.set('name'), refuse();
    const missing = armyError(army);
    if (missing) return this.armyProblem.set(missing), refuse();
    const budget = this.budget();
    const online = KVK_ONLINE.filter((key) => this.online().includes(key));
    if (!budget || !online.length) return this.formError.set('survey'), refuse();
    this.saving.set(true);
    this.writes++;
    try {
      const added = !this.signup();
      const signup = await this.saveSignup({
        id: this.signup()?.id ?? null,
        ingame_name: name,
        role,
        slot,
        kind: army.kind,
        primary: army.primary,
        secondary: army.secondary,
        primary_skills: army.skills.primary,
        secondary_skills: army.skills.secondary,
        note: this.note().trim(),
        budget,
        online,
      });
      // still filled in: not closed or switched away while it was being saved
      const open = () => this.key() === key && this.formOpen();
      const nameNow = this.ingameName();
      // its form is there, perhaps under another tab by now, and was not cancelled
      const waits = () => !this.signups()[key] || this.editing().includes(key);
      const renamed = waits() && tidy(nameNow) !== name;
      // typed in the form of another sign-up meanwhile; a cancelled form has the old name again
      const retyped = renamed || (this.formOpen() && ![name, this.savedName()].includes(tidy(nameNow)));
      if (!this.nameLocked()) this.savedName.set(name);
      this.ingameName.set(retyped ? nameNow : this.savedName());
      // the sign-up saved the in-game name on the player too (/account, the forum), and the survey: the header drops its red "!"
      if (this.auth.needsName() || this.auth.needsSurvey() || (this.auth.user() && !this.nameLocked() && name !== this.auth.user()?.ingame_name)) this.auth.reload();
      // the saved sign-up fills its form again: what was typed meanwhile is put back and the form stays open
      const store = (saved: KvkSignup) => {
        const now = input();
        const typed = waits() && JSON.stringify(now) !== before;
        const march = this.copies()[key];
        this.store(saved);
        if (!typed) {
          before = JSON.stringify(input()); // as the server keeps it (the note trimmed…)
          return false;
        }
        this.armies.update((all) => ({ ...all, [key]: now.army }));
        this.notes.update((all) => ({ ...all, [key]: now.note }));
        this.budgets.update((all) => ({ ...all, [key]: now.budget }));
        this.onlines.update((all) => ({ ...all, [key]: now.online }));
        this.copies.update((all) => ({ ...all, [key]: march }));
        this.openForm(key);
        return true;
      };
      let typed = store(signup);
      if (renamed) this.openForm(key);
      // "Vyplniť z marchu": the march's build and armaments, checked by the server like the build editor's
      // as the march is now: its equipment may have been changed on /marches meanwhile – unless it is another march by now
      const newest = this.marches().find((m) => m.id === copy?.id && m.kind === copy.kind && m.primary === copy.primary && m.secondary === copy.secondary);
      const change = copy && buildChange(newest ?? copy);
      let copied = false;
      if (change) {
        try {
          typed = store(await this.api.saveBuild(role, slot, change, signup.id));
          copied = true;
        } catch {
          // the sign-up is saved – the build editor below lets the player click the build instead
        }
      }
      this.copies.update((all) => ({ ...all, [key]: all[key] === copy ? null : all[key] }));
      if (added) this.changed.emit();
      if (typed || renamed || (open() && this.ingameName().trim() !== name)) {
        this.openForm(key);
        if (added) this.unbuilt.add(key);
        return;
      }
      const waiting = this.unbuilt.delete(key) && !hasBuild(signup);
      const first = added || waiting;
      // another sign-up's form opened meanwhile stays
      this.closeForm(key);
      this.saved.set(true);
      setTimeout(() => this.saved.set(false), 3000);
      if ((first || copy) && !copied) {
        // like a new march, or a copied one the server does not take (no ATK, DEF and HP, two gold or blue
        // inscriptions on one armament from before v1.56.6): its equipment and armaments right away; the card's button gets the focus back
        afterNextRender(
          () => {
            // the page shows the reviewers' list by now: a modal inside the hidden form would only block the page
            // – and neither may it cover another sign-up being filled in
            if (this.host.nativeElement.hidden || this.key() !== key) return;
            const button = this.host.nativeElement.querySelector<HTMLElement>('.kvk-card .march__build');
            this.buildEditor().open(asMarch(signup), button);
            // what the server would not take as it is: in the editor, which says what to fix
            if (copy && hasBuild(newest ?? copy)) this.buildEditor().load(newest ?? copy);
          },
          { injector: this.injector },
        );
      }
    } catch (error) {
      this.formError.set(error instanceof HttpErrorResponse && error.status === 409 ? 'moved' : 'failed');
    } finally {
      this.saving.set(false);
    }
  }

  /** A new sign-up refused because there is one already: the same as this form = the first answer got lost on the way
   * and the player sent it again – saved, not changed elsewhere. */
  private async saveSignup(form: SignupForm): Promise<KvkSignup> {
    try {
      return await this.api.saveSignup(form);
    } catch (error) {
      if (form.id !== null || !(error instanceof HttpErrorResponse) || error.status !== 409) throw error;
      const state = await this.api.loadState().catch(() => null);
      const there = state?.signups.find((s) => s.role === form.role && s.slot === form.slot);
      const { id: _id, ingame_name: name, ...sent } = form;
      // the name corrected before sending again was not saved (without Discord it is not changed here at all)
      const same = there && (this.nameLocked() || state?.ingame_name === name) && (Object.keys(sent) as (keyof typeof sent)[]).every((k) => JSON.stringify(there[k]) === JSON.stringify(sent[k]));
      if (!same) throw error;
      return there;
    }
  }

  /** a sign-up saved by the form or the build editor */
  protected store(signup: KvkSignup | March): void {
    const saved = signup as KvkSignup;
    this.writes++;
    const key = keyOf(saved.role ?? this.role(), saved.slot ?? this.slot());
    this.signups.update((all) => {
      const next = { ...all, [key]: { ...(all[key] ?? {}), ...signup } as KvkSignup };
      // the form's survey goes to the other sign-ups too, as on the server
      if (saved.budget && saved.online?.length) {
        for (const other of KEYS) {
          if (other !== key && next[other]) next[other] = { ...next[other]!, budget: saved.budget, online: saved.online };
        }
      }
      return next;
    });
  }

  /** the player's sign-up shown; the second one of the role moves up when the first goes, as on the server */
  protected async withdraw(): Promise<void> {
    const role = this.role();
    const slot = this.slot();
    const signup = this.signup();
    if (!signup || this.withdrawing()) return;
    this.withdrawing.set(true);
    this.writes++;
    this.withdrawFailed.set(false);
    try {
      await this.api.withdraw(role, slot, signup.id);
      this.writes++;
      this.confirmWithdraw.set(null);
      const [first, second] = [keyOf(role, 1), keyOf(role, 2)];
      if (slot === 1) {
        this.signups.update((all) => ({ ...all, [first]: all[second] && { ...all[second]!, slot: 1 }, [second]: null }));
      } else {
        this.signups.update((all) => ({ ...all, [second]: null }));
      }
      // a form open for the second sign-up goes up with it
      const moves = slot === 1 && this.editing().includes(second);
      // – and one open for the first stays when only the second goes
      if (slot === 1) this.closeForm(first);
      this.closeForm(second);
      if (moves) this.openForm(first);
      // the forms follow the sign-ups (perForm); the other role opened meanwhile stays as it is
      if (this.role() === role) {
        this.slot.set(1);
      }
      this.changed.emit();
      focusWhenLost(this.environment, () => [document.getElementById('kvk-form-title')]);
    } catch {
      this.withdrawFailed.set(true);
    } finally {
      this.withdrawing.set(false);
    }
  }
}
