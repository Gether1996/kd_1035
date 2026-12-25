import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { EventsAdminApi, ManageData, ManagedEvent, movedTo } from '../../../core/events-admin-api';
import { I18n } from '../../../core/i18n/i18n';
import { dayMonthOf, dayMonthOfIso } from '../../../core/i18n/dates';
import { EventIcon } from '../../../shared/event-icon';
import { Icon } from '../../../shared/icon';
import { UnsavedWork } from '../../../core/unsaved';
import { ourZone } from '../../../core/kingdom-zone';
import { KINGDOM_ZONE, toInstant, wallClock, zoneOf } from './zone';
import { pick } from '../../../core/i18n/pick';

/**
 * The quick way to give an irregular event (Silk Road, Shadow Legion…) its next date: pick the event, the day
 * (prefilled with the day clicked in the calendar) and the time – its usual hour is prefilled, in our time or in UTC
 * as the event keeps it. A date set before is replaced; it can also be cancelled.
 */
@Component({
  selector: 'app-date-dialog',
  imports: [Icon, EventIcon],
  templateUrl: './date-dialog.html',
  styleUrl: './date-dialog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DateDialog {
  readonly data = input.required<ManageData>();
  /** the day clicked in the calendar (YYYY-MM-DD) */
  readonly day = input<string | null>(null);
  /** the event to set (from its dialog or the list); null = the first one */
  readonly eventId = input<number | null>(null);
  readonly closed = output<void>();
  readonly changed = output<void>();
  /** "Iný event v tento deň": the editor for a new event on the day */
  readonly create = output<string | null>();

  private readonly api = inject(EventsAdminApi);
  protected readonly i18n = inject(I18n);
  protected readonly t = computed(() => this.i18n.t().eventAdmin);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  /** as it was when the dialog opened: a reload meanwhile must not switch the event or the hour under the hands */
  private readonly shown = linkedSignal<ManageData, ManageData>({ source: this.data, computation: (data, previous) => previous?.value ?? data });
  protected readonly events = computed(() =>
    this.shown().events.filter((event) => event.irregular && event.is_active),
  );
  protected readonly chosenId = linkedSignal(() => this.eventId() ?? this.events()[0]?.id ?? null);
  protected readonly chosen = computed(
    () => this.events().find((event) => event.id === this.chosenId()) ?? null,
  );
  private readonly zone = computed(() => zoneOf(this.chosen()?.time_basis ?? 'local'));
  /** the clicked day, else the date the event has, else today */
  protected readonly date = linkedSignal<ManagedEvent | null, string>({
    source: this.chosen,
    computation: (event, previous) => {
      if (previous) return previous.value; // another event keeps the day already chosen
      if (this.day()) return this.day()!;
      if (event?.next_start) return wallClock(event.next_start, zoneOf(event.time_basis)).date;
      return wallClock(Date.now(), KINGDOM_ZONE).date;
    },
  });
  /** the hour of its current date, or its usual hour – follows the chosen event, not a reload of the same one: the
   *  hour typed here stays when the date was changed elsewhere */
  protected readonly time = linkedSignal<ManagedEvent | null, string>({
    source: this.chosen,
    computation: (event, previous) => {
      if (previous && previous.source?.id === event?.id) return previous.value;
      if (!event) return '20:00';
      return event.next_start ? wallClock(event.next_start, zoneOf(event.time_basis)).time : event.usual_time;
    },
  });
  private readonly start = computed(() => toInstant(this.date(), this.time(), this.zone()));
  /** "our time, CET": which one it is on the picked day, for players of many countries */
  private readonly ours = computed(() => this.t().zones.local + ourZone(this.i18n.locale(), this.start() ?? undefined));
  protected readonly zoneLabel = computed(() => (this.chosen()?.time_basis === 'utc' ? this.t().zones.utc : this.ours()));
  /** the same moment in the other time */
  protected readonly other = computed(() => {
    const start = this.start();
    if (!start) return '';
    const utcBasis = this.chosen()?.time_basis === 'utc';
    const shown = wallClock(start, utcBasis ? KINGDOM_ZONE : 'UTC');
    const day =
      shown.date === this.date()
        ? ''
        : `${dayMonthOfIso(shown.date, this.i18n.locale())} `;
    const time = utcBasis
      ? `${day}${shown.time} ${this.ours()}`
      : `UTC ${day}${shown.time}`;
    return this.t().other.replace('{time}', time);
  });
  /** "Teraz má termín pi 23. 10. 20:00 – presunie sa." */
  protected readonly replaces = computed(() => {
    const event = this.chosen();
    if (event?.next_start && Date.parse(event.next_start) <= Date.now())
      return this.t().replacesRunning.replace('{date}', this.when(event.next_start));
    return event?.next_start
      ? this.t().replaces.replace('{date}', this.when(event.next_start))
      : '';
  });

  /** the date or the hour was changed by hand and is not saved */
  private readonly touched = signal(false);
  /** the event's date after a refused save (movedTo) */
  private moved: { id: number; starts_at: string } | null = null;

  protected pick(field: 'date' | 'time', value: string): void {
    this[field].set(value);
    this.touched.set(true);
  }

  protected readonly busy = signal(false);
  protected readonly error = signal('');

  /** "Zvyčajne každých 28 dní." – from two dates on */
  protected readonly every = computed(() => {
    const days = this.chosen()?.history?.every_days;
    return days ? this.t().history.every.replace('{n}', String(days)) : '';
  });

  /** "Použiť odhad": the guessed day and hour into the fields, in the event's own time */
  protected useGuess(): void {
    const event = this.chosen();
    const guess = event?.history?.guess;
    if (!event || !guess) return;
    const shown = wallClock(guess, zoneOf(event.time_basis));
    this.pick('date', shown.date);
    this.pick('time', shown.time);
  }

  /** "14. 10. 2026" */
  protected dayOf(iso: string): string {
    return dayMonthOf(new Date(iso), this.i18n.locale(), true);
  }

  constructor() {
    inject(UnsavedWork).watch(() => this.touched());
    const doc = inject(DOCUMENT);
    afterNextRender(() => {
      const dialog = this.dialog().nativeElement;
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
      doc.body.style.overflow = 'hidden';
    });
    inject(DestroyRef).onDestroy(() => (doc.body.style.overflow = ''));
  }

  protected name(event: ManagedEvent): string {
    return pick(event, 'name', this.i18n.lang());
  }

  /** "pi 23. 10. 20:00" in the visitor's time */
  protected when(iso: string): string {
    const date = new Date(iso);
    const locale = this.i18n.locale();
    const weekday = new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(date);
    const time = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }).format(
      date,
    );
    return `${weekday} ${dayMonthOf(date, locale, date.getFullYear() !== new Date().getFullYear())} ${time}`;
  }

  /** ✕, "Zrušiť", Esc and the backdrop: a date not saved is not dropped without asking */
  protected discard(event?: Event): void {
    if (this.touched() && !confirm(this.i18n.t().leaveUnsaved)) return event?.preventDefault();
    if (!event) this.close();
  }

  protected close(): void {
    const dialog = this.dialog().nativeElement;
    if (dialog.open && typeof dialog.close === 'function') dialog.close();
    else this.closed.emit();
  }

  /** where the mouse went down: a drag from a field that ends on the backdrop also clicks the <dialog> */
  protected pressed: EventTarget | null = null;

  protected backdrop(event: MouseEvent): void {
    const dialog = this.dialog().nativeElement;
    if (event.target === dialog && this.pressed === dialog) this.discard();
  }

  protected newEvent(): void {
    this.create.emit(this.date() || this.day());
  }

  protected async save(event: Event): Promise<void> {
    event.preventDefault();
    const chosen = this.chosen();
    const start = this.start();
    if (!chosen) return;
    if (!start) {
      this.error.set(this.t().invalid);
      return;
    }
    // the server's rule (manage_api.irregular_date), said in the language of the page
    const ahead = new Date(start).getTime() - Date.now();
    if (ahead <= 0 || ahead > 366 * 86_400_000) return this.error.set(this.t().outOfRange);
    const was = this.moved?.id === chosen.id ? this.moved.starts_at : chosen.starts_at;
    await this.run(() => this.api.setDate(chosen.id, start, was));
  }

  protected async clear(): Promise<void> {
    const chosen = this.chosen();
    if (chosen) await this.run(() => this.api.clearDate(chosen.id));
  }

  private async run(call: () => Promise<unknown>): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await call();
      this.touched.set(false);
      this.changed.emit();
      this.close();
    } catch (error) {
      const now = movedTo(error);
      const id = this.chosenId();
      if (now && id) {
        this.moved = { id, starts_at: now.starts_at };
        this.changed.emit(); // the calendar behind shows it too
        return this.error.set(this.t().moved.replace('{date}', now.next_start ? this.when(now.next_start) : '–'));
      }
      const start =
        error instanceof HttpErrorResponse && error.status === 400 ? error.error?.start?.[0] : '';
      this.error.set(start || this.t().error);
    } finally {
      this.busy.set(false);
    }
  }
}
