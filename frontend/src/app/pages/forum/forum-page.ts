import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  EnvironmentInjector,
  PLATFORM_ID,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { firstValueFrom, map } from 'rxjs';
import { Auth } from '../../core/auth';
import { FORUM_SEEN_KEY, ForumSeen, ForumUnreadCount, forumUnread, readForumSeen } from '../../core/forum-unread';
import { I18n } from '../../core/i18n/i18n';
import { monthStyle } from '../../core/i18n/dates';
import { KINGDOM_ZONE, isKingdomToday, otherYear, zoneName } from '../../core/kingdom-zone';
import { Seo } from '../../core/seo';
import { storageKey } from '../../core/storage';
import { Icon } from '../../shared/icon';
import { KeepFocus, focusWhenLost } from '../../shared/keep-focus';
import { PageHeader } from '../../shared/page-header';
import { plural } from '../reminders/format';

/** a thread as /api/forum/ sends it */
export interface ForumThread {
  id: number;
  title: string;
  created_at: string;
  last_post_at: string;
  posts: number;
  /** started in this browser */
  mine: boolean;
  /** the superadmin keeps it on top */
  pinned: boolean;
  /** the newest message, shortened (the list) */
  last: string;
}

type Seen = ForumSeen;

/** a message's text cut into plain text and web addresses (made links) */
interface Part {
  text: string;
  href?: string;
}

const URL_RE = /\bhttps?:\/\/[^\s<>"]+/g;

export interface ForumPost {
  id: number;
  body: string;
  at: string;
  /** "Anonym 2" – the writer's number in the thread; 0 = written under a name */
  alias: number;
  /** written under the player's name ("Pod menom", Gether 12. 11. 2026); null = anonymous, or the account is gone */
  signed: ForumSignature | null;
  mine: boolean;
  /** when its author last changed the text */
  edited: string | null;
  likes: number;
  /** this browser likes it */
  liked: boolean;
  /** the message it answers, shortened */
  reply: ForumQuote | null;
}

export interface ForumSignature {
  name: string;
  /** '' for a visitor who is not signed in */
  avatar: string;
}

interface ForumQuote {
  id: number;
  alias: number;
  signed: ForumSignature | null;
  mine: boolean;
  body: string;
}

type ErrorKey = 'empty' | 'invalid' | 'cooldown' | 'links' | 'busy' | 'limit' | 'named' | 'failed';

const API = '/api/forum/';
/** the keys of the new thread's draft */
type NewDraft = 'new-title' | 'new-body' | 'new-closed' | `reply-${number}` | `edit-${number | 'title'}-${number}`;
/** the open room asks for new messages this often (only while the tab is visible) */
const POLL_MS = 10_000;
/** what is typed in a thread and not sent yet – kept while the tab lives (the 5-minute pause, a look elsewhere) */
const DRAFT_KEY = storageKey('forum.draft.');
/** the list asks again this often while it is open and the tab visible */
const LIST_POLL_MS = 30_000;
/** the message box counts the characters from here on */
const COUNT_FROM = 800;
/** the text without the part just sent (typed on while the message was on its way) */
const rest = (text: string, sent: string) => (text.startsWith(sent) ? text.slice(sent.length).trimStart() : text);

/**
 * /forum – the kingdom's anonymous room (Gether 25. 10. 2026: "spoločná inkognito roomka … ako na WhatsAppe alebo
 * Discorde, nič komplikované"): the threads, and a thread (?thread=<id>) as a chat. In the account menu of signed-in
 * players; the address works for everyone. Nobody sees who wrote what (backend accounts/forum_views.py); one message
 * per 5 minutes per browser. Not indexed, API in the browser only.
 */
@Component({
  selector: 'app-forum-page',
  imports: [KeepFocus, PageHeader, RouterLink, Icon],
  templateUrl: './forum-page.html',
  styleUrl: './forum-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ForumPage {
  private readonly injector = inject(EnvironmentInjector);
  protected readonly i18n = inject(I18n);
  protected readonly auth = inject(Auth);
  protected readonly t = this.i18n.t;
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly unread = inject(ForumUnreadCount);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  /** the open thread from ?thread= */
  protected readonly threadId = toSignal(
    inject(ActivatedRoute).queryParamMap.pipe(map((q) => Number(q.get('thread')) || null)),
    { initialValue: null },
  );

  // the list
  protected readonly threads = signal<ForumThread[] | null>(null);
  protected readonly listFailed = signal(false);
  protected readonly composing = signal(false);
  protected readonly newTitle = signal('');
  protected readonly newBody = signal('');

  // the open thread
  protected readonly thread = signal<ForumThread | null>(null);
  protected readonly posts = signal<ForumPost[]>([]);
  protected readonly threadState = signal<'loading' | 'ready' | 'gone' | 'failed'>('loading');
  protected readonly message = signal('');
  protected readonly confirm = signal<number | 'thread' | null>(null);
  /** the author's edit open: a message (its id) or the thread's title */
  protected readonly editing = signal<number | 'title' | null>(null);
  protected readonly draft = signal('');
  /** the server's time of the last question – edits made from then on come with the next one */
  private since = '';
  /** the message the next one answers */
  protected readonly replyTo = signal<ForumPost | null>(null);
  /** the answered message lights up for a moment after a click on its quote */
  protected readonly flash = signal<number | null>(null);
  private readonly composer = viewChild<ElementRef<HTMLElement>>('composer');
  private readonly box = viewChild<ElementRef<HTMLTextAreaElement>>('box');

  // writing
  protected readonly sending = signal(false);
  protected readonly error = signal<ErrorKey | null>(null);
  /** when this browser may write again (ms since epoch) – the server's 5-minute pause */
  private readonly until = signal(0);
  private readonly now = signal(Date.now());
  protected readonly wait = computed(() => Math.max(0, Math.ceil((this.until() - this.now()) / 1000)));
  private opened = Date.now();
  private readonly seen = signal<Record<string, Seen>>({});
  /** the first message that came since this browser last read the thread – "Nové správy" above it */
  protected readonly unreadFrom = signal<number | null>(null);
  private listPolled = 0;
  protected readonly countFrom = COUNT_FROM;

  private readonly chat = viewChild<ElementRef<HTMLElement>>('chat');

  protected readonly superuser = computed(() => !!this.auth.user()?.is_superuser);
  /** an approved player signed in may write under their name – anonymous unless switched on (Gether 12. 11. 2026) */
  protected readonly canSign = computed(() => {
    const user = this.auth.user();
    return !!user && (user.approved || user.is_superuser);
  });
  protected readonly named = signal(false);
  protected readonly signName = computed(() => {
    const user = this.auth.user();
    return user?.ingame_name || user?.name || '';
  });
  /** the whole thread: its author or the superadmin; a message: its author or the superadmin */
  protected readonly canDeleteThread = computed(() => this.superuser() || !!this.thread()?.mine);
  protected readonly crumbs = computed(() => [
    { label: this.t().nav.home, link: this.i18n.path('home') },
    { label: this.t().forum.title, link: this.i18n.path('forum') },
  ]);

  constructor() {
    const seo = inject(Seo);
    effect(() => seo.set({ ...this.t().seo.forum, noindex: true }));
    const destroyRef = inject(DestroyRef);
    destroyRef.onDestroy(() => seo.set(null));

    afterNextRender(() => {
      this.seen.set(this.readSeen());
      this.newTitle.set(this.readDraft('new-title'));
      this.newBody.set(this.readDraft('new-body'));
      if ((this.newTitle() || this.newBody()) && !this.readDraft('new-closed')) this.composing.set(true);
      const tick = setInterval(() => {
        this.now.set(Date.now());
        if (document.visibilityState !== 'visible') return;
        if (this.threadId() && Date.now() - this.polled >= POLL_MS) void this.poll();
        if (!this.threadId() && (this.threads() || this.listFailed()) && !this.listAsking && Date.now() - this.listPolled >= LIST_POLL_MS) {
          this.listAsking = true;
          void this.loadList(true).finally(() => (this.listAsking = false));
        }
      }, 1000);
      destroyRef.onDestroy(() => clearInterval(tick));
    });

    // the list, or the thread – loaded again whenever the address changes
    let left: number | null | undefined;
    effect(() => {
      const id = this.threadId();
      if (!this.isBrowser) return;
      const before = left;
      left = id;
      untracked(() => {
        this.error.set(null);
        this.confirm.set(null);
        this.editing.set(null);
        this.replyTo.set(null);
        this.opened = Date.now();
        const loaded = id ? this.loadThread(id) : this.loadList();
        // not on the page's own first load: the link pressed is gone, the keyboard goes on from what came instead –
        // the thread's title, or in the list the thread just left
        if (before === undefined) return;
        void loaded.then(() => {
          if (this.threadId() !== id) return;
          focusWhenLost(
            this.injector,
            () => [
              id ? document.getElementById('forum-thread-title') : document.querySelector<HTMLElement>(`.thread[href$="thread=${before}"]`),
              document.querySelector<HTMLElement>(id ? '.back' : '.bar .pill-btn'),
            ],
            // a thread opens at its new messages (loadThread); the row left is scrolled to when it is off the screen
            { preventScroll: !!id },
          );
        });
      });
    });
  }

  // ---------------------------------------------------------------- list

  /** the quiet question is on its way – it can wait for a deploy to end (core/api-retry.ts) */
  private listAsking = false;

  /** the threads; `quiet` = the list asking again on its own – a failure keeps what is shown */
  private async loadList(quiet = false): Promise<void> {
    this.listPolled = Date.now();
    if (!quiet) this.listFailed.set(false);
    try {
      const res = await firstValueFrom(this.http.get<{ threads: ForumThread[]; wait: number }>(API));
      this.threads.set(res.threads);
      this.listFailed.set(false);
      this.seen.set(this.readSeen());
      this.setWait(res.wait);
    } catch {
      if (!quiet) this.listFailed.set(true);
    }
  }

  /** the new thread typed and not sent yet – kept like the message in a thread */
  protected setNew(title: string, body: string): void {
    this.newTitle.set(title);
    this.newBody.set(body);
    this.keepDraft('new-title', title);
    this.keepDraft('new-body', body);
  }

  protected compose(open: boolean): void {
    this.composing.set(open);
    // cancelled: the text waits behind the button, the form does not open on its own next time
    this.keepDraft('new-closed', open ? '' : '1');
    this.error.set(null);
    if (open) this.opened = Date.now();
  }

  protected async create(event: Event, trap: HTMLInputElement): Promise<void> {
    event.preventDefault();
    // a double click would make two threads – and the cookie of the second answer forgets the first one is mine
    if (this.sending() || this.wait()) return;
    const title = this.newTitle().trim();
    const body = this.newBody().trim();
    if (!title || !body) {
      this.error.set('empty');
      return;
    }
    const created = await this.write<ForumThread>(API, { title, body, website: trap.value, named: this.signs() });
    if (!created) return;
    this.setNew('', '');
    this.composing.set(false);
    void this.router.navigate([], { queryParams: { thread: created.id } });
  }

  /** messages since this browser last read the thread – also in my own thread when someone answered */
  protected isNew(thread: ForumThread): boolean {
    return forumUnread(thread, this.seen());
  }

  /** "3 nové" when the count is known, else just "nové" */
  protected newLabel(thread: ForumThread): string {
    const seen = this.seen()[thread.id];
    const fresh = seen && seen.n >= 0 ? thread.posts - seen.n : 0;
    return fresh > 0 ? plural(fresh, this.t().forum.freshCount) : this.t().forum.fresh;
  }

  protected count(thread: ForumThread): string {
    return plural(thread.posts, this.t().forum.posts);
  }

  // ---------------------------------------------------------------- thread

  private polled = 0;

  /** the whole thread; `quiet` = it failed before and the room asks again on its own – the error stays until it is here */
  private async loadThread(id: number, quiet = false): Promise<void> {
    if (!quiet) this.threadState.set('loading');
    this.thread.set(null);
    this.posts.set([]);
    this.message.set(this.readDraft(id));
    this.unreadFrom.set(null);
    try {
      const res = await this.fetchThread(id);
      if (this.threadId() !== id) return;
      this.posts.set(res.posts);
      this.threadState.set('ready');
      // the text waited here, and the message it answers
      if (!this.message()) this.keepDraft(`reply-${id}`, '');
      const answered = Number(this.readDraft(`reply-${id}`));
      this.replyTo.set(res.posts.find((p) => p.id === answered) ?? null);
      // "Nové správy" above the first message from someone else since the last visit (none on the first one)
      const before = this.readSeen()[id]?.at;
      const first = before ? res.posts.find((p) => !p.mine && p.at > before) : undefined;
      this.unreadFrom.set(first?.id ?? null);
      this.markSeen(res.thread);
      // the first visit reads from the top (long posts); back in the thread: the new messages, or the newest one
      if (first) this.settle(() => this.scrollTo(first.id, false));
      else if (before) this.settle(() => this.scrollDown(true, false));
    } catch (err) {
      if (this.threadId() !== id) return;
      this.threadState.set(err instanceof HttpErrorResponse && err.status === 404 ? 'gone' : 'failed');
    }
  }

  private async fetchThread(id: number, after?: number) {
    this.polled = Date.now();
    const params: Record<string, string> = after ? { after: String(after), since: this.since } : {};
    const res = await firstValueFrom(
      this.http.get<{
        thread: ForumThread;
        posts: ForumPost[];
        edited?: ForumPost[];
        likes?: Record<string, number>;
        window?: number;
        now: string;
        wait: number;
      }>(
        `${API}${id}/`,
        { params },
      ),
    );
    // another thread may be open by now
    if (this.threadId() === id) {
      this.thread.set(res.thread);
      this.since = res.now;
    }
    this.setWait(res.wait);
    return res;
  }

  private polling: number | null = null;

  /** the newer messages of the open thread (every POLL_MS while the tab is visible) */
  private async poll(): Promise<void> {
    const id = this.threadId();
    // the last question still waits for a deploy to end (core/api-retry.ts): one at a time
    if (!id || this.polling === id) return;
    this.polling = id;
    try {
      await this.ask(id);
    } finally {
      if (this.polling === id) this.polling = null;
    }
  }

  private async ask(id: number): Promise<void> {
    if (this.threadState() === 'failed') return this.loadThread(id, true);
    if (this.threadState() !== 'ready') return;
    const last = this.posts().at(-1)?.id;
    try {
      await this.loadNewer(id, last);
    } catch (err) {
      if (err instanceof HttpErrorResponse && err.status === 404) this.threadState.set('gone');
    }
  }

  /** what changed in the open thread since the message `last`, merged into the messages shown */
  private async loadNewer(id: number, last: number | undefined): Promise<void> {
    const res = await this.fetchThread(id, last);
    if (this.threadId() !== id) return;
    // texts their authors changed meanwhile
    const edited = new Map((res.edited ?? []).map((p) => [p.id, p]));
    if (edited.size) this.posts.update((posts) => posts.map((p) => edited.get(p.id) ?? p));
    // the hearts others gave meanwhile, and the messages their authors deleted (missing from the window)
    const likes = res.likes ?? {};
    const window = res.window ?? 0;
    this.posts.update((posts) =>
      posts
        .filter((p) => p.id < window || p.id in likes || p.id > (last ?? 0))
        .map((p) => (p.id in likes && likes[p.id] !== p.likes ? { ...p, likes: likes[p.id] } : p)),
    );
    this.dropQuotes((quoted) => quoted >= window && quoted <= (last ?? 0) && !(quoted in likes));
    if (!res.posts.length) return;
    const known = new Set(this.posts().map((p) => p.id));
    const fresh = res.posts.filter((p) => !known.has(p.id));
    if (!fresh.length) return;
    // someone's message can be older than mine, sent before the room knew about it
    this.posts.update((posts) => [...posts, ...fresh].sort((a, b) => a.id - b.id));
    this.markSeen(res.thread);
    this.scrollDown(false);
  }

  /** a deleted message goes from the quotes above its answers too – someone may have deleted what gave them away */
  private dropQuotes(gone: (id: number) => boolean): void {
    if (!this.posts().some((p) => p.reply && gone(p.reply.id))) return;
    this.posts.update((posts) => posts.map((p) => (p.reply && gone(p.reply.id) ? { ...p, reply: null } : p)));
  }

  protected async send(event: Event, trap: HTMLInputElement): Promise<void> {
    event.preventDefault();
    const id = this.threadId();
    const body = this.message().trim();
    if (!id || !body || this.sending() || this.wait()) return;
    const sent = this.message();
    const reply = this.replyTo()?.id ?? null;
    const last = this.posts().at(-1)?.id;
    const post = await this.write<ForumPost>(`${API}${id}/`, {
      body,
      website: trap.value,
      reply_to: reply,
      named: this.signs(),
    });
    if (!post) return;
    if (this.threadId() !== id) {
      // back in the list meanwhile: the sent text must not wait there as a draft
      this.keepDraft(id, rest(this.readDraft(id), sent));
      this.keepDraft(`reply-${id}`, '');
      return;
    }
    // what was typed while the message was on its way stays in the box
    this.setMessage(rest(this.message(), sent));
    this.setReply(null);
    this.posts.update((posts) => [...posts.filter((p) => p.id !== post.id), post]);
    this.thread.update((t) => (t ? { ...t, posts: t.posts + 1, last_post_at: post.at } : t));
    this.scrollDown(true);
    // the next poll asks only from my message on – what others wrote just before it comes now
    try {
      await this.loadNewer(id, last);
    } catch {
      // only my message then
    }
    if (this.threadId() === id) this.markSeen(this.thread());
  }

  /** Ctrl/Cmd + Enter sends, Enter alone is a new line (phones have no Ctrl) */
  protected keydown(event: KeyboardEvent, trap: HTMLInputElement): void {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) void this.send(event, trap);
  }

  protected async deletePost(post: ForumPost): Promise<void> {
    this.confirm.set(null);
    try {
      const res = await firstValueFrom(this.http.delete<{ thread_deleted: boolean }>(`${API}posts/${post.id}/`));
      if (res.thread_deleted) {
        void this.router.navigate([], { queryParams: {} });
        return;
      }
      const index = this.posts().findIndex((p) => p.id === post.id);
      this.posts.update((posts) => posts.filter((p) => p.id !== post.id));
      this.dropQuotes((id) => id === post.id);
      // on to the message now in its place – the title is far up in a long thread
      focusWhenLost(this.injector, () => {
        const next = this.posts()[Math.min(index, this.posts().length - 1)];
        return [
          next && document.querySelector<HTMLElement>(`#forum-post-${next.id} button`),
          document.getElementById('forum-thread-title'),
        ];
      });
      this.thread.update((t) => (t ? { ...t, posts: t.posts - 1 } : t));
    } catch (err) {
      this.error.set(err instanceof HttpErrorResponse && err.status === 429 ? 'limit' : 'failed');
    }
  }

  protected async deleteThread(): Promise<void> {
    const id = this.threadId();
    this.confirm.set(null);
    if (!id) return;
    try {
      await firstValueFrom(this.http.delete(`${API}${id}/`));
      void this.router.navigate([], { queryParams: {} });
    } catch (err) {
      this.error.set(err instanceof HttpErrorResponse && err.status === 429 ? 'limit' : 'failed');
    }
  }

  /** the superadmin keeps the thread on top of the list, or lets it go */
  protected async togglePin(): Promise<void> {
    const thread = this.thread();
    if (!thread) return;
    try {
      this.thread.set(await firstValueFrom(this.http.patch<ForumThread>(`${API}${thread.id}/`, { pinned: !thread.pinned })));
    } catch {
      this.error.set('failed');
    }
  }

  protected setMessage(text: string): void {
    this.message.set(text);
    const id = this.threadId();
    if (id) this.keepDraft(id, text);
  }

  private keepDraft(id: number | NewDraft, text: string): void {
    try {
      if (text.trim()) sessionStorage.setItem(DRAFT_KEY + id, text);
      else sessionStorage.removeItem(DRAFT_KEY + id);
    } catch {
      // private mode – nothing kept
    }
  }

  private readDraft(id: number | NewDraft): string {
    try {
      return sessionStorage.getItem(DRAFT_KEY + id) ?? '';
    } catch {
      return '';
    }
  }

  /** a message's text with its web addresses as links (rel="nofollow ugc", a new tab) */
  protected parts(body: string): Part[] {
    const parts: Part[] = [];
    let from = 0;
    for (const match of body.matchAll(URL_RE)) {
      // a full stop or a bracket after an address is the sentence's, not the address's
      const href = match[0].replace(/[.,;:!?)\]]+$/, '');
      const at = match.index ?? 0;
      if (at > from) parts.push({ text: body.slice(from, at) });
      parts.push({ text: href, href });
      from = at + href.length;
    }
    if (from < body.length) parts.push({ text: body.slice(from) });
    return parts;
  }

  protected startEdit(target: ForumPost | 'title'): void {
    this.confirm.set(null);
    this.error.set(null);
    this.editing.set(target === 'title' ? 'title' : target.id);
    // an edit left before saving goes on
    this.draft.set(this.readDraft(this.editKey()) || (target === 'title' ? (this.thread()?.title ?? '') : target.body));
  }

  private editKey(target = this.editing()): NewDraft {
    return `edit-${target ?? 0}-${this.threadId() ?? 0}`;
  }

  protected setDraft(text: string): void {
    this.draft.set(text);
    this.keepDraft(this.editKey(), text);
  }

  protected cancelEdit(): void {
    this.keepDraft(this.editKey(), '');
    this.editing.set(null);
  }

  /** the author's new text or title – no pause, the server marks a message "upravené" */
  protected async saveEdit(event: Event): Promise<void> {
    event.preventDefault();
    const target = this.editing();
    const id = this.threadId();
    const text = this.draft().trim();
    const key = this.editKey(target);
    if (target === null || !id || this.sending()) return;
    if (!text) {
      this.error.set('empty');
      return;
    }
    this.sending.set(true);
    this.error.set(null);
    try {
      if (target === 'title') {
        const thread = await firstValueFrom(this.http.patch<ForumThread>(`${API}${id}/`, { title: text }));
        this.thread.set(thread);
      } else {
        const post = await firstValueFrom(this.http.patch<ForumPost>(`${API}posts/${target}/`, { body: text }));
        this.posts.update((posts) => posts.map((p) => (p.id === post.id ? post : p)));
      }
      if (this.readDraft(key).trim() === text) this.keepDraft(key, '');
      // another message opened or more typed meanwhile stays
      if (this.editing() === target && this.draft().trim() === text) this.editing.set(null);
    } catch (err) {
      const { status, error } = err instanceof HttpErrorResponse ? err : { status: 0, error: null };
      const detail = error?.detail;
      this.error.set(detail === 'links' || detail === 'named' ? detail : status === 429 ? 'limit' : 'failed');
    } finally {
      this.sending.set(false);
    }
  }

  /** the messages whose heart is on its way */
  private readonly liking = new Set<number>();
  private turn: Promise<unknown> = Promise.resolve();

  /** One write at a time: my messages, hearts and the pause live in one cookie, which every answer writes whole – two
   *  at once would forget one of them. */
  private inTurn<T>(request: () => Promise<T>): Promise<T> {
    const mine = this.turn.then(request);
    this.turn = mine.catch(() => undefined);
    return mine;
  }

  /** a heart for someone else's message, or taken back – shown at once, the server's count after */
  protected async toggleLike(post: ForumPost): Promise<void> {
    if (post.mine || this.liking.has(post.id)) return;
    this.liking.add(post.id);
    const liked = !post.liked;
    const set = (likes: number, on: boolean) =>
      this.posts.update((posts) => posts.map((p) => (p.id === post.id ? { ...p, likes, liked: on } : p)));
    set(Math.max(0, post.likes + (liked ? 1 : -1)), liked);
    try {
      const res = await this.inTurn(() =>
        firstValueFrom(this.http.post<{ likes: number; liked: boolean }>(`${API}posts/${post.id}/like/`, { liked })),
      );
      set(res.likes, res.liked);
    } catch {
      set(post.likes, post.liked);
    } finally {
      this.liking.delete(post.id);
    }
  }

  protected setReply(post: ForumPost | null): void {
    this.replyTo.set(post);
    const id = this.threadId();
    if (id) this.keepDraft(`reply-${id}`, post ? String(post.id) : '');
  }

  protected startReply(post: ForumPost): void {
    this.setReply(post);
    this.box()?.nativeElement.focus();
  }

  /** a click on a quote: the answered message in the room, lit up for a moment */
  protected jump(id: number): void {
    const target = this.chat()?.nativeElement.querySelector<HTMLElement>(`#forum-post-${id}`);
    if (!target) return;
    target.scrollIntoView({ block: 'center', behavior: this.motion() });
    this.flash.set(id);
    setTimeout(() => this.flash.set(null), 1600);
  }

  /**
   * A phone's keyboard covers the lower half of the screen (Gether 25. 10. 2026: "nevidím, čo píšem"): the message box
   * goes up above it once the keyboard is out, and again while the visible part of the page changes.
   */
  protected keepVisible(): void {
    const view = window.visualViewport;
    const lift = () => this.composer()?.nativeElement.scrollIntoView({ block: 'end', behavior: this.motion() });
    setTimeout(lift, 350);
    if (!view) return;
    const resize = () => {
      if (document.activeElement === this.box()?.nativeElement) lift();
      else view.removeEventListener('resize', resize);
    };
    view.addEventListener('resize', resize);
  }

  private motion(): ScrollBehavior {
    return matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
  }

  /** the switch is on and the player may use it */
  private signs(): boolean {
    return this.canSign() && this.named();
  }

  protected replyWho(reply: ForumQuote): string {
    return this.who(reply);
  }

  /** "Ty", the name of a signed message, "Anonym 2" – or "Bývalý hráč" for a signed one whose account is gone */
  protected who(post: Pick<ForumPost, 'mine' | 'signed' | 'alias'>): string {
    const f = this.t().forum;
    if (post.mine) return f.you;
    if (post.signed) return post.signed.name;
    return post.alias ? f.alias.replace('{n}', String(post.alias)) : f.formerPlayer;
  }

  // ---------------------------------------------------------------- shared

  /** what was sent without an answer: the very same tried again within the pause is that message, not a second one;
   *  anything changed in it makes another message */
  private unanswered: { sent: string; key: string; until: number } | null = null;

  private keyOf(sent: string): string {
    if (this.unanswered?.sent === sent && Date.now() < this.unanswered.until) return this.unanswered.key;
    // crypto.randomUUID needs https
    return Array.from(crypto.getRandomValues(new Uint8Array(16)), (byte) => byte.toString(16).padStart(2, '0')).join('');
  }

  /** POST with the bot guard: the hidden field and how long the form was open */
  private async write<T>(url: string, body: Record<string, unknown>): Promise<T | null> {
    this.sending.set(true);
    this.error.set(null);
    const sent = JSON.stringify([url, body]);
    const key = this.keyOf(sent);
    try {
      const res = await this.inTurn(() =>
        firstValueFrom(this.http.post<T & { wait: number }>(url, { ...body, key, elapsed: Date.now() - this.opened })),
      );
      this.unanswered = null;
      this.setWait(res.wait);
      this.opened = Date.now();
      return res;
    } catch (err) {
      if (err instanceof HttpErrorResponse && (err.status === 0 || err.status >= 500)) {
        this.unanswered = { sent, key, until: this.unanswered?.key === key ? this.unanswered.until : Date.now() + 5 * 60_000 };
      } else if (err instanceof HttpErrorResponse && err.status === 400 && this.unanswered?.key === key) {
        this.unanswered = null; // the key is no good any more; a limit or an old token refuses before it is looked at
      }
      const detail = err instanceof HttpErrorResponse ? err.error?.detail : undefined;
      if (err instanceof HttpErrorResponse && typeof err.error?.wait === 'number') this.setWait(err.error.wait);
      const known: ErrorKey[] = ['invalid', 'cooldown', 'links', 'busy', 'named'];
      this.error.set(
        known.includes(detail) ? detail : err instanceof HttpErrorResponse && err.status === 400 ? 'empty' : 'failed',
      );
      return null;
    } finally {
      this.sending.set(false);
    }
  }

  private setWait(seconds: number | undefined): void {
    // one moment for both: a millisecond between them rounds 5:00 up to 5:01
    const now = Date.now();
    this.now.set(now);
    this.until.set(seconds ? now + seconds * 1000 : 0);
    if (!seconds && this.error() === 'cooldown') this.error.set(null);
  }

  protected waitText(): string {
    const s = this.wait();
    const time = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    return this.t().forum.wait.replace('{time}', time);
  }

  protected when(iso: string): string {
    const date = new Date(iso);
    return new Intl.DateTimeFormat(this.i18n.locale(), {
      ...(isKingdomToday(date) ? {} : { day: 'numeric', month: monthStyle(this.i18n.locale()), ...otherYear(date) }),
      hour: 'numeric',
      minute: '2-digit',
      timeZone: KINGDOM_ZONE,
      ...zoneName(this.i18n.locale()),
    }).format(date);
  }

  /** the page scrolled so that this message (the first unread one) is just under the header */
  private scrollTo(id: number, later = true): void {
    const go = () => this.chat()?.nativeElement.querySelector(`#forum-post-${id}`)?.scrollIntoView({ block: 'start' });
    if (later) setTimeout(go);
    else go();
  }

  /** the newest message above the message box – always, or when the reader is already near the end */
  private scrollDown(always: boolean, later = true): void {
    const go = () => {
      const box = this.chat()?.nativeElement;
      const last = box?.lastElementChild;
      if (!box || !last) return;
      const near = box.getBoundingClientRect().bottom - innerHeight < 320;
      if (always || near) last.scrollIntoView({ block: 'end', behavior: always ? 'auto' : this.motion() });
    };
    if (later) setTimeout(go);
    else go();
  }

  /**
   * A scroll on opening a thread: once the messages are on the page, and once more a moment later – the app puts a new
   * page at the top when its navigation ends, which can come after the messages. Not once the reader scrolled.
   */
  private settle(scroll: () => void): void {
    let moved = false;
    const stop = () => (moved = true);
    const events = ['wheel', 'touchstart', 'keydown', 'mousedown'] as const;
    events.forEach((e) => addEventListener(e, stop, { once: true, passive: true }));
    setTimeout(scroll);
    setTimeout(() => {
      if (!moved) scroll();
      events.forEach((e) => removeEventListener(e, stop));
    }, 450);
  }

  private readSeen(): Record<string, Seen> {
    return readForumSeen();
  }

  private markSeen(thread: ForumThread | null): void {
    if (!thread || !this.isBrowser) return;
    const seen: Record<string, Seen> = { ...this.readSeen(), [thread.id]: { at: thread.last_post_at, n: thread.posts } };
    // the newest 200 threads are enough
    const kept: Record<string, Seen> = Object.fromEntries(Object.entries(seen).slice(-200));
    this.seen.set(kept);
    try {
      localStorage.setItem(FORUM_SEEN_KEY, JSON.stringify(kept));
    } catch {
      // private mode – the badge just shows again
    }
    this.unread.recount();
  }
}
