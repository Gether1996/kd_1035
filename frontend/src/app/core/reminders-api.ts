import { isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpErrorResponse, httpResource } from '@angular/common/http';
import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { Subject, firstValueFrom } from 'rxjs';
import { Lang } from './i18n/i18n';

export interface ReminderEvent {
  id: number;
  name_sk: string;
  /** '' = the Slovak name is shown */
  name_cs: string;
  name_en?: string;
  /** game art (/static/kingdom/events/…), null = a monogram is shown */
  icon: string | null;
  /** next start, ISO 8601 in UTC; null = an irregular event without a next date yet */
  next_start: string | null;
  /** an irregular event without a next date that is running now: its end (ISO 8601 UTC), else null */
  running_until: string | null;
  /** 0 = one-off */
  repeat_days: number;
  /** 0 = no end */
  duration_minutes: number;
  /** no fixed cycle – leadership sets each date, players pick it in advance */
  irregular: boolean;
  /** minutes before the start that leadership offers */
  offered: number[];
  /** the player's choice (largest first), null = not reminded */
  offsets: number[] | null;
  /** the superadmin's channel tab only: the channel message pings @everyone */
  everyone?: boolean;
  /** the channel tab: the event's messages were switched on before – @everyone is suggested only the first time */
  used?: boolean;
}

/** /api/events/channel/ – the superadmin's reminders in the kingdom's Discord channel (Gether 29. 10. 2026) */
export interface ChannelSettings {
  /** false = DISCORD_WEBHOOK_URL is not set, nothing is sent */
  webhook: boolean;
  /** every active event, soonest first; `offsets` = the channel's times, null = nothing in the channel */
  events: ReminderEvent[];
}

export interface ReminderSettings {
  /** private Discord message from the bot */
  discord: boolean;
  /** false while the bot is not set up on the server */
  discord_available: boolean;
  lang: Lang;
  /** active events with another start, soonest first */
  events: ReminderEvent[];
  /** the player's newest reminder sent by the bot (any event, last 30 days); null = none yet */
  last_delivery: LastDelivery | null;
}

export interface LastDelivery {
  /** the DM reached the player */
  ok: boolean;
  /** Discord refused it: not on the server, or DMs from its members are off */
  blocked: boolean;
  /** when it was sent, ISO 8601 in UTC */
  at: string;
}

/** "Poslať skúšobnú správu": sent, the bot cannot reach the player, Discord does not answer, too many tries */
export type TestResult = 'ok' | 'blocked' | 'unavailable' | 'throttled';

/** "Poslať ukážku mne" on the channel tab: sent, or why not (no next date, signed in without Discord, no bot,
 *  the bot cannot reach the superadmin, Discord does not answer, too many tries) */
export type PreviewResult =
  | 'ok'
  | 'no_date'
  | 'no_discord'
  | 'bot_off'
  | 'blocked'
  | 'unavailable'
  | 'throttled';

const PREVIEW_ERRORS: readonly PreviewResult[] = ['no_date', 'no_discord', 'bot_off', 'blocked'];

const REMINDERS_URL = '/api/me/reminders/';
const CHANNEL_URL = '/api/events/channel/';
export const MAX_REMINDERS = 5;
/** the channel's: as many as the event itself may have (backend MAX_OFFERED_REMINDERS) */
export const MAX_CHANNEL_REMINDERS = 6;
export const MAX_MINUTES = 7 * 24 * 60;

/**
 * The signed-in player's event reminders (/api/me/…). Session + CSRF like Auth; only called in the browser.
 */
@Injectable({ providedIn: 'root' })
export class RemindersApi {
  private readonly http = inject(HttpClient);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  /** a time kept while the picker was closing (typed, not added yet) */
  readonly late = new Subject<{ id: number; offsets: number[] | null }>();
  /** a change that was not saved after its picker was closed (the event's dialog): the pages with a copy of the player's
   *  reminders take it back. `offsets` = the times the server has, null = none; `channel` = the superadmin's tab. */
  readonly undone = new Subject<{ id: number; offsets: number[] | null; channel: boolean }>();

  /** Fresh settings for the component that asks (must run in an injection context, e.g. a field initializer);
   * nothing is asked while `when` is false (a visitor who is not signed in). */
  settings(when: () => boolean = () => true) {
    return httpResource<ReminderSettings>(() =>
      this.isBrowser && when() ? REMINDERS_URL : undefined,
    );
  }

  /** The superadmin's channel reminders (nothing is asked while `when` is false). */
  channel(when: () => boolean = () => true) {
    return httpResource<ChannelSettings>(() => (this.isBrowser && when() ? CHANNEL_URL : undefined));
  }

  /** The channel's times of the event; an empty list stops its channel messages. `everyone` with the first times. */
  async setChannel(eventId: number, offsets: number[], everyone?: boolean): Promise<void> {
    const url = `${CHANNEL_URL}${eventId}/`;
    if (!offsets.length) await firstValueFrom(this.http.delete(url));
    else await firstValueFrom(this.http.put(url, everyone === undefined ? { offsets } : { offsets, everyone }));
  }

  /** @everyone on or off for the event's channel messages */
  async setEveryone(eventId: number, everyone: boolean): Promise<void> {
    await firstValueFrom(this.http.patch(`${CHANNEL_URL}${eventId}/`, { everyone }));
  }

  /** The event's next channel message as a private DM to the superadmin, without any ping; never throws. */
  async previewChannel(eventId: number): Promise<PreviewResult> {
    if (!this.isBrowser) return 'unavailable';
    try {
      await firstValueFrom(this.http.post(`${CHANNEL_URL}${eventId}/preview/`, {}));
      return 'ok';
    } catch (error) {
      if (!(error instanceof HttpErrorResponse)) return 'unavailable';
      if (error.status === 429) return 'throttled';
      const reason = (error.error as { reason?: PreviewResult } | null)?.reason;
      return reason && PREVIEW_ERRORS.includes(reason) ? reason : 'unavailable';
    }
  }

  /** Remind of the event `offsets` minutes before each start; an empty list stops the reminders. `was` = the times the
   *  page knew before: what another tab set meanwhile stays, the answer has all of them. */
  async setOffsets(eventId: number, offsets: number[], was?: number[]): Promise<number[] | null> {
    const url = `${REMINDERS_URL}${eventId}/`;
    if (!offsets.length) {
      await firstValueFrom(this.http.delete(url));
      return null;
    }
    return (await firstValueFrom(this.http.put<ReminderEvent>(url, { offsets, was }))).offsets;
  }

  /** Discord messages on/off, language of the messages (the site's language). */
  async update(changes: { discord?: boolean; lang?: Lang }): Promise<void> {
    await firstValueFrom(this.http.patch(REMINDERS_URL, changes));
  }

  /** A test DM from the bot right now (3 per 10 minutes); never throws. Nothing is stored on the server. */
  async testDm(): Promise<TestResult> {
    if (!this.isBrowser) return 'unavailable';
    try {
      const answer = await firstValueFrom(
        this.http.post<{ ok: boolean; reason?: 'blocked' | 'unavailable' }>(
          `${REMINDERS_URL}test/`,
          {},
        ),
      );
      return answer.ok ? 'ok' : answer.reason === 'blocked' ? 'blocked' : 'unavailable';
    } catch (error) {
      return error instanceof HttpErrorResponse && error.status === 429
        ? 'throttled'
        : 'unavailable';
    }
  }
}
