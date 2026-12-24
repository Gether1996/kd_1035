import { httpResource } from '@angular/common/http';
import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  EnvironmentInjector,
  Injector,
  OnInit,
  PLATFORM_ID,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { EventNote, EventsAdminApi, eventNotesUrl } from '../../../core/events-admin-api';
import { gone } from '../../../core/gone';
import { I18n } from '../../../core/i18n/i18n';
import { KINGDOM_ZONE, otherYear, zoneName } from '../../../core/kingdom-zone';
import { monthStyle } from '../../../core/i18n/dates';
import { copyText } from '../../../shared/copy-link';
import { Icon } from '../../../shared/icon';
import { focusWhenLost } from '../../../shared/keep-focus';
import { storageKey } from '../../../core/storage';
import { NOTES_TEXTS } from './notes-texts';

interface Unsaved {
  draft: string;
  editing: number | null;
  editText: string;
  editFrom: string;
}

/**
 * What was typed but not saved – offered again when the event opens: after the dialog closed (Esc, the cross, Back) and
 * after a reload of the page. In sessionStorage: this browser tab only, gone with it.
 */
const UNSAVED = {
  key: (id: string) => storageKey(`event-note.${id}`),
  read(id: string): Unsaved | null {
    try {
      return JSON.parse(sessionStorage.getItem(this.key(id)) ?? 'null') as Unsaved | null;
    } catch {
      return null;
    }
  },
  write(id: string, text: Unsaved | null): void {
    try {
      if (text) sessionStorage.setItem(this.key(id), JSON.stringify(text));
      else sessionStorage.removeItem(this.key(id));
    } catch {
      // storage blocked or full: the text stays in the open dialog only
    }
  },
};

/**
 * The superadmin's notes to an event in the calendar's dialog (Gether 12. 11. 2026: "ku eventu 20 GH … viaceré
 * poznámky, nech si to drží aj históriu, lebo každý raz píšem email s poradím hráčov"): a field for a new note about
 * the run open in the dialog, below it every note of the event, the newest run first – copy (for the email), edit,
 * delete after a second click. Only the superadmin sees them; they never go into the git snapshot (accounts app).
 */
@Component({
  selector: 'app-event-notes',
  imports: [Icon],
  templateUrl: './event-notes.html',
  styleUrl: './event-notes.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EventNotes implements OnInit {
  readonly eventId = input.required<number>();
  /** the run open in the dialog (ISO); null = an irregular event without a date – the note is about the event */
  readonly runStart = input<string | null>(null);

  private readonly i18n = inject(I18n);
  protected readonly x = computed(() => NOTES_TEXTS[this.i18n.lang()]);
  private readonly api = inject(EventsAdminApi);
  private readonly injector = inject(Injector);
  private readonly environment = inject(EnvironmentInjector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  protected readonly data = httpResource<{ notes: EventNote[] }>(() =>
    this.isBrowser ? eventNotesUrl(this.eventId()) : undefined,
  );
  protected readonly notes = computed(() => (this.data.hasValue() ? this.data.value().notes : []));

  protected readonly draft = signal('');
  protected readonly saving = signal(false);
  protected readonly failed = signal(false);
  /** the note being edited and its text */
  protected readonly editing = signal<number | null>(null);
  protected readonly editText = signal('');
  /** the text before the edit */
  private readonly editFrom = signal('');
  /** a new note or an edited one is not saved yet – the dialog then ignores a click next to it */
  readonly unsaved = computed(() => !!this.draft().trim() || this.editDirty());
  private readonly editDirty = computed(() => {
    const id = this.editing();
    // a note deleted meanwhile (another tab) has nowhere to be saved
    const gone = this.data.hasValue() && !this.notes().some((note) => note.id === id);
    return id !== null && !gone && this.editText() !== this.editFrom();
  });
  /** the note whose "Zmazať" was clicked once */
  protected readonly confirming = signal<number | null>(null);
  protected readonly copied = signal<number | null>(null);
  private copiedTimer: ReturnType<typeof setTimeout> | undefined;

  /** "K termínu 13. 11. 2026" for the field */
  protected readonly forRun = computed(() => {
    const start = this.runStart();
    return start ? this.x().forRun.replace('{date}', this.day(start)) : this.x().general;
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      clearTimeout(this.copiedTimer);
      this.destroyed = true;
      // a save on its way: whether the text is still unsaved is known when it answers
      if (this.saving()) UNSAVED.write(this.key(), null);
      else this.keep();
    });
  }

  private destroyed = false;

  /** the event and the run the text is about */
  private key(): string {
    return `${this.eventId()} ${this.runStart() ?? ''}`;
  }

  private keep(): void {
    const text = { draft: this.draft(), editing: this.editing(), editText: this.editText(), editFrom: this.editFrom() };
    if (this.isBrowser) UNSAVED.write(this.key(), this.unsaved() ? text : null);
  }

  ngOnInit(): void {
    const kept = this.isBrowser ? UNSAVED.read(this.key()) : null;
    if (kept) {
      this.draft.set(kept.draft);
      this.editing.set(kept.editing);
      this.editText.set(kept.editText);
      this.editFrom.set(kept.editFrom);
    }
    // the page was reloaded while the note was being saved: it is in the list, not a draft any more
    let restored = kept?.draft.trim() ?? '';
    effect(
      () => {
        if (!restored || !this.data.hasValue()) return;
        const start = this.runStart() && Date.parse(this.runStart()!);
        const same = untracked(this.draft).trim() === restored;
        const saved = same && this.notes().some((n) => n.text === restored && (n.run_start && Date.parse(n.run_start)) === start);
        restored = '';
        if (saved) this.draft.set('');
      },
      { injector: this.injector },
    );
    // as it is typed: a reload of the page asks nothing and calls nothing
    effect(() => this.keep(), { injector: this.injector });
  }

  /** the run's day in UTC – game events start at 00:00 UTC */
  protected day(iso: string): string {
    return new Intl.DateTimeFormat(this.i18n.locale(), {
      day: 'numeric',
      month: monthStyle(this.i18n.locale()),
      year: 'numeric',
      timeZone: 'UTC',
    }).format(new Date(iso));
  }

  /** "upravené 12. 11. 14:03" when the note changed after it was written */
  protected edited(note: EventNote): string {
    if (new Date(note.updated_at).getTime() - new Date(note.created_at).getTime() < 60_000) return '';
    const at = new Intl.DateTimeFormat(this.i18n.locale(), {
      day: 'numeric',
      month: monthStyle(this.i18n.locale()),
      hour: '2-digit',
      minute: '2-digit',
      timeZone: KINGDOM_ZONE,
      ...zoneName(this.i18n.locale()),
      ...otherYear(new Date(note.updated_at)),
    }).format(new Date(note.updated_at));
    return this.x().edited.replace('{date}', at);
  }

  protected async add(): Promise<void> {
    const text = this.draft().trim();
    if (!text || this.saving()) return;
    await this.save(async () => {
      await this.api.addNote(this.eventId(), text, this.runStart());
      // more typed meanwhile stays
      if (this.draft().trim() === text) this.draft.set('');
    });
    this.focus('.notes__new textarea');
  }

  protected startEdit(note: EventNote): void {
    // another note with a changed text is open: it would be dropped
    if (this.editDirty() && !confirm(this.i18n.t().leaveUnsaved)) return;
    this.confirming.set(null);
    this.editing.set(note.id);
    this.editText.set(note.text);
    this.editFrom.set(note.text);
  }

  protected async saveEdit(note: EventNote): Promise<void> {
    const text = this.editText().trim();
    if (!text || this.saving()) return;
    await this.save(async () => {
      await this.api.updateNote(note.id, text);
      if (this.data.hasValue())
        this.data.value.update(({ notes }) => ({ notes: notes.map((n) => (n.id === note.id ? { ...n, text } : n)) }));
      // another note may be open by now
      if (this.editing() !== note.id) return;
      if (this.editText().trim() === text) this.editing.set(null);
      else this.editFrom.set(text);
    });
    this.focus(`#event-note-edit-${note.id}`);
  }

  protected async remove(note: EventNote): Promise<void> {
    if (this.confirming() !== note.id) {
      this.confirming.set(note.id);
      return;
    }
    await this.save(async () => {
      await gone(this.api.removeNote(note.id));
      this.confirming.set(null);
      if (this.data.hasValue())
        this.data.value.update(({ notes }) => ({ notes: notes.filter((n) => n.id !== note.id) }));
    });
    this.focus(`#event-note-delete-${note.id}`);
  }

  /** the button just pressed is gone or disabled: the keyboard goes on here, not from the top of the page */
  private focus(selector: string): void {
    if (this.destroyed) return;
    focusWhenLost(this.environment, () => [selector, '#event-notes-title'].map((s) => this.host.querySelector<HTMLElement>(s)));
  }

  /** straight from the click – the clipboard needs its user activation */
  protected copy(note: EventNote): void {
    void copyText(note.text).then((ok) => {
      if (!ok) return;
      this.copied.set(note.id);
      clearTimeout(this.copiedTimer);
      this.copiedTimer = setTimeout(() => this.copied.set(null), 2500);
    });
  }

  private async save(write: () => Promise<void>): Promise<void> {
    this.saving.set(true);
    this.failed.set(false);
    try {
      await write();
      if (!this.destroyed) this.data.reload();
    } catch {
      this.failed.set(true);
    } finally {
      this.saving.set(false);
      if (this.destroyed) this.keep();
    }
  }
}
