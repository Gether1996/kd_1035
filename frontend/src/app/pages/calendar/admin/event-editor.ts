import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  DestroyRef,
  ElementRef,
  EnvironmentInjector,
  afterNextRender,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  viewChild,
} from '@angular/core';
import {
  EventFields,
  EventsAdminApi,
  FieldErrors,
  ManageData,
  ManagedEvent,
  TimeBasis,
  movedTo,
} from '../../../core/events-admin-api';
import { ENABLED_LANGS, I18n } from '../../../core/i18n/i18n';
import { dayMonthOfIso } from '../../../core/i18n/dates';
import { LANGS, Lang } from '../../../core/i18n/langs';
import { EventIcon } from '../../../shared/event-icon';
import { showInvalid } from '../../../shared/keep-focus';
import { UnsavedWork } from '../../../core/unsaved';
import { Icon } from '../../../shared/icon';
import { gone } from '../../../core/gone';
import { EVENING_BEFORE, leadOrder, plural, reminderLabel } from '../../reminders/format';
import { ourZone } from '../../../core/kingdom-zone';
import { KINGDOM_ZONE, toInstant, wallClock, zoneOf } from './zone';
import { pick } from '../../../core/i18n/pick';

export type Kind = 'once' | 'repeat' | 'irregular';

/** times offered to players to pick from (plus the ones the event already has) */
const PLAYER_PRESETS = [5, 10, 15, 30, 60, 180, 720, 1440, 2880, EVENING_BEFORE];
const MAX_OFFERED = 6;
const REPEAT_PRESETS = [7, 14, 28, 56];
/** the day the server keeps for "no date yet" (NOT_PLANNED in backend/kingdom/event_templates.py): any other past day
 * would go into the event's history as a real date */
const NOT_PLANNED_DAY = '2026-10-01';

const nameKey = (lang: Lang) => `name_${lang}` as const;

/** "1 d 2 h 30 min" → minutes; null when a part is not a whole number ≥ 0. Empty fields = 0. */
export function durationMinutes(days: string, hours: string, minutes: string): number | null {
  const parts = [days, hours, minutes].map((value) => (value.trim() ? Number(value) : 0));
  if (parts.some((n) => !Number.isInteger(n) || n < 0)) return null;
  return parts[0] * 1440 + parts[1] * 60 + parts[2];
}

export function kindOf(event: ManagedEvent | null): Kind {
  if (!event) return 'once';
  return event.irregular ? 'irregular' : event.repeat_days ? 'repeat' : 'once';
}

/**
 * Create or edit a kingdom event (superusers, in the calendar): the same fields and rules as the Django admin, laid
 * out for people – a picture for the icon, the kind of repeat, the start in our time or in UTC with the other one
 * shown, Discord and player reminders as chips. The server validates again and its errors show at the fields.
 */
@Component({
  selector: 'app-event-editor',
  imports: [Icon, EventIcon],
  templateUrl: './event-editor.html',
  styleUrl: './event-editor.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventEditor {
  readonly data = input.required<ManageData>();
  /** null = a new event */
  readonly event = input<ManagedEvent | null>(null);
  /** a new event: the day clicked in the calendar (YYYY-MM-DD) */
  readonly day = input<string | null>(null);
  /** a name is asked for in each language of the website */
  readonly langs = input<readonly Lang[]>(ENABLED_LANGS);
  readonly closed = output<void>();
  /** saved or deleted – the calendar loads again */
  readonly changed = output<void>();

  private readonly api = inject(EventsAdminApi);
  protected readonly i18n = inject(I18n);
  protected readonly t = computed(() => this.i18n.t().eventAdmin);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  protected readonly kinds: Kind[] = ['once', 'repeat', 'irregular'];
  protected readonly bases: TimeBasis[] = ['local', 'utc'];
  protected readonly repeatPresets = REPEAT_PRESETS;

  // ---------------------------------------------------------------- the form

  protected readonly nameKey = nameKey;
  /** the required name, shown where another language has none: the Slovak one, on a website without Slovak its own */
  protected readonly mainLang = computed<Lang>(() => (this.langs().includes('sk') ? 'sk' : this.langs()[0]));
  protected readonly names = linkedSignal<Record<Lang, string>>(() => {
    const event = this.event();
    const names = { sk: event?.name_sk ?? '', cs: event?.name_cs ?? '', en: event?.name_en ?? '' };
    // without an English name the English website shows the Slovak one – that is the name to edit
    names[this.mainLang()] = pick(event, 'name', this.mainLang());
    return names;
  });
  protected readonly name = computed(() => this.names()[this.mainLang()].trim());
  protected readonly icon = linkedSignal(() => this.event()?.icon ?? '');
  protected readonly kind = linkedSignal<Kind>(() => kindOf(this.event()));
  protected readonly every = linkedSignal(() => String(this.event()?.repeat_days || 14));
  protected readonly until = linkedSignal(() => this.event()?.until ?? '');
  protected readonly basis = linkedSignal<TimeBasis>(() => this.event()?.time_basis ?? 'local');
  /** the start on the wall clock of the time basis; an irregular event without a date has only its usual hour */
  private readonly when = linkedSignal(() => {
    const event = this.event();
    if (!event)
      return { date: this.day() ?? wallClock(Date.now(), KINGDOM_ZONE).date, time: '20:00' };
    const zone = zoneOf(event.time_basis);
    if (event.irregular) {
      return event.next_start
        ? wallClock(event.next_start, zone)
        : { date: '', time: event.usual_time };
    }
    return wallClock(event.starts_at, zone);
  });
  protected readonly date = linkedSignal(() => this.when().date);
  protected readonly time = linkedSignal(() => this.when().time);
  private readonly length = linkedSignal(() => {
    const minutes = this.event()?.duration_minutes ?? 60;
    const part = (n: number) => (n ? String(n) : '');
    return {
      days: part(Math.floor(minutes / 1440)),
      hours: part(Math.floor((minutes % 1440) / 60)),
      minutes: part(minutes % 60),
    };
  });
  protected readonly durDays = linkedSignal(() => this.length().days);
  protected readonly durHours = linkedSignal(() => this.length().hours);
  protected readonly durMinutes = linkedSignal(() => this.length().minutes);
  protected readonly notify = linkedSignal(() => this.event()?.notify_discord ?? false);
  protected readonly reminders = linkedSignal(() => this.event()?.reminders ?? [EVENING_BEFORE]);
  protected readonly mention = linkedSignal(() => this.event()?.mention_role ?? true);
  protected readonly roleId = linkedSignal(() => this.event()?.mention_role_id ?? '');
  protected readonly message = linkedSignal(() => this.event()?.message ?? '');
  protected readonly offered = linkedSignal(() => this.event()?.player_reminders ?? [EVENING_BEFORE, 180]);
  protected readonly guide = linkedSignal(() => this.event()?.guide ?? null);
  protected readonly web = linkedSignal(() => this.event()?.show_on_web ?? true);
  protected readonly active = linkedSignal(() => this.event()?.is_active ?? true);

  protected readonly errors = signal<FieldErrors>({});
  protected readonly state = signal<'failed' | 'error' | 'moved' | null>(null);
  protected readonly busy = signal(false);
  protected readonly confirming = signal(false);

  // ---------------------------------------------------------------- derived

  protected readonly title = computed(() => this.name() || this.t().newTitle);
  protected readonly iconUrl = computed(
    () => this.data().icons.find((i) => i.slug === this.icon())?.url ?? null,
  );
  private readonly zone = computed(() => zoneOf(this.basis()));
  private readonly start = computed(() => toInstant(this.date(), this.time(), this.zone()));
  /** ", CET" – which "our time" it is on the picked day, for players of many countries */
  protected readonly ourZone = computed(() => ourZone(this.i18n.locale(), this.start() ?? undefined));
  /** the same moment in the other time: "= UTC 18:00" or "= 02:00 náš čas" (with the day when it differs) */
  protected readonly other = computed(() => {
    const start = this.start();
    if (!start) return '';
    const t = this.t();
    const local = this.basis() === 'local';
    const shown = wallClock(start, local ? 'UTC' : KINGDOM_ZONE);
    const day =
      shown.date === this.date()
        ? ''
        : `${dayMonthOfIso(shown.date, this.i18n.locale())} `;
    const time = local ? `UTC ${day}${shown.time}` : `${day}${shown.time} ${t.zones.local}${this.ourZone()}`;
    return t.other.replace('{time}', time);
  });
  protected readonly duration = computed(() =>
    durationMinutes(this.durDays(), this.durHours(), this.durMinutes()),
  );
  /** the usual times and any other the event has (typed in on /reminders → Kanál or in the admin) */
  protected readonly reminderChoices = computed(() =>
    [...new Set([...this.data().reminder_choices, ...(this.event()?.reminders ?? [])])].sort(
      (a, b) => leadOrder(b) - leadOrder(a),
    ),
  );
  protected readonly playerChoices = computed(() =>
    [...new Set([...PLAYER_PRESETS, ...this.offered()])].sort((a, b) => leadOrder(a) - leadOrder(b)),
  );
  protected readonly offeredFull = computed(() => this.offered().length >= MAX_OFFERED);
  protected readonly players = computed(() => {
    const event = this.event();
    return event ? plural(event.players, this.t().players) : '';
  });

  /** everything the form says, to compare with what it opened with */
  private readonly filled = computed(() =>
    JSON.stringify([
      this.names(),
      this.icon(),
      this.kind(),
      this.every(),
      this.until(),
      this.basis(),
      this.date(),
      this.time(),
      this.durDays(),
      this.durHours(),
      this.durMinutes(),
      this.notify(),
      this.reminders(),
      this.mention(),
      this.roleId(),
      this.message(),
      this.offered(),
      this.guide(),
      this.web(),
      this.active(),
    ]),
  );
  /** a signal: UnsavedWork watches it */
  private readonly untouched = signal('');

  // the environment's: the answer can come after the dialog is gone
  private readonly injector = inject(EnvironmentInjector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  constructor() {
    inject(UnsavedWork).watch(() => !!this.untouched() && this.filled() !== this.untouched());
    const doc = inject(DOCUMENT);
    afterNextRender(() => {
      this.untouched.set(this.filled());
      const dialog = this.dialog().nativeElement;
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
      doc.body.style.overflow = 'hidden';
    });
    inject(DestroyRef).onDestroy(() => (doc.body.style.overflow = ''));
  }

  protected label(minutes: number): string {
    return reminderLabel(minutes, this.i18n.t().reminders);
  }

  /** "Názov (SK)", "Name (EN)" */
  protected nameLabel(lang: Lang): string {
    return this.t().nameSk.replace(LANGS.sk.label, LANGS[lang].label);
  }

  protected setName(lang: Lang, value: string): void {
    this.names.update((names) => ({ ...names, [lang]: value }));
  }

  protected error(field: keyof FieldErrors): string {
    return this.errors()[field]?.[0] ?? '';
  }

  protected toggleIn(list: 'reminders' | 'offered', minutes: number): void {
    const target = this[list];
    target.update((values) =>
      values.includes(minutes)
        ? values.filter((m) => m !== minutes)
        : [...values, minutes].sort((a, b) => leadOrder(b) - leadOrder(a)),
    );
  }

  protected guideTitle(guide: ManageData['guides'][number]): string {
    const title = pick(guide, 'title', this.i18n.lang());
    return guide.published ? title : `${title} (${this.t().unpublished})`;
  }

  protected setGuide(value: string): void {
    this.guide.set(value ? Number(value) : null);
  }

  /** ✕, "Zrušiť" and Esc: changes that are not saved are not dropped without asking */
  protected discard(event?: Event): void {
    if (this.filled() !== this.untouched() && !confirm(this.i18n.t().leaveUnsaved)) return event?.preventDefault();
    if (!event) this.close();
  }

  protected close(): void {
    const dialog = this.dialog().nativeElement;
    if (dialog.open && typeof dialog.close === 'function') dialog.close();
    else this.closed.emit();
  }

  /** the event's date after a save refused because it was changed elsewhere */
  private readonly moved = signal<ReturnType<typeof movedTo>>(null);
  protected readonly movedText = computed(() => {
    const at = this.moved()?.next_start;
    const shown = at
      ? new Intl.DateTimeFormat(this.i18n.locale(), { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(at))
      : '–';
    return this.t().moved.replace('{date}', shown);
  });

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    if (this.busy()) return; // aria-disabled: the button keeps the keyboard focus
    const fields = this.fields();
    if (!fields) return;
    this.busy.set(true);
    this.state.set(null);
    try {
      const current = this.event();
      if (current) {
        const changes = this.changes(current, fields);
        const was = this.moved()?.starts_at ?? current.starts_at;
        await this.api.update(current.id, 'starts_at' in changes ? { ...changes, was } : changes);
      }
      else await this.api.create(fields);
      this.changed.emit();
      this.close();
    } catch (error) {
      this.failed(error);
    } finally {
      this.busy.set(false);
    }
  }

  protected async remove(): Promise<void> {
    const current = this.event();
    if (!current || this.busy()) return;
    if (!this.confirming()) {
      this.confirming.set(true);
      return;
    }
    this.busy.set(true);
    this.state.set(null);
    try {
      await gone(this.api.remove(current.id));
      this.changed.emit();
      this.close();
    } catch (error) {
      this.failed(error);
    } finally {
      this.busy.set(false);
    }
  }

  /** Only what was changed here: the rest may have been changed elsewhere since the calendar was loaded (the channel on
   * /reminders, a new date) and must not go back. */
  private changes(event: ManagedEvent, fields: Partial<EventFields>): Partial<EventFields> {
    const when = this.when();
    const moved = this.date() !== when.date || this.time() !== when.time || this.basis() !== event.time_basis;
    const same = (key: keyof EventFields) =>
      key === 'starts_at' ? !moved : JSON.stringify(fields[key] ?? '') === JSON.stringify(event[key] ?? '');
    return Object.fromEntries(Object.entries(fields).filter(([key]) => !same(key as keyof EventFields)));
  }

  /** What goes to the server, or null after marking the fields that need fixing. */
  private fields(): Partial<EventFields> | null {
    const t = this.t();
    const errors: FieldErrors = {};
    const kind = this.kind();
    const every = Number(this.every());
    const duration = this.duration();
    if (!this.name()) errors[nameKey(this.mainLang())] = [t.required];
    if (kind === 'repeat' && !(Number.isInteger(every) && every >= 1 && every <= 32767))
      errors.repeat_days = [t.invalid];
    if (duration === null) errors.duration_minutes = [t.invalid];
    // an irregular event may stay without a date; then only its usual hour counts
    const noDate = kind === 'irregular' && !this.date();
    let start = noDate
      ? toInstant(NOT_PLANNED_DAY, this.time(), this.zone())
      : this.start();
    if (!start) {
      errors.starts_at = [t.required];
      start = '';
    }
    this.errors.set(errors);
    if (Object.keys(errors).length) {
      this.state.set('failed');
      showInvalid(this.injector, this.host);
      return null;
    }
    const names = Object.fromEntries(
      this.langs().map((lang) => [nameKey(lang), this.names()[lang].trim()]),
    ) as Partial<Record<ReturnType<typeof nameKey>, string>>;
    return {
      // always needed by the server: a website without Slovak keeps the event's own, a new event takes the name shown
      name_sk: this.event()?.name_sk || this.name(),
      ...names,
      icon: this.icon(),
      message: this.message(),
      starts_at: start,
      duration_minutes: duration ?? 0,
      repeat_days: kind === 'repeat' ? every : 0,
      until: kind === 'repeat' && this.until() ? this.until() : null,
      irregular: kind === 'irregular',
      time_basis: this.basis(),
      reminders: this.reminders(),
      notify_discord: this.notify(),
      mention_role: this.mention(),
      mention_role_id: this.roleId().trim(),
      show_on_web: this.web(),
      player_reminders: this.offered(),
      guide: this.guide(),
      is_active: this.active(),
    };
  }

  private failed(error: unknown): void {
    const now = movedTo(error);
    if (now) {
      this.moved.set(now);
      this.state.set('moved');
      this.changed.emit(); // the calendar behind shows it too
      return;
    }
    if (
      error instanceof HttpErrorResponse &&
      error.status === 400 &&
      error.error &&
      typeof error.error === 'object'
    ) {
      this.errors.set(error.error as FieldErrors);
      this.state.set('failed');
      showInvalid(this.injector, this.host);
    } else {
      this.state.set('error');
    }
  }
}
