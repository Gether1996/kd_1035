import { isPlatformBrowser } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { GuideCategory, Lang } from './i18n/i18n';
import { pick } from './i18n/pick';

export interface EventGuide {
  category: GuideCategory;
  slug: string;
  title_sk: string;
  title_cs: string;
  title_en?: string;
}

/** What anyone may see about a kingdom event. */
export interface PublicEvent {
  id: number;
  name_sk: string;
  /** '' = the Slovak name is shown */
  name_cs: string;
  name_en?: string;
  /** game art (/static/kingdom/events/…), null = a monogram is shown */
  icon: string | null;
  /** minutes before the start that leadership offers for personal reminders */
  offered: number[];
  /** published guide only */
  guide: EventGuide | null;
}

/** The type of one run of an event (20 GH: Training Day…) and what its top reward takes. */
export interface EventVariant {
  name_sk: string;
  /** '' = the Slovak name */
  name_cs: string;
  name_en?: string;
  /** game art, null = the event's icon */
  icon: string | null;
  /** '' = not noted */
  max_reward_sk: string;
  /** '' = the Slovak text */
  max_reward_cs: string;
  max_reward_en?: string;
}

/** One run of an event. */
export interface Occurrence extends PublicEvent {
  /** ISO 8601 in UTC */
  start: string;
  /** null = no end (duration 0) */
  end: string | null;
  /** 0 = one-off */
  repeat_days: number;
  /** no fixed cycle – leadership sets each date */
  irregular: boolean;
  /** the type leadership gave this run (its icon is then in `icon`); null/missing = none */
  variant?: EventVariant | null;
}

/** An irregular event with its next (or running) date; both null while leadership has not announced one. */
export interface IrregularEvent extends PublicEvent {
  start: string | null;
  end: string | null;
  /** the type of that date, null = none given */
  variant?: EventVariant | null;
}

export interface EventCalendar {
  /** the days asked for (Europe/Bratislava), both included */
  from: string;
  to: string;
  /** soonest first; a multi-day event that started before `from` and still runs is included */
  occurrences: Occurrence[];
  /** every irregular event, the next date first, then those without one ("termín oznámime") */
  irregular: IrregularEvent[];
}

export function isOccurrence(item: PublicEvent): item is Occurrence {
  return 'start' in item;
}

export function eventName(item: Pick<PublicEvent, 'name_sk' | 'name_cs'>, lang: Lang): string {
  return pick(item, 'name', lang);
}

/** Public calendar of kingdom events (/api/events/). Only asked in the browser. */
@Injectable({ providedIn: 'root' })
export class EventsApi {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  /** Occurrences in the days `range()` returns, again whenever it changes (call in an injection context). A new
   * `version` asks past the browser cache (the answer is cached for 5 minutes) – after a superuser's change. */
  calendar(range: () => { from: string; to: string } | null, version: () => number = () => 0) {
    return httpResource<EventCalendar>(() => {
      const days = range();
      if (!this.isBrowser || !days) return undefined;
      const v = version();
      return { url: '/api/events/', params: v ? { ...days, v } : { ...days } };
    });
  }
}
