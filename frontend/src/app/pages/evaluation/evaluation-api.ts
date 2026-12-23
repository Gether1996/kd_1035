import { isPlatformBrowser } from '@angular/common';
import { HttpClient, httpResource } from '@angular/common/http';
import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { EquipmentData } from './equipment';
import { Overview, OverviewPlayer, OverviewRow } from './overview';
import { EvalPlayer } from './scoring';
import { PairRow } from './settings';

/** /api/evaluation/ (backend accounts/evaluation_views.py); the superuser and the evaluators, browser only */
export interface EvaluationData {
  /** null = nothing saved, the defaults count */
  settings: Record<string, unknown> | null;
  /** a save over variables changed meanwhile by another evaluator is refused */
  settings_version: string;
  updated_at: string | null;
  /** the commander pair table – in the database (guides.CommanderPair), the best first; its version guards a save */
  pairs: PairRow[];
  pairs_version: string;
  /** commander → the formations a march he leads should use (guides.CommanderFormation, Gether 14. 10. 2026) */
  formations: Record<string, string[]>;
  formations_version: string;
  players: EvalPlayer[];
  /** the required acclaim the players with the overview switch see now */
  overview: Overview;
}

export type SavedSettings = Pick<
  EvaluationData,
  'settings' | 'settings_version' | 'updated_at' | 'pairs' | 'pairs_version' | 'formations' | 'formations_version'
>;

export type RecordChange = Partial<Pick<EvalPlayer, 'power' | 't4' | 'acclaim_bonus' | 'missed_last' | 'current_acclaim'>>;

@Injectable({ providedIn: 'root' })
export class EvaluationApi {
  private readonly http = inject(HttpClient);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  /** must run in an injection context */
  data(when: () => boolean) {
    return httpResource<EvaluationData>(() => (this.isBrowser && when() ? '/api/evaluation/' : undefined));
  }

  /** the same once, on demand – the page puts it in place of what it shows when nothing is being changed there */
  load(): Promise<EvaluationData> {
    return firstValueFrom(this.http.get<EvaluationData>('/api/evaluation/'));
  }

  /**
   * The variables over the version they were loaded in (else 409 {settings: 'stale'}) and – only when changed on the page – the whole pair table over the version it was loaded in, both
   * or nothing. The table changed meanwhile (admin, another evaluator) → 409 {pairs: 'stale'}; a commander a march
   * cannot name → 400 {pairs: 'unknown', names}. The commanders' formations go along the same way when changed (409 {formations: 'stale'}).
   */
  saveSettings(
    settings: unknown,
    version: string,
    pairs: { rows: PairRow[]; version: string } | null,
    formations: { map: Record<string, string[]>; version: string } | null = null,
  ): Promise<SavedSettings> {
    const body = {
      settings,
      settings_version: version,
      ...(pairs ? { pairs: pairs.rows, pairs_version: pairs.version } : {}),
      ...(formations ? { formations: formations.map, formations_version: formations.version } : {}),
    };
    return firstValueFrom(this.http.put<SavedSettings>('/api/evaluation/settings/', body));
  }

  /** "Požadovaný acclaim" as the players see it – the evaluators and the players with the overview switch */
  overview(when: () => boolean) {
    return httpResource<Overview<OverviewPlayer>>(() => (this.isBrowser && when() ? '/api/evaluation/overview/' : undefined));
  }

  /** "Top 5 equip" – R4 and the superuser: the approved players' infantry, cavalry and archer marches */
  equipment(when: () => boolean) {
    return httpResource<EquipmentData>(() => (this.isBrowser && when() ? '/api/evaluation/equipment/' : undefined));
  }

  /** publishes what the estimate counts now (approved players only, all or nothing; [] takes it back) */
  publish(rows: OverviewRow[]): Promise<Overview> {
    return firstValueFrom(this.http.put<Overview>('/api/evaluation/overview/', { rows }));
  }

  /** many players at once – all or nothing */
  saveRecords(players: (RecordChange & { id: number })[]): Promise<{ players: (RecordChange & { id: number })[] }> {
    return firstValueFrom(
      this.http.patch<{ players: (RecordChange & { id: number })[] }>('/api/evaluation/players/', { players }),
    );
  }

  saveRecord(id: number, change: RecordChange): Promise<RecordChange & { id: number }> {
    return firstValueFrom(this.http.patch<RecordChange & { id: number }>(`/api/evaluation/players/${id}/`, change));
  }
}
