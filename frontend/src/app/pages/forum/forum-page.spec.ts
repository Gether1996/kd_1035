import { signal } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Auth } from '../../core/auth';
import { FORUM_SEEN_KEY } from '../../core/forum-unread';
import { Scroll } from '../../core/scroll';
import { ForumPage, ForumPost, ForumThread } from './forum-page';

const at = (minute: number) => `2026-12-22T10:0${minute}:00Z`;
const post = (id: number, extra: Partial<ForumPost> = {}): ForumPost => ({
  id,
  body: `text ${id}`,
  at: at(id % 10),
  alias: 1,
  signed: null,
  mine: false,
  edited: null,
  likes: 0,
  liked: false,
  reply: null,
  ...extra,
});
const thread = (posts: number, last: string): ForumThread => ({
  id: 3,
  title: 'KvK',
  created_at: at(0),
  last_post_at: last,
  posts,
  mine: false,
  pinned: false,
  last: '',
});

// the requests resolve in promises – let them finish, then render
const tick = async (fixture: { detectChanges(): void }) => {
  for (let round = 0; round < 2; round++) {
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
  }
};

async function setup(url: string, user: object | null = null) {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: Scroll, useValue: { scrolled: signal(false), reducedMotion: true, onFrame: () => () => {} } },
      { provide: Auth, useValue: { ready: signal(true), user: signal(user) } },
    ],
  });
  await TestBed.inject(Router).navigateByUrl(url);
  const fixture = TestBed.createComponent(ForumPage);
  fixture.detectChanges();
  return { fixture, http: TestBed.inject(HttpTestingController), el: fixture.nativeElement as HTMLElement };
}

const fill = (field: HTMLInputElement | HTMLTextAreaElement, value: string) => {
  field.value = value;
  field.dispatchEvent(new Event('input'));
};
const submit = (form: HTMLFormElement) => form.dispatchEvent(new Event('submit', { cancelable: true }));

describe('ForumPage', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: true })); // jsdom has none
    Element.prototype.scrollIntoView = vi.fn();
    localStorage.removeItem(FORUM_SEEN_KEY);
  });
  afterEach(() => vi.unstubAllGlobals());

  it('a deleted message hands the focus to the one now in its place', async () => {
    const { fixture, http, el } = await setup('/?thread=3');
    document.body.appendChild(el);
    const posts = [post(1, { mine: true }), post(2, { mine: true }), post(3, { mine: true })];
    http.expectOne((r) => r.method === 'GET' && r.url === '/api/forum/3/').flush({ thread: thread(3, at(3)), posts, now: at(3), wait: 0 });
    await tick(fixture);
    const press = async (selector: string) => {
      const button = el.querySelector<HTMLElement>(selector)!;
      button.focus();
      button.click();
      await tick(fixture);
    };
    await press('#forum-post-2 .msg__tool--bin');
    expect(document.activeElement?.closest('.confirm')).not.toBeNull();
    await press('#forum-post-2 .confirm .danger');
    http.expectOne((r) => r.method === 'DELETE').flush({ thread_deleted: false });
    await tick(fixture);
    expect(el.querySelector('#forum-post-2')).toBeNull();
    expect(document.activeElement?.closest('.msg')?.id).toBe('forum-post-3');
    el.remove();
  });

  it('from the list into a thread and back the keyboard goes on from the title and from the same row', async () => {
    const { fixture, http, el } = await setup('/');
    document.body.appendChild(el);
    const list = () => http.expectOne((r) => r.url === '/api/forum/').flush({ threads: [thread(1, at(1))], wait: 0 });
    list();
    await tick(fixture);
    expect(document.activeElement).toBe(document.body); // the page's own first load takes nothing
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/?thread=3');
    await tick(fixture);
    http.expectOne((r) => r.url === '/api/forum/3/').flush({ thread: thread(1, at(1)), posts: [post(1)], now: at(1), wait: 0 });
    await tick(fixture);
    expect(document.activeElement?.id).toBe('forum-thread-title');
    await router.navigateByUrl('/');
    await tick(fixture);
    list();
    await tick(fixture);
    expect(document.activeElement?.getAttribute('href')).toContain('thread=3');
    el.remove();
  });

  it('a message without an answer is sent again as the same one; the quote and an open edit wait for the return', async () => {
    const { fixture, http, el } = await setup('/?thread=3');
    const page = fixture.componentInstance as ForumPage;
    const open = async () => {
      http.expectOne((r) => r.method === 'GET' && r.url === '/api/forum/3/').flush({ thread: thread(2, at(2)), posts: [post(1), post(2, { mine: true })], now: at(2), wait: 0 });
      await tick(fixture);
    };
    await open();
    page['startReply'](page['posts']()[0]);
    page['setMessage']('Idem');
    page['startEdit'](page['posts']()[1]);
    page['setDraft']('nový text');
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/');
    await tick(fixture);
    http.expectOne((r) => r.url === '/api/forum/').flush({ threads: [], wait: 0 });
    await router.navigateByUrl('/?thread=3');
    await tick(fixture);
    await open();
    expect(page['replyTo']()?.id).toBe(1);
    page['startEdit'](page['posts']()[1]);
    expect(page['draft']()).toBe('nový text');
    page['cancelEdit']();
    page['startEdit'](page['posts']()[1]);
    expect(page['draft']()).toBe(page['posts']()[1].body);
    page['cancelEdit']();

    const send = async () => {
      void page['send'](new Event('submit'), { value: '' } as HTMLInputElement);
      await tick(fixture);
      return http.expectOne((r) => r.method === 'POST');
    };
    const first = await send();
    first.error(new ProgressEvent('error'));
    await tick(fixture);
    // another text is another message
    page['setMessage']('Nejdem');
    const other = await send();
    expect(other.request.body.key).not.toBe(first.request.body.key);
    other.flush({ detail: 'busy' }, { status: 429, statusText: 'Too Many Requests' });
    await tick(fixture);
    page['setMessage']('Idem');
    const lost = await send();
    lost.error(new ProgressEvent('error'));
    await tick(fixture);
    const second = await send();
    expect(second.request.body.key).toMatch(/^[0-9a-f]{32}$/);
    expect(second.request.body.key).toBe(lost.request.body.key);
    second.flush({ ...post(3, { mine: true }), wait: 300 });
    await tick(fixture);
    http.match(() => true);
    expect(page['message']()).toBe('');
    expect(page['replyTo']()).toBeNull();
    expect(el.querySelector('#forum-post-3')).not.toBeNull();
  });

  it('a failed list or thread is asked for again on its own', async () => {
    vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
    try {
      const { fixture, http, el } = await setup('/?thread=3');
      const get = () => http.expectOne((r) => r.method === 'GET' && r.url === '/api/forum/3/');
      get().flush(null, { status: 503, statusText: 'Down' });
      await tick(fixture);
      expect(el.querySelector('#forum-post-1')).toBeNull();
      vi.advanceTimersByTime(35_000); // one question at a time, however long the answer takes
      get().flush({ thread: thread(1, at(1)), posts: [post(1)], now: at(1), wait: 0 });
      await tick(fixture);
      expect(el.querySelector('#forum-post-1')).not.toBeNull();

      await TestBed.inject(Router).navigateByUrl('/');
      await tick(fixture);
      const list = () => http.expectOne((r) => r.method === 'GET' && r.url === '/api/forum/' && !r.params.has('brief'));
      list().flush(null, { status: 503, statusText: 'Down' });
      await tick(fixture);
      vi.advanceTimersByTime(95_000);
      list().flush({ threads: [thread(1, at(1))], wait: 0 });
      await tick(fixture);
      expect(el.textContent).not.toContain('nepodarilo načítať');
    } finally {
      vi.useRealTimers();
    }
  });

  it('a deleted message goes from the quote above its answer too', async () => {
    const { fixture, http, el } = await setup('/?thread=3');
    const quoted = post(1, { mine: true });
    const posts = [quoted, post(2, { reply: { id: 1, alias: 1, signed: null, mine: true, body: 'TAJNÉ' } })];
    http.expectOne((r) => r.method === 'GET' && r.url === '/api/forum/3/').flush({ thread: thread(2, at(2)), posts, now: at(2), wait: 0 });
    await tick(fixture);
    expect(el.textContent).toContain('TAJNÉ');
    const page = fixture.componentInstance as unknown as { poll(): Promise<void> };
    void page.poll();
    http
      .expectOne((r) => r.method === 'GET' && r.url === '/api/forum/3/')
      .flush({ thread: thread(1, at(2)), posts: [], edited: [], likes: { 2: 0 }, window: 0, now: at(3), wait: 0 });
    await tick(fixture);
    expect(el.querySelector('#forum-post-1')).toBeNull();
    expect(el.textContent).not.toContain('TAJNÉ');
  });

  it('a new thread typed and not sent is there again after a look at another page', async () => {
    sessionStorage.clear();
    const { fixture, http, el } = await setup('/');
    http.match((r) => r.url === '/api/forum/').forEach((r) => r.flush({ threads: [], wait: 0 }));
    await tick(fixture);
    el.querySelector<HTMLButtonElement>('.bar .pill-btn')!.click();
    await tick(fixture);
    fill(el.querySelector<HTMLInputElement>('#forum-title')!, 'Nápad');
    fill(el.querySelector<HTMLTextAreaElement>('#forum-body')!, 'Text');
    fixture.destroy();
    const again = TestBed.createComponent(ForumPage);
    again.detectChanges();
    await tick(again);
    const page = again.nativeElement as HTMLElement;
    expect(page.querySelector<HTMLInputElement>('#forum-title')!.value).toBe('Nápad');
    expect(page.querySelector<HTMLTextAreaElement>('#forum-body')!.value).toBe('Text');
    // cancelled: the text waits behind the button
    (again.componentInstance as unknown as { compose(open: boolean): void }).compose(false);
    again.destroy();
    const third = TestBed.createComponent(ForumPage);
    third.detectChanges();
    await tick(third);
    const closed = third.nativeElement as HTMLElement;
    expect(closed.querySelector('#forum-title')).toBeNull();
    closed.querySelector<HTMLButtonElement>('.bar .pill-btn')!.click();
    await tick(third);
    expect(closed.querySelector<HTMLInputElement>('#forum-title')!.value).toBe('Nápad');
    sessionStorage.clear();
  });

  it('a message someone wrote just before mine shows above it, not only after opening the thread again', async () => {
    const { fixture, http, el } = await setup('/?thread=3');
    const get = () => http.expectOne((r) => r.method === 'GET' && r.url === '/api/forum/3/');
    get().flush({ thread: thread(1, at(1)), posts: [post(1)], now: at(1), wait: 0 });
    await tick(fixture);
    fill(el.querySelector<HTMLTextAreaElement>('#forum-message')!, 'moja');
    await tick(fixture);
    submit(el.querySelector<HTMLFormElement>('.composer')!);
    await tick(fixture);
    // message 2 came meanwhile, mine is 3
    const mine = post(3, { body: 'moja', mine: true, alias: 2 });
    http.expectOne((r) => r.method === 'POST' && r.url === '/api/forum/3/').flush({ ...mine, wait: 300 });
    await tick(fixture);
    // the countdown is seen, not read out every second
    expect(el.querySelector('.status')?.textContent).toContain('5:00');
    expect(el.querySelector('.status [role="status"]')?.textContent?.trim()).toBe('');
    const newer = get();
    expect(newer.request.params.get('after')).toBe('1');
    newer.flush({
      thread: thread(3, at(3)),
      posts: [post(2), mine],
      edited: [],
      likes: { 1: 0, 2: 0, 3: 0 },
      window: 0,
      now: at(4),
      wait: 300,
    });
    await tick(fixture);
    expect(Array.from(el.querySelectorAll('.msg'), (m) => m.id)).toEqual(['forum-post-1', 'forum-post-2', 'forum-post-3']);
    expect(el.querySelector('.chat__older')).toBeNull();
    expect(JSON.parse(localStorage.getItem(FORUM_SEEN_KEY)!)['3']).toEqual({ at: at(3), n: 3 });
  });

  it('hearts and a message go one after another – each answer writes the whole cookie', async () => {
    const { fixture, http, el } = await setup('/?thread=3');
    http
      .expectOne((r) => r.method === 'GET' && r.url === '/api/forum/3/')
      .flush({ thread: thread(2, at(2)), posts: [post(1), post(2)], now: at(2), wait: 0 });
    await tick(fixture);
    const posts = () => http.match((r) => r.method === 'POST');
    const hearts = el.querySelectorAll<HTMLButtonElement>('.msg .like');
    hearts[0].click();
    hearts[0].click(); // a double tap is one heart
    hearts[1].click();
    fill(el.querySelector<HTMLTextAreaElement>('#forum-message')!, 'moja');
    submit(el.querySelector<HTMLFormElement>('.composer')!);
    const order: string[] = [];
    for (let i = 0; i < 4; i++) {
      await tick(fixture);
      const now = posts();
      expect(now.length).toBeLessThanOrEqual(1);
      for (const r of now) {
        order.push(r.request.url);
        // typed on while the message is on its way
        if (r.request.url === '/api/forum/3/') fill(el.querySelector<HTMLTextAreaElement>('#forum-message')!, 'moja a ešte');
        r.flush(r.request.url.includes('like') ? { likes: 1, liked: true } : { ...post(3, { mine: true }), wait: 300 });
      }
    }
    expect(order).toEqual(['/api/forum/posts/1/like/', '/api/forum/posts/2/like/', '/api/forum/3/']);
    await tick(fixture);
    expect(el.querySelector<HTMLTextAreaElement>('#forum-message')!.value).toBe('a ešte');
    sessionStorage.clear();
  });

  it('a double click creates one thread', async () => {
    const { fixture, http, el } = await setup('/');
    http.expectOne((r) => r.method === 'GET' && r.url === '/api/forum/').flush({ threads: [], wait: 0 });
    await tick(fixture);
    el.querySelector<HTMLButtonElement>('.bar .pill-btn')!.click();
    await tick(fixture);
    fill(el.querySelector<HTMLInputElement>('#forum-title')!, 'KvK');
    fill(el.querySelector<HTMLTextAreaElement>('#forum-body')!, 'Kedy?');
    const form = el.querySelector<HTMLFormElement>('form.new')!;
    submit(form);
    submit(form);
    await tick(fixture);
    expect(http.match((r) => r.method === 'POST').length).toBe(1);
  });

  it('a signed message without an avatar (a visitor who is not signed in) shows the name only', async () => {
    const { fixture, http, el } = await setup('/?thread=3');
    http
      .expectOne((r) => r.method === 'GET' && r.url === '/api/forum/3/')
      .flush({ thread: thread(1, at(1)), posts: [post(1, { alias: 0, signed: { name: 'Nelly', avatar: '' } })], now: at(1), wait: 0 });
    await tick(fixture);
    expect(el.querySelector('.msg__who')?.textContent).toBe('Nelly');
    expect(el.querySelector('.msg__avatar')).toBeNull();
  });

  it('the superadmin pins and deletes a thread, signs and edits a message; a failed heart goes back', async () => {
    const gether = { name: 'gether', ingame_name: 'Gether', approved: true, is_superuser: true };
    const { fixture, http, el } = await setup('/?thread=3', gether);
    http
      .expectOne((r) => r.method === 'GET' && r.url === '/api/forum/3/')
      .flush({ thread: thread(2, at(2)), posts: [post(1), post(2, { mine: true })], now: at(2), wait: 0 });
    await tick(fixture);
    const press = async (selector: string) => {
      el.querySelector<HTMLElement>(selector)!.click();
      await tick(fixture);
    };
    const pin = () => el.querySelector('.room [aria-pressed]:not(.like)')!;
    (pin() as HTMLElement).click();
    const pinned = http.expectOne((r) => r.method === 'PATCH' && r.url === '/api/forum/3/');
    expect(pinned.request.body).toEqual({ pinned: true });
    pinned.flush({ ...thread(2, at(2)), pinned: true });
    await tick(fixture);
    expect(pin().getAttribute('aria-pressed')).toBe('true');

    await press('#forum-post-1 .like');
    const heart = () => el.querySelector('#forum-post-1 .like')!;
    expect(heart().getAttribute('aria-pressed')).toBe('true');
    http.expectOne('/api/forum/posts/1/like/').flush(null, { status: 500, statusText: 'Server Error' });
    await tick(fixture);
    expect([heart().getAttribute('aria-pressed'), heart().textContent?.trim()]).toEqual(['false', '']);

    fixture.componentInstance['startEdit'](post(2, { mine: true }));
    await tick(fixture);
    fill(el.querySelector<HTMLTextAreaElement>('#forum-post-2 textarea')!, ' opravené ');
    submit(el.querySelector<HTMLFormElement>('#forum-post-2 form')!);
    const edit = http.expectOne('/api/forum/posts/2/');
    expect(edit.request.body).toEqual({ body: 'opravené' });
    // typed on while it was being saved: the editor stays with it
    fill(el.querySelector<HTMLTextAreaElement>('#forum-post-2 textarea')!, 'opravené znova');
    edit.flush(post(2, { mine: true, body: 'opravené' }));
    await tick(fixture);
    expect(el.querySelector<HTMLTextAreaElement>('#forum-post-2 textarea')!.value).toBe('opravené znova');
    submit(el.querySelector<HTMLFormElement>('#forum-post-2 form')!);
    http.expectOne('/api/forum/posts/2/').flush(post(2, { mine: true, body: 'opravené znova' }));
    await tick(fixture);
    expect(el.querySelector('#forum-post-2 textarea')).toBeNull();

    // the label says what switching on does, in both states
    expect(el.querySelector('.named__text')?.textContent?.replace(/\s+/g, ' ')).toMatch(/Podpísať ako .+ – teraz anonymne/);
    await press('.named__switch');
    expect(el.querySelector('.named__text')?.textContent).not.toContain('anonymne');
    fill(el.querySelector<HTMLTextAreaElement>('#forum-message')!, 'Ahoj');
    submit(el.querySelector<HTMLFormElement>('.composer')!);
    await tick(fixture);
    const sent = http.expectOne((r) => r.method === 'POST');
    expect(sent.request.body).toMatchObject({ body: 'Ahoj', named: true });
    sent.flush({ detail: 'cooldown', wait: 60 }, { status: 429, statusText: '' });
    await tick(fixture);

    await press('.room__delete');
    http.expectNone((r) => r.method === 'DELETE');
    await press('.room .confirm .danger');
    http.expectOne((r) => r.method === 'DELETE' && r.url === '/api/forum/3/').flush(null);
    await tick(fixture);
    expect(TestBed.inject(Router).url).toBe('/');
  });
});
