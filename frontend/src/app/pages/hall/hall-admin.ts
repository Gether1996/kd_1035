import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { isPlatformBrowser } from '@angular/common';
import { ChangeDetectionStrategy, Component, EnvironmentInjector, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ArmoryData, armoryIndex } from '../../core/armory';
import { I18n } from '../../core/i18n/i18n';
import { monthStyle } from '../../core/i18n/dates';
import { gone } from '../../core/gone';
import { marchIcon } from '../../core/kvk-api';
import { UnsavedWork } from '../../core/unsaved';
import { Icon } from '../../shared/icon';
import { KeepFocus, focusWhenLost } from '../../shared/keep-focus';
import { plural } from '../reminders/format';
import { EquipmentData, EquipmentPlayer } from '../evaluation/equipment';
import { equipmentWinners } from './equipment-winners';
import {
  EQUIPMENT_TROOPS,
  EquipmentTroop,
  FortsWeek,
  HALL_ICONS,
  HALL_ORDER,
  HallArchive,
  HallCategory,
  HallData,
  HallEntry,
  TROOP_NOTES,
  archiveDate,
  portrait,
  troopOfPlace,
  weekRange,
} from './hall-data';

/** a player of the website to choose from (the superadmin's list of players, /api/kvk/reviewers/) */
interface Choice {
  id: number;
  name: string;
  ingame_name: string;
  approved: boolean;
}

/** what the form of one place holds */
interface Draft {
  player: number | null;
  name: string;
  /** '' = none */
  count: string;
}

type Problem = 'name' | 'photo' | 'failed' | 'changed';

/** "Načítať z Top 5 equip": nothing yet, loading, the winners to confirm, nobody has any equipment, failed */
type EquipmentLoad = 'idle' | 'loading' | 'preview' | 'empty' | 'failed';

/** "Uložiť do archívu": no label, no category with names, the request failed */
type ArchiveProblem = 'label' | 'categories' | 'failed' | 'dates' | 'unsaved';

/** what the box of the forts week says under its buttons */
type FortsState =
  | 'weekSaved'
  | 'archived'
  | 'week'
  | 'empty'
  | 'noWeek'
  | 'noWebhook'
  | 'discord'
  | 'uncertain'
  | 'published'
  | 'unsaved'
  | 'changed'
  | 'failed';

const FORTS_ERRORS: Record<string, FortsState> = {
  empty: 'empty',
  week: 'noWeek',
  no_webhook: 'noWebhook',
  published: 'published',
  changed: 'changed',
};

const iso = (d: Date) => [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');

/** the last full week, Monday to Sunday (YYYY-MM-DD) – offered before a week is saved */
export function lastWeek(today = new Date()): { from: string; to: string } {
  const monday = new Date(today);
  monday.setDate(today.getDate() - ((today.getDay() + 6) % 7) - 7);
  const sunday = new Date(monday);
  sunday.setDate(monday.getDate() + 6);
  return { from: iso(monday), to: iso(sunday) };
}

/** a YYYY-MM-DD day moved by `days` (the local calendar – no time zone shifts the date) */
export function addDays(day: string, days: number): string {
  const [y, m, d] = day.split('-').map(Number);
  return iso(new Date(y, m - 1, d + days));
}

/**
 * The superadmin's editor of the Hall of Fame (the "Upraviť" tab of /hall-of-fame, Gether 28. 10. 2026: "kde si to
 * budem vedieť editovať a nastavovať, kto kde bude, meniť tú fotku"): a form per place – a player of the website or a
 * name, the reason in SK/CZ, a photo (once the place is saved) – each saved on its own.
 */
@Component({
  selector: 'app-hall-admin',
  imports: [Icon, KeepFocus],
  templateUrl: './hall-admin.html',
  styleUrl: './hall-admin.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HallAdmin {
  private readonly injector = inject(EnvironmentInjector);
  protected readonly i18n = inject(I18n);
  protected readonly t = this.i18n.t;
  private readonly http = inject(HttpClient);

  protected readonly order = HALL_ORDER;
  protected readonly troops = EQUIPMENT_TROOPS;
  protected readonly troopOfPlace = troopOfPlace;
  protected readonly troopIcon = marchIcon;
  protected readonly icons = HALL_ICONS;
  protected readonly portrait = portrait;
  protected readonly entries = signal<HallEntry[]>([]);
  protected readonly places = signal<Record<HallCategory, number> | null>(null);
  protected readonly players = signal<Choice[]>([]);
  protected readonly failed = signal(false);
  /** the forms by `category-place` */
  protected readonly drafts = signal<Record<string, Draft>>({});
  protected readonly busy = signal<string | null>(null);
  protected readonly saved = signal<string | null>(null);
  protected readonly problems = signal<Record<string, Problem>>({});
  protected readonly confirm = signal<string | null>(null);
  /** the best equipment from Top 5 equip – the winner of each troop type before it is written */
  protected readonly equipmentLoad = signal<EquipmentLoad>('idle');
  protected readonly winners = signal<(EquipmentPlayer | null)[]>([]);

  /**
   * The week of the fort destroyers (Gether 7. 11. 2026): its dates, "Zverejniť … na Discord" once – then the forts are
   * locked – and "Uložiť do archívu", which empties the category
   */
  protected readonly week = signal<FortsWeek | null>(null);
  protected readonly weekFrom = signal('');
  protected readonly weekTo = signal('');
  protected readonly fortsState = signal<FortsState | null>(null);
  protected readonly locked = computed(() => !!this.week()?.published_at);
  protected readonly fortsMessage = computed(() => {
    const state = this.fortsState();
    const f = this.t().hall.edit.forts;
    if (!state) return '';
    return state === 'weekSaved' ? f.weekSaved : state === 'archived' ? f.archived : f.errors[state];
  });
  protected readonly publishedAt = computed(() => {
    const at = this.week()?.published_at;
    if (!at) return '';
    const when = new Intl.DateTimeFormat(this.i18n.locale(), {
      day: 'numeric',
      month: monthStyle(this.i18n.locale()),
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(at));
    return this.t().hall.edit.forts.published.replace('{at}', when);
  });
  protected readonly weekRange = (from: string | null | undefined, to: string | null | undefined) =>
    weekRange(from, to, this.i18n.lang());

  /** Sieň legiend: the saved archives, newest first, and the form that saves the hall into a new one */
  protected readonly archives = signal<HallArchive[]>([]);
  protected readonly archiveLabel = signal('');
  /** the ticked categories; null = the default (every filled one but the mascots) */
  protected readonly archivePick = signal<HallCategory[] | null>(null);
  protected readonly archiveProblem = signal<ArchiveProblem | null>(null);
  /** the categories with someone in them – the only ones there is something to archive of */
  protected readonly filled = computed(() =>
    this.order.filter((category) => this.entries().some((e) => e.category === category)),
  );
  protected readonly picked = computed(
    () => this.archivePick() ?? this.filled().filter((category) => category !== 'mascot'),
  );

  /** approved players first, then the others, each by name */
  protected readonly choices = computed(() =>
    [...this.players()].sort((a, b) => Number(b.approved) - Number(a.approved) || this.label(a).localeCompare(this.label(b))),
  );

  constructor() {
    inject(UnsavedWork).watch(
      () =>
        !!this.archiveLabel().trim() ||
        this.archiveTyped() ||
        Object.keys(this.drafts()).some((key) => this.dirty(key)),
    );
    if (isPlatformBrowser(inject(PLATFORM_ID))) void this.load();
  }

  private async load(): Promise<void> {
    try {
      const [hall, players] = await Promise.all([
        firstValueFrom(this.http.get<HallData>('/api/hall/')),
        firstValueFrom(this.http.get<{ players: Choice[] }>('/api/kvk/reviewers/')),
      ]);
      this.entries.set(hall.entries);
      this.archives.set(hall.archive ?? []);
      this.setWeek(hall.forts_week ?? { from: null, to: null });
      this.places.set(hall.places ?? null);
      this.players.set(players.players);
      const drafts: Record<string, Draft> = {};
      for (const e of hall.entries) drafts[this.key(e.category, e.place)] = this.draftOf(e);
      this.drafts.set(drafts);
    } catch {
      this.failed.set(true);
    }
  }

  protected key(category: HallCategory, place: number): string {
    return `${category}-${place}`;
  }

  private dirty(key: string): boolean {
    const at = key.lastIndexOf('-');
    return this.unsaved(key.slice(0, at) as HallCategory, Number(key.slice(at + 1)));
  }

  protected range(category: HallCategory): number[] {
    return Array.from({ length: this.places()?.[category] ?? 0 }, (_, i) => i + 1);
  }

  protected entry(category: HallCategory, place: number): HallEntry | undefined {
    return this.entries().find((e) => e.category === category && e.place === place);
  }

  /** the place as this page shows it: the server refuses to write over one changed elsewhere meanwhile */
  private seenPlace(category: HallCategory, place: number): { params: { seen: string } } {
    return { params: { seen: this.entry(category, place)?.version ?? '' } };
  }

  protected draft(category: HallCategory, place: number): Draft {
    return this.drafts()[this.key(category, place)] ?? { player: null, name: '', count: '' };
  }

  protected set(category: HallCategory, place: number, change: Partial<Draft>): void {
    const key = this.key(category, place);
    this.drafts.update((d) => ({ ...d, [key]: { ...this.draft(category, place), ...change } }));
    this.saved.set(null);
  }

  protected pick(category: HallCategory, place: number, value: string): void {
    this.set(category, place, { player: value ? Number(value) : null });
  }

  /** the in-game name alone, the Discord name only without one (Gether 7. 11. 2026: "nedávaj do zátvorky jeho discord meno") */
  protected label(p: Choice): string {
    return p.ingame_name || p.name;
  }

  protected async save(event: Event, category: HallCategory, place: number): Promise<void> {
    event.preventDefault();
    const key = this.key(category, place);
    if (this.nobody(category, place)) return this.problem(key, 'name');
    await this.run(key, async () => {
      await this.put(category, place);
      this.saved.set(key);
    });
  }

  private nobody(category: HallCategory, place: number): boolean {
    const d = this.draft(category, place);
    return !d.player && !d.name.trim();
  }

  private async put(category: HallCategory, place: number): Promise<void> {
    const d = this.draft(category, place);
    const entry = await firstValueFrom(
      this.http.put<HallEntry>(`/api/hall/${category}/${place}/`, {
        player: d.player,
        name: d.name.trim(),
        // the reasons are gone from the editor (Gether 7. 11. 2026: "to nepoužívam vôbec") – a save empties them
        note_sk: '',
        note_cs: '',
        count: d.count.trim(),
      }, this.seenPlace(category, place)),
    );
    this.store(entry);
    // what was typed while the answer was on its way stays, unsaved
    if (this.draft(category, place) === d) this.drafts.update((all) => ({ ...all, [this.key(category, place)]: this.draftOf(entry) }));
  }

  /** the form says something else than what is saved */
  private unsaved(category: HallCategory, place: number): boolean {
    const d = this.draft(category, place);
    const e = this.entry(category, place);
    const was = e ? this.draftOf(e) : { player: null, name: '', count: '' };
    return d.player !== was.player || d.name.trim() !== was.name || d.count.trim() !== was.count;
  }

  protected async clear(category: HallCategory, place: number): Promise<void> {
    const key = this.key(category, place);
    this.confirm.set(null);
    await this.run(key, async () => {
      await firstValueFrom(this.http.delete(`/api/hall/${category}/${place}/`, this.seenPlace(category, place)));
      this.entries.update((list) => list.filter((e) => !(e.category === category && e.place === place)));
      this.drafts.update((d) => {
        const { [key]: _gone, ...rest } = d;
        return rest;
      });
    });
  }

  protected async upload(category: HallCategory, place: number, input: HTMLInputElement): Promise<void> {
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const key = this.key(category, place);
    if (!file.type.startsWith('image/') || file.size > 10 * 1024 * 1024) return this.problem(key, 'photo');
    // the photo is of who the form shows – someone picked just now is saved first, else it lands on the one before
    const first = this.unsaved(category, place);
    if (first && this.nobody(category, place)) return this.problem(key, 'name');
    const form = new FormData();
    form.append('photo', file);
    await this.run(key, async () => {
      if (first) await this.put(category, place);
      const url = `/api/hall/${category}/${place}/photo/`;
      this.store(await firstValueFrom(this.http.post<HallEntry>(url, form, this.seenPlace(category, place))));
    });
  }

  protected async removePhoto(category: HallCategory, place: number): Promise<void> {
    const slot = document.activeElement?.closest('.slot');
    await this.run(this.key(category, place), async () => {
      const url = `/api/hall/${category}/${place}/photo/`;
      this.store(await firstValueFrom(this.http.delete<HallEntry>(url, this.seenPlace(category, place))));
    });
    // the button went with the photo: on to the one that uploads another
    if (slot) focusWhenLost(this.injector, () => [slot.querySelector<HTMLElement>('input[type="file"]')]);
  }

  /**
   * The winners of Top 5 equip (/api/evaluation/equipment/ and the armory, scored in the browser exactly like its tab)
   * shown before anything is written
   */
  protected async loadEquipment(): Promise<void> {
    this.equipmentLoad.set('loading');
    this.problems.update(({ equipment: _old, ...rest }) => rest);
    try {
      const [data, armory] = await Promise.all([
        firstValueFrom(this.http.get<EquipmentData>('/api/evaluation/equipment/')),
        firstValueFrom(this.http.get<ArmoryData>('/api/armory/')),
      ]);
      const winners = equipmentWinners(data, armoryIndex(armory));
      this.winners.set(winners);
      this.equipmentLoad.set(winners.some(Boolean) ? 'preview' : 'empty');
    } catch {
      this.equipmentLoad.set('failed');
    }
  }

  /**
   * Writes the three places at once (PUT /api/hall/equipment/): the player of the website (their avatar shows), no
   * number, the troop type as the reason in SK and CZ; a troop type nobody scored in is emptied. A photo stays with a
   * player who keeps a place.
   */
  protected async applyEquipment(): Promise<void> {
    const moved = new Set<number>();
    const entries = this.winners().map((player, i) => {
      if (!player) return null;
      const troop = EQUIPMENT_TROOPS[i];
      const before = this.entries().find(
        (e) => e.category === 'equipment' && e.player === player.id && !!e.photo && !moved.has(e.id),
      );
      if (before) moved.add(before.id);
      return {
        player: player.id,
        name: '',
        count: '',
        ...TROOP_NOTES[troop],
        photo_from: before?.id ?? null,
      };
    });
    await this.run('equipment', async () => {
      const seen = this.entries()
        .filter((e) => e.category === 'equipment')
        .sort((a, b) => a.place - b.place)
        .map((e) => e.version ?? '')
        .join(',');
      const saved = await firstValueFrom(
        this.http.put<{ entries: HallEntry[] }>('/api/hall/equipment/', { entries }, { params: { seen } }),
      );
      this.entries.update((list) => [...list.filter((e) => e.category !== 'equipment'), ...saved.entries]);
      this.drafts.update((d) => {
        const rest = Object.fromEntries(Object.entries(d).filter(([key]) => !key.startsWith('equipment-')));
        for (const e of saved.entries) rest[this.key(e.category, e.place)] = this.draftOf(e);
        return rest;
      });
      this.equipmentLoad.set('idle');
      this.saved.set('equipment');
    });
  }

  protected troopName(troop: EquipmentTroop): string {
    return this.t().marches.build.troops[troop];
  }

  protected togglePick(category: HallCategory): void {
    const picked = this.picked();
    this.archivePick.set(
      picked.includes(category) ? picked.filter((c) => c !== category) : [...picked, category],
    );
    this.archiveProblem.set(null);
    this.saved.set(null);
  }

  /** a place typed over and not saved would be archived with its old name; an unticked category may wait */
  private archiveUnsaved(categories: HallCategory[]): boolean {
    return Object.keys(this.drafts()).some((key) => {
      const category = key.slice(0, key.lastIndexOf('-')) as HallCategory;
      return this.dirty(key) && (categories.includes(category) || !this.filled().includes(category));
    });
  }

  /**
   * POST /api/hall/archive/: the names, numbers and reasons of the ticked categories as they are now ("KvK 3") – the
   * hall can be rewritten after it
   */
  protected async saveArchive(event: Event): Promise<void> {
    event.preventDefault();
    // a double click would save the hall twice
    if (this.busy() === 'archive') return;
    const label = this.archiveLabel().trim();
    const categories = this.picked().filter((category) => this.filled().includes(category));
    if (!label) return this.archiveProblem.set('label');
    if (this.archiveUnsaved(categories)) return this.archiveProblem.set('unsaved');
    if (!categories.length) return this.archiveProblem.set('categories');
    await this.runArchive('archive', async () => {
      const saved = await firstValueFrom(
        this.http.post<{ archive: HallArchive[] }>('/api/hall/archive/', { label, categories }),
      );
      this.archives.set(saved.archive);
      this.archiveLabel.set('');
      this.archivePick.set(null);
      this.saved.set('archive');
    });
  }

  /** the archive whose name and days are being edited by hand (Gether 16. 11. 2026) */
  protected readonly editingArchive = signal<number | null>(null);
  /** something was typed in its form */
  protected readonly archiveTyped = signal(false);

  protected openArchive(id: number | null): void {
    this.editingArchive.set(id);
    this.archiveTyped.set(false);
    this.archiveProblem.set(null);
  }

  protected async editArchive(id: number, label: string, from: string, to: string): Promise<void> {
    label = label.trim();
    if (!label) return this.archiveProblem.set('label');
    // both days or neither, the first not after the last
    if (!!from !== !!to || (from && to < from)) return this.archiveProblem.set('dates');
    // only what was changed here: the rest may be from another tab
    const before = this.archives().find((a) => a.id === id);
    const change = {
      ...(label !== before?.label && { label }),
      ...((from !== (before?.week_from ?? '') || to !== (before?.week_to ?? '')) && {
        week_from: from || null,
        week_to: to || null,
      }),
    };
    if (!Object.keys(change).length) return this.openArchive(null);
    await this.runArchive(`archive-${id}`, async () => {
      const saved = await firstValueFrom(
        this.http.patch<{ archive: HallArchive[] }>(`/api/hall/archive/${id}/`, change),
      );
      this.archives.set(saved.archive);
      this.openArchive(null);
      this.saved.set('archive');
    });
  }

  protected async deleteArchive(id: number): Promise<void> {
    this.confirm.set(null);
    await this.runArchive(`archive-${id}`, async () => {
      await gone(firstValueFrom(this.http.delete(`/api/hall/archive/${id}/`)));
      const index = this.archives().findIndex((a) => a.id === id);
      this.archives.update((list) => list.filter((a) => a.id !== id));
      // the row went with its button: on to the next one
      focusWhenLost(this.injector, () => {
        const rows = document.querySelectorAll<HTMLElement>('.archive__row .archive__change');
        return [rows[Math.min(index, rows.length - 1)], document.getElementById('hall-archives')];
      });
    });
  }

  /** "5 mien" */
  protected names(n: number): string {
    return plural(n, this.t().hall.edit.archive.names);
  }

  protected archiveDate(iso: string): string {
    return archiveDate(iso, this.i18n.locale());
  }

  private async runArchive(key: string, request: () => Promise<void>): Promise<void> {
    this.busy.set(key);
    this.saved.set(null);
    this.archiveProblem.set(null);
    try {
      await request();
    } catch (err) {
      const empty = err instanceof HttpErrorResponse && err.status === 400 && err.error?.categories;
      this.archiveProblem.set(empty ? 'categories' : 'failed');
    } finally {
      this.busy.set(null);
    }
  }

  /** the saved place; its form keeps what is typed in it */
  private store(entry: HallEntry): void {
    this.entries.update((list) => [
      ...list.filter((e) => !(e.category === entry.category && e.place === entry.place)),
      entry,
    ]);
  }

  private draftOf(e: HallEntry): Draft {
    return { player: e.player ?? null, name: e.custom_name ?? '', count: e.count ?? '' };
  }

  // ---------------------------------------------------------------- the week of the fort destroyers

  private setWeek(week: FortsWeek): void {
    this.week.set(week);
    const offered = lastWeek();
    this.weekFrom.set(week.from ?? offered.from);
    this.weekTo.set(week.to ?? offered.to);
  }

  /**
   * The arrows of the week (Gether 7. 11. 2026: "vždy presne daný týždeň od pondelka do nedele … intuitívne"): a whole
   * week back or forward, never two loose days
   */
  protected shiftWeek(weeks: number): void {
    this.weekFrom.update((day) => addDays(day, 7 * weeks));
    this.weekTo.update((day) => addDays(day, 7 * weeks));
    this.fortsState.set(null);
  }

  /** PUT /api/hall/forts/week/ – the Monday and the Sunday of the ranking */
  protected async saveWeek(event: Event): Promise<void> {
    event.preventDefault();
    const from = this.weekFrom();
    const to = this.weekTo();
    if (!from || !to || to < from) return this.fortsState.set('week');
    await this.runForts('week', async () => {
      this.setWeek(await firstValueFrom(this.http.put<FortsWeek>('/api/hall/forts/week/', { week_from: from, week_to: to })));
      this.fortsState.set('weekSaved');
    });
  }

  /** a name or a number of the ranking typed but not saved – neither posted nor archived without it */
  private fortsUnsaved(): boolean {
    return !this.locked() && this.range('forts').some((place) => this.unsaved('forts', place));
  }

  /** POST /api/hall/forts/publish/ – the ranking to the channel sieň-slávy with @everyone, once */
  protected async publish(): Promise<void> {
    this.confirm.set(null);
    if (this.fortsUnsaved()) return this.fortsState.set('unsaved');
    await this.runForts('publish', async () => {
      this.setWeek(
        // the week in the picker, saved or not, like the archive below
        await firstValueFrom(
          this.http.post<FortsWeek>('/api/hall/forts/publish/', {
            week_from: this.weekFrom(),
            week_to: this.weekTo(),
            seen: this.seen(),
          }),
        ),
      );
    });
  }

  /** POST /api/hall/forts/archive/ – into Sieň legiend with the week; the category is emptied, the next week offered */
  protected async archiveForts(): Promise<void> {
    this.confirm.set(null);
    if (this.fortsUnsaved()) return this.fortsState.set('unsaved');
    await this.runForts('fortsArchive', async () => {
      const saved = await firstValueFrom(
        // the week in the picker, saved or not (8. 11. 2026) – the server keeps a posted one
        this.http.post<{ archive: HallArchive[]; forts_week: FortsWeek }>('/api/hall/forts/archive/', {
          week_from: this.weekFrom(),
          week_to: this.weekTo(),
          seen: this.seen(),
        }),
      );
      this.archives.set(saved.archive);
      this.setWeek(saved.forts_week);
      this.entries.update((list) => list.filter((e) => e.category !== 'forts'));
      this.drafts.update((d) => Object.fromEntries(Object.entries(d).filter(([key]) => !key.startsWith('forts-'))));
      this.fortsState.set('archived');
    });
  }

  private async runForts(key: string, request: () => Promise<void>): Promise<void> {
    this.busy.set(key);
    this.saved.set(null);
    this.fortsState.set(null);
    try {
      await request();
    } catch (err) {
      const body = err instanceof HttpErrorResponse ? err.error : null;
      const detail = typeof body?.detail === 'string' ? body.detail : '';
      if (body?.week) this.fortsState.set('week');
      else if (detail === 'discord') this.fortsState.set(body.uncertain ? 'uncertain' : 'discord');
      else this.fortsState.set(FORTS_ERRORS[detail] ?? 'failed');
      // posted, archived or rewritten meanwhile (another tab, another device): show it as it is now
      if (detail === 'published' || detail === 'changed') void this.reloadForts();
    } finally {
      this.busy.set(null);
    }
  }

  /** the ranking shown, for the server to compare with its own */
  private seen(): { week: string | null; entries: [number, string, string][] } {
    const entries = this.entries()
      .filter((e) => e.category === 'forts')
      .sort((a, b) => a.place - b.place)
      .map((e): [number, string, string] => [e.place, e.name, e.count ?? '']);
    return { week: this.week()?.from ?? null, entries };
  }

  private async reloadForts(): Promise<void> {
    try {
      const hall = await firstValueFrom(this.http.get<HallData>('/api/hall/'));
      if (hall.forts_week) this.setWeek(hall.forts_week);
      this.archives.set(hall.archive ?? []);
      const forts = hall.entries.filter((e) => e.category === 'forts');
      this.entries.update((list) => [...list.filter((e) => e.category !== 'forts'), ...forts]);
      this.drafts.update((d) => ({
        ...Object.fromEntries(Object.entries(d).filter(([key]) => !key.startsWith('forts-'))),
        ...Object.fromEntries(forts.map((e) => [this.key(e.category, e.place), this.draftOf(e)])),
      }));
    } catch {
      // the message says enough
    }
  }

  /** the hall as it is now; what is typed stays only at places nobody touched, never at the refused one */
  private async reloadPlaces(refused: string): Promise<void> {
    try {
      const hall = await firstValueFrom(this.http.get<HallData>('/api/hall/'));
      const versions = (list: HallEntry[]) => new Map(list.map((e) => [this.key(e.category, e.place), e.version]));
      const before = versions(this.entries());
      const now = versions(hall.entries);
      const typed = Object.entries(this.drafts()).filter(
        ([key]) => key !== refused && before.get(key) === now.get(key) && this.dirty(key),
      );
      this.entries.set(hall.entries);
      this.archives.set(hall.archive ?? []);
      this.drafts.set({
        ...Object.fromEntries(hall.entries.map((e) => [this.key(e.category, e.place), this.draftOf(e)])),
        ...Object.fromEntries(typed),
      });
      // the picked week stays unless the forts were posted or archived
      if (hall.forts_week && (hall.forts_week.published_at ?? null) !== (this.week()?.published_at ?? null)) this.setWeek(hall.forts_week);
    } catch {
      // the message says enough
    }
  }

  private problem(key: string, problem: Problem): void {
    this.problems.update((p) => ({ ...p, [key]: problem }));
  }

  /** one request of a place at a time; its problem shown under its form */
  private async run(key: string, request: () => Promise<void>): Promise<void> {
    // a double click: the second one would send the version the first one just replaced
    if (this.busy() === key) return;
    this.busy.set(key);
    this.saved.set(null);
    this.problems.update(({ [key]: _old, ...rest }) => rest);
    try {
      await request();
    } catch (err) {
      // rewritten, posted or archived elsewhere meanwhile: shown as it is now
      if (err instanceof HttpErrorResponse && err.status === 409) {
        await this.reloadPlaces(key);
        return this.problem(key, 'changed');
      }
      const photo = err instanceof HttpErrorResponse && err.status === 400 && err.error?.photo;
      const name = err instanceof HttpErrorResponse && err.status === 400 && err.error?.name;
      this.problem(key, photo ? 'photo' : name ? 'name' : 'failed');
    } finally {
      this.busy.set(null);
    }
  }
}
