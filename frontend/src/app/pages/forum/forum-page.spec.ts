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

async function setup(url: string) {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: Scroll, useValue: { scrolled: signal(false), reducedMotion: true, onFrame: () => () => {} } },
      { provide: Auth, useValue: { ready: signal(true), user: signal(null) } },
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

  it('a message someone wrote just before mine shows above it, not only after opening the thread again', async () => {
    const { fixture, http, el } = await setup('/?vlakno=3');
    const get = () => http.expectOne((r) => r.method === 'GET' && r.url === '/api/forum/3/');
    get().flush({ thread: thread(1, at(1)), posts: [post(1)], now: at(1), wait: 0 });
    await tick(fixture);
    fill(el.querySelector<HTMLTextAreaElement>('#forum-message')!, 'moja');
    await tick(fixture);
    submit(el.querySelector<HTMLFormElement>('.composer')!);
    // message 2 came meanwhile, mine is 3
    const mine = post(3, { body: 'moja', mine: true, alias: 2 });
    http.expectOne((r) => r.method === 'POST' && r.url === '/api/forum/3/').flush({ ...mine, wait: 300 });
    await tick(fixture);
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
    expect(http.match((r) => r.method === 'POST').length).toBe(1);
  });

  it('a signed message without an avatar (a visitor who is not signed in) shows the name only', async () => {
    const { fixture, http, el } = await setup('/?vlakno=3');
    http
      .expectOne((r) => r.method === 'GET' && r.url === '/api/forum/3/')
      .flush({ thread: thread(1, at(1)), posts: [post(1, { alias: 0, signed: { name: 'Nelly', avatar: '' } })], now: at(1), wait: 0 });
    await tick(fixture);
    expect(el.querySelector('.msg__who')?.textContent).toBe('Nelly');
    expect(el.querySelector('.msg__avatar')).toBeNull();
  });
});
