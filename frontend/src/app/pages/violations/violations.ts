import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, EnvironmentInjector, computed, inject, linkedSignal, signal } from '@angular/core';
import { I18n } from '../../core/i18n/i18n';
import { monthStyle } from '../../core/i18n/dates';
import { kingdomDay } from '../../core/kingdom-zone';
import { UnsavedWork } from '../../core/unsaved';
import { Icon } from '../../shared/icon';
import { KeepFocus, focusWhenLost, nextInPlace, showInvalid } from '../../shared/keep-focus';
import { dropReload, lastAnswer } from '../../shared/last-answer';
import { reloadOnReturn } from '../../shared/reload-on-return';
import { StrikeMarks } from './strike-marks';
import { fold } from '../../shared/search';
import { plural } from '../reminders/format';
import { VIOLATION_TEXTS } from './texts';
import {
  ViolationData,
  ViolationLevel,
  ViolationPlayer,
  ViolationRules,
  ViolationsApi,
  addDays,
  levelOf,
  nextLevel,
} from './violations-api';

type Filter = 'active' | 'cards' | 'all';

/**
 * The Správa tab of /violations (Gether 18. 11. 2026: "pridávanie priestupkov pre hráčov s nejakým časom a stupňovaním
 * a časovým resetom, všetko dynamické a nastaviteľné"; the same day strikes instead of yellow cards): the rules and the
 * description for the players (the superadmin edits them), a form for a new violation with the strike it will get, and
 * the players with their standing and the history of their violations.
 */
@Component({
  selector: 'app-violations',
  imports: [Icon, KeepFocus, StrikeMarks],
  templateUrl: './violations.html',
  styleUrl: './violations.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Violations {
  private readonly i18n = inject(I18n);
  protected readonly x = computed(() => VIOLATION_TEXTS[this.i18n.lang()]);
  private readonly api = inject(ViolationsApi);
  private readonly injector = inject(EnvironmentInjector);
  protected readonly data = this.api.data(() => true);
  protected readonly answer = lastAnswer<ViolationData>(this.data);

  /** the rows as loaded, a card added or deleted here replaces its player's row at once */
  protected readonly players = linkedSignal<ViolationPlayer[]>(() => this.answer()?.players ?? []);
  protected readonly rules = linkedSignal<ViolationRules | null>(() => this.answer()?.rules ?? null);
  protected readonly editRules = computed(() => !!this.answer()?.edit_rules);

  // ---------------------------------------------------------------- the list
  protected readonly filters: Filter[] = ['active', 'cards', 'all'];
  protected readonly filter = signal<Filter>('active');
  protected readonly search = signal('');
  protected readonly open = signal<number | null>(null);
  protected readonly confirming = signal<number | null>(null);
  protected readonly deleteFailed = signal(false);

  protected readonly shown = computed(() => {
    const query = fold(this.search());
    const filter = this.filter();
    return this.players().filter(
      (p) =>
        (filter === 'all' || (filter === 'cards' ? p.cards.length > 0 : p.level > 0)) &&
        (!query || fold(p.name).includes(query)),
    );
  });
  protected readonly counts = computed(() => {
    const all = this.players();
    return { active: all.filter((p) => p.level > 0).length, cards: all.filter((p) => p.cards.length).length, all: all.length };
  });

  // ---------------------------------------------------------------- a new card
  /** the kingdom's day (the server's), YYYY-MM-DD – no card in the future; asked again, the page may stay open overnight */
  protected today(): string {
    return kingdomDay();
  }
  protected readonly player = signal<number | null>(null);
  /** null = not picked: today, also on a page left open past midnight */
  protected readonly picked = signal<string | null>(null);
  protected day(): string {
    return this.picked() ?? this.today();
  }
  /** the oldest day the server takes: an older violation is deleted the same night */
  protected oldest(): string {
    return addDays(this.today(), -(this.rules()?.keep_days ?? 3650));
  }
  protected readonly validDay = () => !!this.day() && this.day() <= this.today() && this.day() >= this.oldest();
  protected readonly reason = signal('');
  protected readonly adding = signal(false);
  protected readonly addState = signal<'added' | 'invalid' | 'twice' | 'left' | 'failed' | null>(null);
  /** who the form offers: the server takes a violation of an approved player only */
  protected readonly candidates = computed(() => this.players().filter((p) => p.approved));
  /** "Bude to 2. strike – Kick z aliancie (14 dní)" */
  protected readonly preview = computed(() => {
    const rules = this.rules();
    const row = this.players().find((p) => p.id === this.player());
    if (!rules || !row || !this.validDay()) return '';
    const level = levelOf(rules.levels, nextLevel(row.cards, this.day(), rules));
    return level ? this.x().add.preview.replace('{level}', this.describe(level)) : '';
  });

  // ---------------------------------------------------------------- the rules
  protected readonly editing = signal(false);
  protected readonly draft = signal<ViolationRules | null>(null);
  protected readonly rulesState = signal<'saved' | 'invalid' | 'keepShort' | 'changed' | 'failed' | null>(null);
  /** the rules the form stands on */
  private seen: ViolationRules | null = null;
  protected readonly savingRules = signal(false);

  constructor() {
    // another manager may have written the same offence meanwhile
    reloadOnReturn(() => this.data.reload());
    inject(UnsavedWork).watch(
      () => !!this.reason().trim() || (this.editing() && JSON.stringify(this.draft()) !== JSON.stringify(this.rules())),
    );
  }

  /** opens or closes the history of a player; "Naozaj zmazať?" does not wait in a closed one */
  protected toggle(id: number): void {
    this.confirming.set(null);
    this.open.set(this.open() === id ? null : id);
  }

  protected describe(level: ViolationLevel): string {
    const days = level.days ? ` (${this.x().days.replace('{n}', String(level.days))})` : '';
    return `${level.name}${level.penalty ? ' – ' + level.penalty : ''}${days}`;
  }

  protected levelName(n: number): string {
    return levelOf(this.rules()?.levels ?? [], n)?.name ?? '';
  }

  protected strikeCount(): number {
    return this.rules()?.levels.length ?? 0;
  }

  protected strikeLabel(n: number): string {
    const of = this.strikeCount();
    return this.x().strike.replace('{n}', String(Math.min(n, of))).replace('{of}', String(of));
  }

  /** the first clean day → the last day the strike holds */
  protected lastDay(resetOn: string): string {
    return this.date(addDays(resetOn, -1));
  }

  protected date(iso: string): string {
    return new Intl.DateTimeFormat(this.i18n.locale(), { day: 'numeric', month: monthStyle(this.i18n.locale()), year: 'numeric' }).format(
      new Date(iso + 'T12:00:00'),
    );
  }

  protected cardCount(n: number): string {
    return plural(n, this.x().list.cards);
  }

  protected summary(rules: ViolationRules): string {
    return rules.reset_days ? this.x().reset.replace('{days}', String(rules.reset_days)) : this.x().resetNow;
  }

  protected keep(rules: ViolationRules): string {
    return this.x().rules.keep.replace('{days}', String(rules.keep_days));
  }

  protected async add(event: Event): Promise<void> {
    event.preventDefault();
    const player = this.player();
    const reason = this.reason().trim();
    this.addState.set(null);
    if (!player || !reason || !this.validDay()) {
      this.addState.set('invalid');
      showInvalid(this.injector, event.target as HTMLElement);
      return;
    }
    if (this.adding()) return;
    this.adding.set(true);
    try {
      const row = await this.api.add(player, this.day(), reason);
      this.replace(row);
      if (this.reason().trim() === reason) this.reason.set(''); // the next one typed meanwhile stays
      this.open.set(row.id);
      // a violation already expired, or another player searched for: the new one must be seen in the list
      if (!this.shown().some((p) => p.id === row.id)) {
        this.search.set('');
        if (this.filter() === 'active' && !row.level) this.filter.set('cards');
      }
      this.addState.set('added');
    } catch (error) {
      const refused = error instanceof HttpErrorResponse && error.status === 400;
      const twice = refused && error.error?.reason === 'twice';
      // the approval was taken back since the list was loaded
      const left = refused && !!error.error?.player;
      if (twice || left) this.data.reload();
      this.addState.set(twice ? 'twice' : left ? 'left' : refused ? 'invalid' : 'failed');
    } finally {
      this.adding.set(false);
    }
  }

  protected async remove(cardId: number): Promise<void> {
    if (this.confirming() !== cardId) {
      this.confirming.set(cardId);
      return;
    }
    this.deleteFailed.set(false);
    try {
      const row = await this.api.remove(cardId);
      this.replace(row);
      this.confirming.set(null);
      // the button went with the violation: on to the player's next one, or the search
      focusWhenLost(this.injector, () => [
        document.querySelector<HTMLElement>(`#vio-cards-${row.id} .card__delete`),
        document.querySelector<HTMLElement>('.list__search input'),
      ]);
    } catch (error) {
      // deleted in another tab: the list as the server has it
      if (error instanceof HttpErrorResponse && error.status === 404) {
        this.confirming.set(null);
        this.data.reload();
        return;
      }
      this.deleteFailed.set(true);
    }
  }

  private replace(row: ViolationPlayer): void {
    dropReload(this.data);
    this.players.update((rows) => rows.map((p) => (p.id === row.id ? row : p)));
  }

  protected startEdit(): void {
    const rules = this.rules();
    if (!rules) return;
    this.seen = rules;
    this.draft.set({ ...rules, levels: rules.levels.map((l) => ({ ...l })) });
    this.rulesState.set(null);
    this.editing.set(true);
  }

  protected setRule(key: 'reset_days' | 'keep_days', value: string): void {
    this.draft.update((d) => (d ? { ...d, [key]: Number(value) } : d));
  }

  protected setDescription(value: string): void {
    this.draft.update((d) => (d ? { ...d, description: value } : d));
  }

  protected setLevel(i: number, key: keyof ViolationLevel, value: string): void {
    this.draft.update((d) =>
      d ? { ...d, levels: d.levels.map((l, j) => (j === i ? { ...l, [key]: key === 'days' ? Number(value) : value } : l)) } : d,
    );
  }

  protected addLevel(): void {
    this.draft.update((d) => (d ? { ...d, levels: [...d.levels, { name: '', penalty: '', days: 0 }] } : d));
  }

  protected removeLevel(i: number): void {
    const next = nextInPlace(this.injector, '.rules__remove', '.rules__add');
    this.draft.update((d) => (d && d.levels.length > 1 ? { ...d, levels: d.levels.filter((_, j) => j !== i) } : d));
    next();
  }

  /** a violation deleted while its strike still holds would end the strike early (the server refuses it too) */
  private keepAtLeast(rules: ViolationRules): number {
    return Math.min(3650, rules.reset_days + Math.max(...rules.levels.map((l) => l.days)));
  }

  protected rulesText(state: NonNullable<ReturnType<typeof this.rulesState>>): string {
    const draft = this.draft();
    return this.x().rules[state].replace('{n}', String(draft ? this.keepAtLeast(draft) : ''));
  }

  /** saved elsewhere meanwhile: what was not changed here takes the new values, the superadmin checks and saves again */
  private takeOver(now: ViolationRules): void {
    const seen = this.seen;
    const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
    this.draft.update((d) => {
      if (!d || !seen) return d;
      const pick = <K extends keyof ViolationRules>(key: K) => (same(d[key], seen[key]) ? now[key] : d[key]);
      return {
        reset_days: pick('reset_days'),
        keep_days: pick('keep_days'),
        description: pick('description'),
        levels: pick('levels').map((l) => ({ ...l })),
      };
    });
    this.seen = now;
    this.rules.set(now);
    this.rulesState.set('changed');
  }

  protected async saveRules(event: Event): Promise<void> {
    event.preventDefault();
    const draft = this.draft();
    if (!draft) return;
    const whole = (n: number, min: number) => Number.isInteger(n) && n >= min && n <= 3650;
    const ok =
      whole(draft.reset_days, 0) &&
      whole(draft.keep_days, 30) &&
      draft.levels.length > 0 &&
      draft.levels.every((l) => l.name.trim() && whole(l.days, 0));
    if (!ok) {
      this.rulesState.set('invalid');
      return;
    }
    if (draft.keep_days < this.keepAtLeast(draft)) {
      this.rulesState.set('keepShort');
      return;
    }
    if (this.savingRules()) return;
    this.savingRules.set(true);
    this.rulesState.set(null);
    const sent = JSON.stringify(draft);
    try {
      const saved = await this.api.saveRules({
        ...draft,
        description: draft.description.trim(),
        levels: draft.levels.map((l) => ({ name: l.name.trim(), penalty: l.penalty.trim(), days: l.days })),
      }, this.seen);
      this.seen = saved;
      this.rules.set(saved);
      if (JSON.stringify(this.draft()) === sent) {
        this.editing.set(false);
        this.rulesState.set('saved');
      } // else: changed meanwhile, the form stays open with it
      // the levels and dates of every player follow the new rules
      this.data.reload();
    } catch (error) {
      const now: ViolationRules | undefined = error instanceof HttpErrorResponse && error.status === 409 ? error.error?.rules : undefined;
      if (now) this.takeOver(now);
      else this.rulesState.set(error instanceof HttpErrorResponse && error.status === 400 ? 'invalid' : 'failed');
    } finally {
      this.savingRules.set(false);
    }
  }
}
