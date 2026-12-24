import { PLATFORM_ID, Type, signal } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, describe, expect, it } from 'vitest';
import { Auth } from '../../core/auth';
import { HallAdmin } from './hall-admin';
import { HallArchive, HallEntry } from './hall-data';
import { HallPage } from './hall-page';

// the requests resolve in promises – let them finish, then render
const tick = async (fixture: { detectChanges(): void }) => {
  await new Promise((resolve) => setTimeout(resolve));
  fixture.detectChanges();
};

const PLACES = { forts: 3, kp: 5, rally: 1, garrison: 1, helper: 1, diplomat: 1, equipment: 3, mascot: 2, zero: 3 };
const entry = (category: HallEntry['category'], place: number, name: string, count = ''): HallEntry => ({
  id: place * 10 + category.length,
  category,
  place,
  name,
  avatar_url: '',
  photo: '',
  note: { sk: '', cs: '' },
  count,
});
const KVK3: HallArchive = {
  id: 7,
  label: 'KvK 3',
  created_at: '2026-11-03T18:00:00Z',
  entries: [
    { category: 'kp', place: 2, name: 'Fox', count: '842998273', note: { sk: '', cs: '' } },
    { category: 'kp', place: 1, name: 'Nelly', count: '2273581583', note: { sk: '', cs: '' } },
    { category: 'forts', place: 1, name: 'Bobo', count: '48', note: { sk: 'Najviac', cs: 'Nejvíc' } },
    { category: 'equipment', place: 2, name: 'Maroš', count: '', note: { sk: 'jazda', cs: 'jízda' } },
  ],
};

function setup(component: Type<unknown>) {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: PLATFORM_ID, useValue: 'browser' },
      {
        provide: Auth,
        useValue: { ready: signal(true), failed: () => false, user: signal({ name: 'Nelly', approved: true, is_superuser: false }) },
      },
    ],
  });
  const fixture = TestBed.createComponent(component);
  fixture.detectChanges();
  return { fixture, http: TestBed.inject(HttpTestingController), el: fixture.nativeElement as HTMLElement };
}

describe('Sieň legiend', () => {
  afterEach(() => {
    const http = TestBed.inject(HttpTestingController);
    // what the page's services load besides the hall (links, alliances…) is not this spec's
    http.match((request) => !request.url.startsWith('/api/hall/'));
    http.verify();
  });

  it('is collapsed under the hall, the names in place order with their numbers', async () => {
    const { fixture, http, el } = setup(HallPage);
    http.expectOne('/api/hall/').flush({ entries: [entry('rally', 1, 'Nelly')], archive: [KVK3] });
    await tick(fixture);
    const details = el.querySelector<HTMLDetailsElement>('details.legends')!;
    expect(details.open).toBe(false);
    expect(details.querySelector('summary')?.textContent).toContain('Sieň legiend');
    expect(el.querySelector('.board__title')?.textContent).toBe('KvK 3');
    const cats = Array.from(el.querySelectorAll('.board__cat')).map((cat) =>
      Array.from(cat.querySelectorAll('li')).map((li) =>
        Array.from(li.querySelectorAll('span'))
          .map((span) => span.textContent?.trim())
          .join(' '),
      ),
    );
    // the order of the hall; the KP short like the banners, the equipment's troop type instead of a number
    // no reasons any more (Gether 7. 11. 2026)
    expect(cats).toEqual([['1. Bobo 48'], ['1. Nelly 2.3B', '2. Fox 843M'], ['Maroš jazda']]);
  });

  it('the days alone title a week of the forts; a KvK given its days keeps the name above them', async () => {
    const { fixture, http, el } = setup(HallPage);
    const days = { week_from: '2026-10-26', week_to: '2026-11-01' };
    const week = { ...KVK3, ...days, id: 8, label: 'Ničiteľ pevností', entries: [{ ...KVK3.entries[0], category: 'forts' }] };
    http.expectOne('/api/hall/').flush({ entries: [entry('rally', 1, 'Nelly')], archive: [{ ...KVK3, ...days }, week] });
    await tick(fixture);
    const boards = Array.from(el.querySelectorAll('.board')).map((b) =>
      ['.board__title', '.board__date'].map((s) => b.querySelector(s)?.textContent?.trim() ?? ''),
    );
    expect(boards).toEqual([['KvK 3', '26. 10. – 1. 11. 2026'], ['26. 10. – 1. 11. 2026', '']]);
  });

  it("the mascots' corner shows only with a mascot, next to the zeros or alone", async () => {
    let page = setup(HallPage);
    page.http.expectOne('/api/hall/').flush({ entries: [entry('zero', 1, 'Nelly')], archive: [] });
    await tick(page.fixture);
    expect(page.el.querySelector('.zero')).not.toBeNull();
    expect(page.el.querySelector('.mascots')).toBeNull();
    TestBed.resetTestingModule();
    page = setup(HallPage);
    page.http.expectOne('/api/hall/').flush({ entries: [entry('mascot', 1, 'Bobo')], archive: [] });
    await tick(page.fixture);
    expect(page.el.querySelector('.zero')).toBeNull();
    expect(page.el.querySelector('.mascots .plate__name')?.textContent).toBe('Bobo');
  });

  it('has no block without an archive', async () => {
    const { fixture, http, el } = setup(HallPage);
    http.expectOne('/api/hall/').flush({ entries: [entry('rally', 1, 'Nelly')], archive: [] });
    await tick(fixture);
    expect(el.querySelector('details.legends')).toBeNull();
  });

  it('the editor archives every filled category but the mascots by default', async () => {
    const { fixture, http, el } = setup(HallAdmin);
    http.expectOne('/api/hall/').flush({
      entries: [entry('kp', 1, 'Nelly', '1.37B'), entry('mascot', 1, 'Bobo'), entry('zero', 1, 'Fox')],
      archive: [],
      places: PLACES,
    });
    http.expectOne('/api/kvk/reviewers/').flush({ players: [] });
    await tick(fixture);
    const chips = Array.from(el.querySelectorAll<HTMLInputElement>('.archive .chip input'));
    expect(chips.map((c) => [c.parentElement?.textContent?.trim(), c.checked])).toEqual([
      ['Top KP', true],
      ['Zero', true],
      ['Maskoti KD', false],
    ]);
    const label = el.querySelector<HTMLInputElement>('#hall-archive-label')!;
    label.value = ' KvK 3 ';
    label.dispatchEvent(new Event('input'));
    el.querySelector<HTMLFormElement>('.archive form')!.dispatchEvent(new Event('submit'));
    const post = http.expectOne('/api/hall/archive/');
    expect(post.request.body).toEqual({ label: 'KvK 3', categories: ['kp', 'zero'] });
    post.flush({ archive: [KVK3] });
    await tick(fixture);
    expect(el.querySelector('.archive__label')?.textContent).toBe('KvK 3');
    expect(el.textContent).toContain('Uložené do archívu.');
  });

  it('the editor sets the name and the days of a saved archive by hand (Gether 16. 11. 2026)', async () => {
    const { fixture, http, el } = setup(HallAdmin);
    const forts: HallArchive = { ...KVK3, label: 'Pevnosti', week_from: '2026-10-01', week_to: '2026-10-31' };
    http.expectOne('/api/hall/').flush({ entries: [], archive: [forts], places: PLACES });
    http.expectOne('/api/kvk/reviewers/').flush({ players: [] });
    await tick(fixture);
    expect(el.querySelector('.archive__meta')?.textContent).toContain('1. 10. – 31. 10. 2026');
    el.querySelector<HTMLButtonElement>('.archive__change')!.click();
    await tick(fixture);
    const field = (id: string, value: string) => {
      const input = el.querySelector<HTMLInputElement>(`#archive-7-${id}`)!;
      input.value = value;
    };
    const submit = () => el.querySelector<HTMLFormElement>('.archive__edit')!.dispatchEvent(new Event('submit'));
    // one day only, or the last before the first: not sent
    field('to', '');
    submit();
    await tick(fixture);
    expect(el.querySelector('.archive__edit-state')?.textContent).toContain('oba dátumy alebo žiadny');
    field('from', '2026-10-26');
    field('to', '2026-11-01');
    submit();
    const patch = http.expectOne('/api/hall/archive/7/');
    expect([patch.request.method, patch.request.body]).toEqual([
      'PATCH',
      { label: 'Pevnosti', week_from: '2026-10-26', week_to: '2026-11-01' },
    ]);
    patch.flush({ archive: [{ ...forts, week_from: '2026-10-26', week_to: '2026-11-01' }] });
    await tick(fixture);
    expect(el.querySelector('.archive__edit')).toBeNull();
    expect(el.querySelector('.archive__meta')?.textContent).toContain('26. 10. – 1. 11. 2026');
  });

  it('an unticked category stays out of the archive; an archive is deleted after asking', async () => {
    const { fixture, http, el } = setup(HallAdmin);
    http.expectOne('/api/hall/').flush({ entries: [entry('kp', 1, 'Nelly'), entry('zero', 1, 'Fox')], archive: [KVK3], places: PLACES });
    http.expectOne('/api/kvk/reviewers/').flush({ players: [] });
    await tick(fixture);
    el.querySelectorAll<HTMLInputElement>('.archive .chip input')[1].click();
    const label = el.querySelector<HTMLInputElement>('#hall-archive-label')!;
    label.value = 'KvK 4';
    label.dispatchEvent(new Event('input'));
    el.querySelector<HTMLFormElement>('.archive form')!.dispatchEvent(new Event('submit'));
    const post = http.expectOne('/api/hall/archive/');
    expect(post.request.body).toEqual({ label: 'KvK 4', categories: ['kp'] });
    post.flush({ archive: [KVK3] });
    await tick(fixture);
    el.querySelector<HTMLButtonElement>('.archive__delete')!.click();
    fixture.detectChanges();
    http.expectNone((r) => r.method === 'DELETE');
    el.querySelector<HTMLButtonElement>('.archive__row .danger')!.click();
    http.expectOne((r) => r.method === 'DELETE' && r.url === '/api/hall/archive/7/').flush(null);
    await tick(fixture);
    expect(el.querySelector('.archive__row')).toBeNull();
  });
});
