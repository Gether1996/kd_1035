import {
  ChangeDetectionStrategy,
  Component,
  EnvironmentInjector,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { Occurrence, PublicEvent } from '../../core/events-api';
import { I18n } from '../../core/i18n/i18n';
import { dayMonthOf } from '../../core/i18n/dates';
import { KingdomApi } from '../../core/api';
import {
  LastDelivery,
  PreviewResult,
  ReminderEvent,
  ReminderSettings,
  RemindersApi,
  TestResult,
} from '../../core/reminders-api';
import { EventIcon } from '../../shared/event-icon';
import { showsClock } from '../../shared/event-time';
import { Icon } from '../../shared/icon';
import { focusWhenLost } from '../../shared/keep-focus';
import { dropReload, lastAnswer } from '../../shared/last-answer';
import { reloadOnReturn } from '../../shared/reload-on-return';
import { fold } from '../../shared/search';
import { EventDialog, RemindState } from '../calendar/event-dialog';
import { Alarms } from './alarms';
import { EVENING_BEFORE, duration, plural, reminderLabel, repeatLabel } from './format';
import { pick } from '../../core/i18n/pick';

type Filter = 'all' | 'regular' | 'irregular';

/** events shown in "Všetky eventy" before "Zobraziť ďalšie" */
const PAGE = 12;

/**
 * The reminders panel of /reminders (signed-in players only, so it only ever renders in the browser): the switch
 * for the bot's Discord messages, "Moje pripomienky" – one short block per event the player is reminded of – and all
 * events as tiles with search and a filter. The times are set in the same dialog as in the calendar.
 * With `channel` (the superadmin's tab, Gether 29. 10. 2026) the same panel sets the messages in the kingdom's Discord
 * channel instead – the events' own channel reminders, any times, @everyone – without the bot's switch and alarms.
 */
@Component({
  selector: 'app-reminders',
  imports: [Icon, EventIcon, RouterLink, EventDialog, Alarms],
  templateUrl: './reminders.html',
  styleUrl: './reminders.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Reminders {
  private readonly injector = inject(EnvironmentInjector);
  private readonly api = inject(RemindersApi);
  private readonly kingdom = inject(KingdomApi);
  protected readonly i18n = inject(I18n);
  protected readonly t = computed(() => this.i18n.t().reminders);

  /** the superadmin's channel messages instead of the player's own reminders */
  readonly channel = input(false);

  protected readonly data = this.api.settings(() => !this.channel());
  protected readonly channelData = this.api.channel(() => this.channel());
  private readonly own = lastAnswer(this.data);
  private readonly ofChannel = lastAnswer(this.channelData);
  protected readonly failed = computed(() =>
    this.channel() ? !!this.channelData.error() && !this.ofChannel() : !!this.data.error() && !this.own(),
  );
  /** the channel tab: the webhook is set on the server */
  protected readonly webhook = computed(() => this.ofChannel()?.webhook ?? true);
  protected readonly settings = computed<ReminderSettings | null>(() => {
    if (!this.channel()) return this.own() ?? null;
    // the channel has no switch of its own: the bot's parts of the page stay quiet
    const events = this.ofChannel()?.events;
    if (!events) return null;
    return { discord: true, discord_available: true, lang: this.i18n.lang(), events, last_delivery: null };
  });
  /** the channel tab: @everyone per event, kept current after every change */
  private readonly everyone = linkedSignal(
    () => new Map((this.settings()?.events ?? []).map((event) => [event.id, !!event.everyone])),
  );
  protected readonly discord = linkedSignal(() => this.settings()?.discord ?? false);
  protected readonly discordState = signal<'saved' | 'failed' | null>(null);
  /** the player's times per event, kept current after every change (the overview and the tiles follow) */
  private readonly chosen = linkedSignal(
    () => new Map((this.settings()?.events ?? []).map((event) => [event.id, event.offsets])),
  );
  protected readonly events = computed<ReminderEvent[]>(() =>
    (this.settings()?.events ?? []).map((event) => ({
      ...event,
      offsets: this.chosen().get(event.id) ?? null,
      everyone: this.everyone().get(event.id) ?? false,
    })),
  );
  /** "Moje pripomienky": the events the player is reminded of */
  protected readonly mine = computed(() => this.events().filter((event) => event.offsets?.length));
  protected readonly query = signal('');
  protected readonly filter = signal<Filter>('all');
  protected readonly filters: Filter[] = ['all', 'regular', 'irregular'];
  /** irregular events first (Gether: they are the ones to watch), each group in the server's order (soonest first) */
  protected readonly matching = computed(() => {
    const query = fold(this.query());
    const filter = this.filter();
    const found = this.events().filter(
      (event) =>
        (filter === 'all' || (filter === 'irregular') === event.irregular) &&
        (!query || fold(`${event.name_sk} ${event.name_cs} ${event.name_en ?? ''}`).includes(query)),
    );
    return [...found.filter((event) => event.irregular), ...found.filter((event) => !event.irregular)];
  });
  /** a new search or filter starts at the first page again */
  protected readonly limit = linkedSignal({
    source: () => [this.query(), this.filter()],
    computation: () => PAGE,
  });
  protected readonly shown = computed(() => this.matching().slice(0, this.limit()));
  /** "Zrušiť" in the overview: the events being stopped, and whether the last try failed */
  protected readonly stopping = signal<ReadonlySet<number>>(new Set());
  protected readonly stopFailed = signal(false);
  /** a change not saved after its dialog was closed: said at the bottom of the screen, the overview can be far above */
  protected readonly closedFailed = signal(false);
  /** shown in the dialog of the event */
  protected readonly everyoneFailed = signal(false);

  // ---------------------------------------------------------------- the dialog with the times

  private readonly selectedId = signal<number | null>(null);
  protected readonly selected = computed(
    () => this.events().find((e) => e.id === this.selectedId()) ?? null,
  );
  /** the event as the calendar's dialog shows it: the next start, or "ďalší termín oznámime" */
  protected readonly dialogItem = computed<PublicEvent | Occurrence | null>(() => {
    const event = this.selected();
    if (!event) return null;
    const base = {
      id: event.id,
      name_sk: event.name_sk,
      name_cs: event.name_cs,
      name_en: event.name_en,
      icon: event.icon,
      offered: event.offered,
      guide: null,
    };
    // a running irregular event (no next date yet) shows its current run, "Prebieha" like in the calendar
    const minutes = event.duration_minutes * 60_000;
    const start = event.next_start ?? (event.running_until && shift(event.running_until, -minutes));
    if (!start) return base;
    return {
      ...base,
      start,
      end: minutes ? (event.running_until ?? shift(start, minutes)) : null,
      repeat_days: event.repeat_days,
      irregular: event.irregular,
    };
  });
  protected readonly remind = computed<RemindState>(() =>
    this.channel()
      ? { kind: 'channel', event: this.selected(), noChannel: !this.webhook(), saver: this.saveChannel }
      : { kind: 'player', event: this.selected(), noChannel: this.noChannel() },
  );

  /** the events with messages in the channel as the server knows them (`chosen` is ahead of it while a save runs) */
  private readonly inChannel = linkedSignal<ReadonlySet<number>>(
    () => new Set((this.settings()?.events ?? []).filter((event) => event.offsets?.length).map((event) => event.id)),
  );
  /** events whose channel was on before (`used`, or during this visit): switched on again they keep their @everyone */
  private readonly usedBefore = linkedSignal<ReadonlySet<number>>(
    () => new Set((this.settings()?.events ?? []).filter((event) => event.used).map((event) => event.id)),
  );
  /** the channel's times; an event switched on for the first time pings @everyone (Gether: "s @everyone značkou") */
  private readonly saveChannel = async (id: number, offsets: number[]): Promise<void> => {
    const first = offsets.length > 0 && !this.inChannel().has(id) && !this.usedBefore().has(id);
    if (first) this.everyone.update((map) => new Map(map).set(id, true));
    await this.api.setChannel(id, offsets, first || undefined);
    this.dropReload();
    this.usedBefore.update((ids) => new Set(ids).add(id));
    this.inChannel.update((ids) => {
      const next = new Set(ids);
      if (offsets.length) next.add(id);
      else next.delete(id);
      return next;
    });
  };
  protected readonly now = signal(new Date());
  /** the tile or line that opened the dialog gets the focus back */
  private trigger: HTMLElement | null = null;

  /** the bot is set up on the server, but the player switched its messages off – no reminder reaches them */
  protected readonly noChannel = computed(() => !!this.settings()?.discord_available && !this.discord());

  // ---------------------------------------------------------------- can the bot reach the player?

  /** "Pripojiť sa na Discord" next to "the bot cannot write to you" – the invite from the admin, hidden without it */
  protected readonly invite = computed(() => this.kingdom.links().discord ?? null);
  protected readonly testing = signal(false);
  protected readonly testResult = signal<TestResult | null>(null);
  /** a test message reached the player during this visit: the older failure is hidden here, although the server
   *  reports it until the next real reminder arrives (nothing about the test is stored) */
  private readonly reached = signal(false);
  /** the newest reminder did not arrive – only while the player still wants the bot's messages */
  protected readonly lastFailed = computed<LastDelivery | null>(() => {
    const s = this.settings();
    const last = s?.last_delivery;
    if (!last || last.ok || !s.discord_available || !this.discord() || this.reached()) return null;
    return last;
  });

  // the language of the messages is the player's choice on /account (Gether 17. 10. 2026), no longer the site's

  // ---------------------------------------------------------------- texts

  protected name(event: ReminderEvent): string {
    return pick(event, 'name', this.i18n.lang());
  }

  protected repeat(event: ReminderEvent): string {
    return event.irregular ? this.t().repeat.irregular : repeatLabel(event.repeat_days, this.t());
  }

  /** "pi 16. 10." – with "20:00 · UTC 18:00" in the player's own time zone only for a short irregular event
   *  (the year only when it is not this one) */
  protected when(event: ReminderEvent): string {
    if (!event.next_start && event.running_until) {
      // like the calendar: "Prebieha · do po 12. 10."
      const c = this.i18n.t().calendar;
      const end = new Date(event.running_until);
      const weekday = new Intl.DateTimeFormat(this.i18n.locale(), { weekday: 'short' }).format(end);
      return `${c.running} · ${c.until.replace('{date}', `${weekday} ${dayMonthOf(end, this.i18n.locale())}`)}`;
    }
    if (!event.next_start) return this.t().noDate;
    const start = new Date(event.next_start);
    const locale = this.i18n.locale();
    const weekday = new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(start);
    const clock = (timeZone?: string) =>
      new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', timeZone }).format(
        start,
      );
    const day = `${weekday} ${dayMonthOf(start, locale, start.getFullYear() !== new Date().getFullYear())}`;
    if (!showsClock(event.irregular, event.duration_minutes)) return day;
    return `${day} ${clock()} · UTC ${clock('UTC')}`;
  }

  /** "1 deň 6 h · 1 h vopred", "10 min vopred · pri začiatku", "deň vopred o 18:00 · 3 h vopred" */
  protected times(event: ReminderEvent): string {
    const t = this.t();
    const offsets = event.offsets ?? [];
    const before = offsets.filter((m) => m > 0).map((m) => duration(m, t));
    const parts = before.length ? [t.before.replace('{time}', before.join(' · '))] : [];
    if (offsets.includes(EVENING_BEFORE)) parts.unshift(reminderLabel(EVENING_BEFORE, t));
    if (offsets.includes(0)) parts.push(t.atStart);
    return parts.join(' · ');
  }

  protected count(event: ReminderEvent): string {
    return plural(event.offsets?.length ?? 0, this.t().count);
  }

  /** "Posledná pripomienka ti neprišla (7. 10. 20:00)." – in the player's own time zone */
  protected failedTitle(last: LastDelivery): string {
    const at = new Date(last.at);
    const clock = new Intl.DateTimeFormat(this.i18n.locale(), {
      hour: '2-digit',
      minute: '2-digit',
    }).format(at);
    return this.t().lastFailed.title.replace(
      '{date}',
      `${dayMonthOf(at, this.i18n.locale(), at.getFullYear() !== new Date().getFullYear())} ${clock}`.replaceAll(' ', '\u00a0'), // never broken across lines
    );
  }

  // ---------------------------------------------------------------- actions

  protected openEvent(event: ReminderEvent, click: Event): void {
    this.trigger = click.currentTarget as HTMLElement;
    this.stopFailed.set(false);
    this.closedFailed.set(false);
    this.now.set(new Date());
    this.selectedId.set(event.id);
  }

  protected closeEvent(): void {
    this.selectedId.set(null);
    this.trigger?.focus();
    this.trigger = null;
  }

  constructor() {
    // times set on another device meanwhile: a change here sends the whole list and would drop them
    reloadOnReturn(() => {
      if (this.selectedId() !== null || this.stopping().size) return;
      if (this.channel()) this.channelData.reload();
      else this.data.reload();
    });
    this.api.late.pipe(takeUntilDestroyed()).subscribe(({ id, offsets }) => {
      if (!this.channel()) this.changed(id, offsets);
    });
    // closed before the save failed: the overview shows again what the server has
    this.api.undone.pipe(takeUntilDestroyed()).subscribe(({ id, offsets, channel }) => {
      if (channel !== this.channel()) return;
      this.changed(id, offsets);
      this.closedFailed.set(true);
    });
  }

  /** before and after a save: an answer asked for before it would put the old times back, and the next change send them */
  private dropReload(): void {
    dropReload(this.data);
    dropReload(this.channelData);
  }

  protected changed(id: number, offsets: number[] | null): void {
    this.dropReload();
    this.chosen.update((chosen) => new Map(chosen).set(id, offsets));
  }

  /** "Zrušiť" in the overview: no more reminders of this event */
  protected async stop(event: ReminderEvent): Promise<void> {
    if (this.stopping().has(event.id)) return;
    const index = this.mine().findIndex((e) => e.id === event.id);
    this.stopping.update((ids) => new Set(ids).add(event.id));
    this.stopFailed.set(false);
    try {
      await (this.channel() ? this.saveChannel(event.id, []) : this.api.setOffsets(event.id, []));
      this.changed(event.id, null);
      // the row goes with its button: on to the next one
      focusWhenLost(this.injector, () => {
        const rows = document.querySelectorAll<HTMLElement>('.mine__row .icon-btn--stop');
        return [rows[Math.min(index, rows.length - 1)], document.getElementById('mine-title')];
      });
    } catch {
      this.stopFailed.set(true);
    } finally {
      this.stopping.update((ids) => {
        const next = new Set(ids);
        next.delete(event.id);
        return next;
      });
    }
  }

  /** the channel tab: @everyone on or off for the event's messages */
  protected async setEveryone(id: number, on: boolean): Promise<void> {
    this.dropReload();
    this.everyone.update((map) => new Map(map).set(id, on));
    this.everyoneFailed.set(false);
    try {
      await this.api.setEveryone(id, on);
    } catch {
      this.everyone.update((map) => new Map(map).set(id, !on));
      this.everyoneFailed.set(true);
    }
  }

  /** the channel tab: "Poslať ukážku mne" – the events being sent, and the last answer per event */
  protected readonly previewing = signal<ReadonlySet<number>>(new Set());
  protected readonly previewResult = signal<ReadonlyMap<number, PreviewResult>>(new Map());

  /** the event's next channel message privately to the superadmin first (an @everyone message cannot be unsent) */
  protected async sendPreview(event: ReminderEvent): Promise<void> {
    // aria-disabled while sending: the button keeps the keyboard focus
    if (this.previewing().has(event.id)) return;
    this.previewing.update((ids) => new Set(ids).add(event.id));
    this.previewResult.update((map) => {
      const next = new Map(map);
      next.delete(event.id);
      return next;
    });
    const result = await this.api.previewChannel(event.id);
    this.previewResult.update((map) => new Map(map).set(event.id, result));
    this.previewing.update((ids) => {
      const next = new Set(ids);
      next.delete(event.id);
      return next;
    });
  }

  protected more(): void {
    const next = this.shown().length;
    this.limit.update((limit) => limit + PAGE);
    // the last page takes the button away: on to the first of the new ones
    focusWhenLost(this.injector, () => [document.querySelectorAll<HTMLElement>('.tile')[next]]);
  }

  /** "Poslať skúšobnú správu": the answer is announced under the button */
  protected async sendTest(): Promise<void> {
    // aria-disabled while sending: the button keeps the keyboard focus
    if (this.testing()) return;
    this.testing.set(true);
    this.testResult.set(null);
    const result = await this.api.testDm();
    if (result === 'ok') this.reached.set(true);
    this.testResult.set(result);
    this.testing.set(false);
  }

  protected async setDiscord(on: boolean): Promise<void> {
    this.dropReload();
    this.discord.set(on);
    this.discordState.set(null);
    try {
      await this.api.update({ discord: on });
      this.discordState.set('saved');
    } catch {
      this.discord.set(!on);
      this.discordState.set('failed');
    }
  }
}

/** an ISO time moved by `ms` milliseconds, as ISO again */
function shift(iso: string, ms: number): string {
  return new Date(Date.parse(iso) + ms).toISOString();
}
