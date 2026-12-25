import { isPlatformBrowser } from '@angular/common';
import { HttpClient, httpResource } from '@angular/common/http';
import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { Observable, firstValueFrom } from 'rxjs';
import { Build, GearSlot } from './armory';
import { March, MarchKind, MarchStat } from './kvk-api';

export type MarchChange = Partial<
  { kind: MarchKind | ''; primary: string; secondary: string; primary_skills: string; secondary_skills: string } &
    Record<MarchStat, number | null> &
    Build & { gear_slots: Partial<Record<GearSlot, Build['gear'][GearSlot] | null>> }
>;

/** /api/commanders/marches/ – every commander a march may name (backend/guides/roster.py) */
export const marchCommandersUrl = '/api/commanders/marches/';

export interface MarchCommander {
  name: string;
  /** the portrait, /static/guides/commanders/<file>.webp */
  icon: string;
  /** offered in the picker; false = left out (golden keys, gatherers, epic), listed for the portrait of old marches */
  pick: boolean;
  /** the troop type in the game (infantry, cavalry, archer, leadership, engineering, integration) */
  troop?: string | null;
  /** march type → rank in its pair guide (0 = best); only infantry, cavalry, archer and siege have one */
  meta?: Partial<Record<MarchKind, number>>;
}

export interface PlayerMarches {
  id: number;
  name: string;
  ingame_name: string;
  avatar_url: string;
  /** the player shows the marches to everyone (else only R4 sees them) */
  public: boolean;
  /** the visitor's own marches */
  me: boolean;
  marches: March[];
  /** the last change of one of the marches (ISO) */
  updated_at: string;
}

/** which marches the KvK evaluation counts (backend accounts/pair_check.py counting(), the saved Premenné) */
export interface MarchCounting {
  /** the best `count` by score */
  count: number;
  kinds: MarchKind[];
}

/** GET /api/me/marches/ */
export interface OwnMarches {
  marches: March[];
  max: number;
  public: boolean;
  counting?: MarchCounting;
}

/** The player's marches on /account (backend accounts/march_views.py); browser only, session + CSRF. */
@Injectable({ providedIn: 'root' })
export class MarchesApi {
  private readonly http = inject(HttpClient);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  /** one more when a change of the own marches starts and when it ends – a list asked for before may not know it yet */
  writes = 0;

  private write<T>(request: Observable<T>): Promise<T> {
    this.writes++;
    return firstValueFrom(request).finally(() => this.writes++);
  }

  /** must run in an injection context; `when` false = nothing is asked (/account before the player is known) */
  list(when: () => boolean = () => true) {
    return httpResource<OwnMarches>(() => (this.isBrowser && when() ? '/api/me/marches/' : undefined));
  }

  load(): Promise<OwnMarches> {
    return firstValueFrom(this.http.get<OwnMarches>('/api/me/marches/'));
  }

  /** true = every signed-in player sees the marches, false = only R4 and the superuser */
  setPublic(value: boolean): Promise<{ public: boolean }> {
    return this.write(this.http.patch<{ public: boolean }>('/api/me/marches/', { public: value }));
  }

  /** /marches: the public marches of every player (all of them for R4); must run in an injection context */
  players(when: () => boolean) {
    return httpResource<{ players: PlayerMarches[]; reviewer: boolean }>(() =>
      this.isBrowser && when() ? '/api/marches/' : undefined,
    );
  }

  /** a new march – its type and primary commander are required */
  add(march: MarchChange): Promise<March> {
    return this.write(this.http.post<March>('/api/me/marches/', march));
  }

  update(id: number, change: MarchChange): Promise<March> {
    return this.write(this.http.patch<March>(`/api/me/marches/${id}/`, change));
  }

  /** every own march id once, in the new order; answers like GET */
  reorder(ids: number[]): Promise<OwnMarches> {
    return this.write(this.http.put<OwnMarches>('/api/me/marches/order/', { ids }));
  }

  remove(id: number): Promise<unknown> {
    return this.write(this.http.delete(`/api/me/marches/${id}/`));
  }
}
