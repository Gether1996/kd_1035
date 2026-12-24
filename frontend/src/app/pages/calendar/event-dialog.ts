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
import { RouterLink } from '@angular/router';
import { EventsAdminApi, ManagedEvent } from '../../core/events-admin-api';
import {
  EventGuide,
  EventVariant,
  PublicEvent,
  eventName,
  isOccurrence,
} from '../../core/events-api';
import { DEFAULT_LANG, I18n } from '../../core/i18n/i18n';
import { ReminderEvent } from '../../core/reminders-api';
import { googleUrl } from '../../shared/calendar-export';
import { CopyLinkStatus } from '../../shared/copy-link';
import { EventIcon } from '../../shared/event-icon';
import { Icon } from '../../shared/icon';
import { repeatLabel } from '../reminders/format';
import { ReminderPicker } from '../reminders/reminder-picker';
import { EventNotes } from './admin/event-notes';
import { KINGDOM_ZONE, eventLink } from './deep-link';
import { clock, dayKey, longDay, numericDay } from './month';
import { pick } from '../../core/i18n/pick';
import { INSTANCE } from '../../core/instance';

/** The reminders part of the dialog: nothing (login off), a login button, a link-to-Discord button (a player
 *  without Discord, 'local'), or the player's own choice. */
export interface RemindState {
  /** 'channel' = the superadmin's messages in the kingdom's Discord channel (/reminders → Kanál) */
  kind: 'none' | 'login' | 'local' | 'loading' | 'error' | 'player' | 'channel';
  loginUrl?: string;
  /** a player without Discord: links the account to Discord, null = Discord sign-in is not set up */
  linkUrl?: string | null;
  /** the player's choice for this event; null = the event will not run again */
  event?: ReminderEvent | null;
  /** no channel reaches the player (Discord DM off or unavailable); for 'channel' the webhook is not set */
  noChannel?: boolean;
  /** 'channel': saves the channel's times instead of the player's own */
  saver?: (eventId: number, offsets: number[]) => Promise<unknown>;
}

/**
 * Details of one event from the calendar in a modal <dialog> (a bottom sheet on phones): when it runs in the visitor's
 * time and in UTC, its guide and – for a signed-in player – the same reminder controls as on /account.
 * Esc, the close button and a click outside close it; the page puts the focus back on the event.
 */
@Component({
  selector: 'app-event-dialog',
  imports: [RouterLink, Icon, EventIcon, ReminderPicker, EventNotes],
  templateUrl: './event-dialog.html',
  styleUrl: './event-dialog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventDialog {
  /** an occurrence from the calendar, or an irregular event still without a date */
  readonly item = input.required<PublicEvent>();
  readonly now = input.required<Date>();
  readonly remind = input.required<RemindState>();
  /** opened on /reminders: the note pointing to that page is left out */
  readonly onAccount = input(false);
  /** a superuser: buttons to edit the event and to set the date of an irregular one */
  readonly admin = input(false);
  readonly closed = output<void>();
  /** the player changed the reminders of this event (already being saved) */
  readonly changed = output<{ id: number; offsets: number[] | null }>();
  /** the channel tab: @everyone switched for this event */
  readonly everyone = output<{ id: number; on: boolean }>();
  /** the switch was not saved */
  readonly everyoneFailed = input(false);
  /** superuser: the event as managed (its types of runs), null = not loaded or not a superuser */
  readonly managed = input<ManagedEvent | null>(null);
  /** superuser: open the event editor / the date of an irregular event */
  readonly edit = output<number>();
  readonly schedule = output<number>();
  /** superuser: the type of this run was saved (the calendar loads again) */
  readonly runChanged = output<void>();

  protected readonly i18n = inject(I18n);
  protected readonly t = this.i18n.t;
  private readonly doc = inject(DOCUMENT);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  protected readonly occurrence = computed(() => {
    const item = this.item();
    return isOccurrence(item) ? item : null;
  });
  protected readonly name = computed(() => eventName(this.item(), this.i18n.lang()));

  /** the run's type (20 GH: Training Day…); a superuser's change shows at once, before the calendar reloads */
  protected readonly variant = linkedSignal<EventVariant | null>(
    () => this.occurrence()?.variant ?? null,
  );
  /** a superuser changed the type here: the header shows its icon, or the event's own once it is cleared */
  private readonly changedHere = linkedSignal({ source: this.item, computation: () => false });
  protected readonly icon = computed(() =>
    this.changedHere()
      ? (this.variant()?.icon ?? this.managed()?.icon_url ?? null)
      : this.item().icon,
  );
  protected readonly variantName = computed(() => {
    const v = this.variant();
    return v ? eventName(v, this.i18n.lang()) : '';
  });
  protected typeName(v: EventVariant): string {
    return eventName(v, this.i18n.lang());
  }
  protected readonly maxReward = computed(() => {
    const v = this.variant();
    return pick(v, 'max_reward', this.i18n.lang());
  });
  /** superuser: the types to choose from for this run (none = no choice shown) */
  protected readonly variants = computed(() =>
    this.occurrence() ? (this.managed()?.variants ?? []) : [],
  );
  protected readonly variantId = computed(() => {
    const v = this.variant();
    return this.variants().find((o) => o.name_sk === v?.name_sk)?.id ?? null;
  });
  protected readonly variantSaving = signal(false);
  protected readonly variantFailed = signal(false);
  private readonly adminApi = inject(EventsAdminApi);
  protected readonly repeat = computed(() => {
    const o = this.occurrence();
    const texts = this.t().reminders;
    return !o || o.irregular ? texts.repeat.irregular : repeatLabel(o.repeat_days, texts);
  });
  /** no fixed cycle: a waiting event (no date yet) or an irregular occurrence */
  protected readonly irregular = computed(() => {
    const o = this.occurrence();
    return !o || o.irregular;
  });
  protected readonly running = computed(() => {
    const o = this.occurrence();
    const now = this.now().getTime();
    return !!o?.end && Date.parse(o.start) <= now && now < Date.parse(o.end);
  });
  /** "pondelok 5. októbra · 02:00 – nedeľa 11. októbra · 02:00" in the visitor's time zone */
  protected readonly local = computed(() => {
    const o = this.occurrence();
    if (!o) return '';
    const locale = this.i18n.locale();
    const day = (date: Date) => `${longDay(dayKey(date), locale)} · ${clock(date, locale)}`;
    const start = new Date(o.start);
    if (!o.end) return day(start);
    const end = new Date(o.end);
    return dayKey(end) === dayKey(start)
      ? `${day(start)} – ${clock(end, locale)}`
      : `${day(start)} – ${day(end)}`;
  });
  /** "5. 10. 00:00 – 11. 10. 00:00" – game time */
  protected readonly utc = computed(() => {
    const o = this.occurrence();
    if (!o) return '';
    const locale = this.i18n.locale();
    const day = (date: Date) => `${numericDay(dayKey(date, 'UTC'), locale)} ${clock(date, locale, 'UTC')}`;
    const start = new Date(o.start);
    if (!o.end) return day(start);
    const end = new Date(o.end);
    const sameDay = dayKey(end, 'UTC') === dayKey(start, 'UTC');
    return `${day(start)} – ${sameDay ? clock(end, locale, 'UTC') : day(end)}`;
  });

  /** the run into the visitor's own calendar: Google's prefilled page and the .ics file from the API (iPhone,
   * macOS, Outlook) – both plain links, nothing is asked before a click; null for an event without a date */
  protected readonly exportLinks = computed(() => {
    const o = this.occurrence();
    if (!o) return null;
    const link = this.link();
    const first = dayKey(new Date(o.start), KINGDOM_ZONE);
    return {
      google: googleUrl({ name: this.name(), start: o.start, end: o.end, details: `${INSTANCE.siteName}: ${link}` }),
      ics: `/api/events/${o.id}/ics?on=${first}${this.i18n.lang() === DEFAULT_LANG ? '' : `&lang=${this.i18n.lang()}`}`,
    };
  });

  /** this event in our calendar, in the page's language: the run's month with this dialog open (deep-link.ts) */
  private readonly link = computed(() => {
    const origin = this.doc.defaultView?.location.origin ?? '';
    return origin + this.i18n.path('calendar') + eventLink(this.item(), this.now());
  });

  /** "Kopírovať odkaz na event": 'copied' for a moment, or the URL to copy by hand when neither clipboard nor share
   * worked – both inside the dialog, so the focus never leaves it */
  private readonly manualInput = viewChild<ElementRef<HTMLInputElement>>('manual');
  protected readonly copyStatus = new CopyLinkStatus(() => this.manualInput()?.nativeElement);

  constructor() {
    const doc = this.doc;
    afterNextRender(() => {
      const dialog = this.dialog().nativeElement;
      // modal: the rest of the page is inert, focus moves in, Esc closes (older test DOMs only know the attribute)
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
      doc.body.style.overflow = 'hidden';
    });
    // the page removes the dialog after `closed` (or leaves for the guide)
    inject(DestroyRef).onDestroy(() => (doc.body.style.overflow = ''));
  }

  /** No `await` before this call: the clipboard needs the click's user activation. */
  protected copyLink(): void {
    this.copyStatus.copy(this.link(), this.name());
  }

  /** superuser: the type of this run from the select ('' = none) */
  protected async setVariant(value: string): Promise<void> {
    const o = this.occurrence();
    if (!o) return;
    const id = value ? Number(value) : null;
    const before = this.variant();
    this.variant.set(this.variants().find((v) => v.id === id) ?? null);
    this.changedHere.set(true);
    this.variantSaving.set(true);
    this.variantFailed.set(false);
    try {
      await this.adminApi.setRunVariant(o.id, o.start, id);
      this.runChanged.emit();
    } catch {
      this.variant.set(before);
      this.variantFailed.set(true);
    } finally {
      this.variantSaving.set(false);
    }
  }

  protected guideTitle(guide: EventGuide): string {
    return pick(guide, 'title', this.i18n.lang());
  }

  protected close(): void {
    const dialog = this.dialog().nativeElement;
    if (dialog.open && typeof dialog.close === 'function')
      dialog.close(); // → (close) → closed
    else this.closed.emit();
  }

  /** where the mouse went down: text selected with a drag that ends on the backdrop also clicks the <dialog> */
  protected pressed: EventTarget | null = null;
  private readonly notes = viewChild<EventNotes>('notes');

  /** a click on the backdrop lands on the <dialog> itself, the content is inside its panel; an unsaved note stays */
  protected backdrop(event: MouseEvent): void {
    const dialog = this.dialog().nativeElement;
    if (event.target === dialog && this.pressed === dialog && !this.notes()?.unsaved()) this.close();
  }
}
