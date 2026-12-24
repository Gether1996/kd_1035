import { isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpErrorResponse, httpResource } from '@angular/common/http';
import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { AddOnce } from './add-once';
import { gone } from './gone';

export interface Alarm {
  id: number;
  /** '' = the bot writes "Budík" */
  note: string;
  /** when the thing happens, ISO 8601 UTC */
  target: string;
  /** when the bot writes, ISO 8601 UTC */
  remind_at: string;
}

export interface AlarmList {
  alarms: Alarm[];
  max: number;
}

/** Why a new alarm was refused: the time has passed (or is under a minute away), more than 14 days ahead, too many
 * waiting, anything else */
export type AlarmError = 'too_soon' | 'too_far' | 'limit' | 'failed';

const URL = '/api/me/alarms/';

/** The signed-in player's one-off alarms (backend accounts/alarm_views.py); browser only, session + CSRF. */
@Injectable({ providedIn: 'root' })
export class AlarmsApi {
  private readonly http = inject(HttpClient);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  /** must run in an injection context (a field initializer) */
  list() {
    return httpResource<AlarmList>(() => (this.isBrowser ? URL : undefined));
  }

  private readonly adds = new AddOnce<{ target: string; lead: number; note: string }, Alarm>({
    post: (alarm) => firstValueFrom(this.http.post<Alarm>(URL, alarm)),
    list: async () => (await firstValueFrom(this.http.get<AlarmList>(URL))).alarms,
    same: (saved, { target, lead, note }) =>
      saved.note === note && Date.parse(saved.target) === Date.parse(target) && Date.parse(saved.remind_at) === Date.parse(target) - lead * 60_000,
    // "in 2 h" tried again a minute later
    change: async ({ id }, alarm) => {
      await gone(firstValueFrom(this.http.delete(`${URL}${id}/`)));
      return firstValueFrom(this.http.post<Alarm>(URL, alarm));
    },
  });

  /** `shown` = the alarms on the page */
  async add(target: Date, lead: number, note: string, shown: readonly Alarm[]): Promise<Alarm | AlarmError> {
    try {
      return await this.adds.add({ target: target.toISOString(), lead, note }, shown);
    } catch (e) {
      const body = e instanceof HttpErrorResponse && e.status === 400 ? e.error : null;
      if (body?.detail === 'limit') return 'limit';
      const code = body?.target?.[0];
      return code === 'too_soon' || code === 'too_far' ? code : 'failed';
    }
  }

  async remove(id: number): Promise<boolean> {
    try {
      await firstValueFrom(this.http.delete(`${URL}${id}/`));
      return true;
    } catch (error) {
      // 404: already sent (or cancelled elsewhere) – gone either way
      return error instanceof HttpErrorResponse && error.status === 404;
    }
  }
}
