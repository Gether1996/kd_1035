import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  EnvironmentInjector,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  signal,
} from '@angular/core';
import { I18n } from '../../core/i18n/i18n';
import { MAX_CHANNEL_REMINDERS, MAX_MINUTES, MAX_REMINDERS, ReminderEvent, RemindersApi } from '../../core/reminders-api';
import { Icon } from '../../shared/icon';
import { focusWhenLost } from '../../shared/keep-focus';
import { EVENING_BEFORE, leadOrder, reminderLabel } from './format';
import { pick } from '../../core/i18n/pick';

/** Offered first when a player switches on an event that offers no times. */
const DEFAULT_MINUTES = 10;

/** The own time as typed: days, hours and minutes, each optional (empty = 0). */
export interface OwnTime {
  days: string;
  hours: string;
  minutes: string;
}

/** Whole minutes 1–10080 from the three fields, null when a field is not a whole number ≥ 0 or the total is out of
 * range (0 = "at the start" is offered as a chip by leadership, not typed). */
export function ownMinutes({ days, hours, minutes }: OwnTime): number | null {
  const parts = [days, hours, minutes].map((value) => (value.trim() ? Number(value) : 0));
  if (parts.some((n) => !Number.isInteger(n) || n < 0)) return null;
  const total = parts[0] * 1440 + parts[1] * 60 + parts[2];
  return total >= 1 && total <= MAX_MINUTES ? total : null;
}

/**
 * The player's reminders of one event: the on/off switch, the offered times and an own time (days + hours + minutes).
 * Used on /account (EventRow) and in the event dialog of the calendar. Projected content is shown next to the switch.
 * Every change is saved at once; changes made while a save is running are sent right after it, in order. A failed save
 * goes back to the times the server has.
 */
@Component({
  selector: 'app-reminder-picker',
  imports: [Icon],
  templateUrl: './reminder-picker.html',
  styleUrl: './reminder-picker.scss',
  host: { '[class.is-on]': 'on()' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReminderPicker {
  readonly event = input.required<ReminderEvent>();
  /** id of the element naming the event, read with the switch */
  readonly describedBy = input<string>();
  /** saves the times instead of the player's own reminders (the superadmin's channel tab) */
  readonly saver = input<(eventId: number, offsets: number[]) => Promise<unknown>>();
  /** the player's times after every change (null = not reminded), so a parent can keep its copy current */
  readonly changed = output<number[] | null>();

  private readonly api = inject(RemindersApi);
  private readonly i18n = inject(I18n);
  private readonly environment = inject(EnvironmentInjector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  protected readonly t = computed(() => this.i18n.t().reminders);
  protected readonly switchLabel = computed(() => (this.saver() ? this.t().toChannel : this.t().remind));

  /** the player's times, largest first; [] = not reminded */
  protected readonly offsets = linkedSignal(() => this.event().offsets ?? []);
  protected readonly on = computed(() => this.offsets().length > 0);
  protected readonly max = computed(() => (this.saver() ? MAX_CHANNEL_REMINDERS : MAX_REMINDERS));
  protected readonly full = computed(() => this.offsets().length >= this.max());
  protected readonly offered = computed(() => [...this.event().offered].sort((a, b) => leadOrder(a) - leadOrder(b)));
  /** times the player typed in, not among the offered ones */
  protected readonly own = computed(() =>
    this.offsets()
      .filter((minutes) => !this.event().offered.includes(minutes))
      .sort((a, b) => leadOrder(a) - leadOrder(b)),
  );
  protected readonly name = computed(() => pick(this.event(), 'name', this.i18n.lang()));
  protected readonly state = signal<'saved' | 'failed' | null>(null);
  protected readonly invalid = signal(false);

  /** the last choice comes back when the switch goes on again */
  private previous: number[] = [];
  private saving = false;
  private queued = false;
  /** the times the server has, noted before the first change (the parent overwrites `event` with every change) */
  private stored: { id: number; offsets: number[] } | null = null;
  private destroyed = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.destroyed = true;
      this.keepTyped();
    });
  }

  /** the own time typed in and not added yet */
  private waiting: number | null = null;

  protected typed(days: HTMLInputElement, hours: HTMLInputElement, mins: HTMLInputElement): void {
    this.invalid.set(false);
    const bad = [days, hours, mins].some((field) => field.validity?.badInput);
    this.waiting = bad ? null : ownMinutes({ days: days.value, hours: hours.value, minutes: mins.value });
  }

  /** closed without "+": everything else here saves itself, so the typed time does too – never into the channel */
  private keepTyped(): void {
    const minutes = this.waiting;
    if (minutes === null || this.saver() || !this.on() || this.full() || this.has(minutes)) return;
    this.change([...this.offsets(), minutes]);
  }

  protected label(minutes: number): string {
    return reminderLabel(minutes, this.t());
  }

  protected has(minutes: number): boolean {
    return this.offsets().includes(minutes);
  }

  protected toggle(): void {
    if (this.on()) {
      this.previous = this.offsets();
      this.change([]);
    } else {
      this.change(this.previous.length ? this.previous : [this.firstChoice()]);
    }
  }

  /** the evening before when leadership offers it (game events start at night), otherwise the shortest time */
  private firstChoice(): number {
    const offered = this.offered();
    return offered.includes(EVENING_BEFORE) ? EVENING_BEFORE : (offered[0] ?? DEFAULT_MINUTES);
  }

  protected toggleTime(minutes: number): void {
    if (this.has(minutes)) this.change(this.offsets().filter((m) => m !== minutes));
    else if (!this.full()) this.change([...this.offsets(), minutes]);
  }

  /** the chip leaves with its button: on to the next one, the button that adds a time, or the switch (none is left) */
  protected removeOwn(minutes: number): void {
    const index = this.own().indexOf(minutes);
    this.toggleTime(minutes);
    focusWhenLost(this.environment, () => {
      const rest = this.host.querySelectorAll<HTMLElement>('.chip__remove');
      return [rest[Math.min(index, rest.length - 1)], ...['.own__add', '.switch'].map((s) => this.host.querySelector<HTMLElement>(s))];
    });
  }

  protected addTime(event: Event, days: HTMLInputElement, hours: HTMLInputElement, mins: HTMLInputElement): void {
    event.preventDefault();
    if (this.full()) return; // the hint below says why
    const minutes = ownMinutes({ days: days.value, hours: hours.value, minutes: mins.value });
    // a number input reports '' for text it cannot read ("1,5"): badInput tells it apart from an empty field
    if (minutes === null || [days, hours, mins].some((field) => field.validity?.badInput)) {
      this.invalid.set(true);
      return;
    }
    days.value = hours.value = mins.value = '';
    this.waiting = null;
    if (!this.has(minutes)) this.change([...this.offsets(), minutes]);
  }

  private change(offsets: number[]): void {
    const id = this.event().id;
    if (this.stored?.id !== id) this.stored = { id, offsets: this.offsets() };
    this.offsets.set([...offsets].sort((a, b) => leadOrder(b) - leadOrder(a)));
    this.invalid.set(false);
    if (!offsets.length) this.waiting = null; // switched off: the fields go, and what was typed in them
    const times = this.offsets().length ? this.offsets() : null;
    // an output of a destroyed component cannot emit
    if (this.destroyed) this.api.late.next({ id, offsets: times });
    else this.changed.emit(times);
    void this.save();
  }

  /** times another tab or device set meanwhile came back with the answer */
  private show(answer: unknown): void {
    if (this.saver() || !Array.isArray(answer) || this.stored?.id !== this.event().id) return;
    const all = [...(answer as number[])].sort((a, b) => leadOrder(b) - leadOrder(a));
    if (all.join() === this.offsets().join()) return;
    this.stored = { id: this.stored.id, offsets: all };
    this.offsets.set(all);
    if (this.destroyed) this.api.late.next({ id: this.stored.id, offsets: all });
    else this.changed.emit(all);
  }

  private async save(): Promise<void> {
    if (this.saving) {
      this.queued = true;
      return;
    }
    this.saving = true;
    this.state.set(null);
    let answer: unknown;
    try {
      do {
        this.queued = false;
        const was = this.stored?.offsets;
        const saver = this.saver() ?? ((id: number, offsets: number[]) => this.api.setOffsets(id, offsets, was));
        const sent = { id: this.event().id, offsets: this.offsets() };
        answer = await saver(sent.id, sent.offsets);
        this.stored = sent;
      } while (this.queued);
      this.show(answer);
      this.state.set('saved');
    } catch (error) {
      this.state.set('failed');
      // too many together with those from another device: the saved ones are shown
      const saved: unknown = error instanceof HttpErrorResponse && error.status === 400 ? error.error?.saved : null;
      if (Array.isArray(saved) && this.stored) this.stored = { id: this.stored.id, offsets: saved.map(Number) };
      if (this.stored?.id === this.event().id) {
        const offsets = this.stored.offsets.length ? this.stored.offsets : null;
        this.offsets.set(this.stored.offsets);
        // closed in the meantime: an output of a destroyed component cannot emit
        if (this.destroyed) this.api.undone.next({ id: this.stored.id, offsets, channel: !!this.saver() });
        else this.changed.emit(offsets);
      }
    } finally {
      this.saving = false;
    }
  }
}
