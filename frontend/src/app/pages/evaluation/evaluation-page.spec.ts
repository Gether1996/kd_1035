import { ViewportScroller } from '@angular/common';
import { PLATFORM_ID, signal } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, Navigation, Router, RouterStateSnapshot, provideRouter } from '@angular/router';
import { ARMORY } from '../../core/armory-testing';
import { Auth } from '../../core/auth';
import { By } from '@angular/platform-browser';
import { Scroll } from '../../core/scroll';
import { agreedToLeave } from '../../core/unsaved';
import { EvaluationPage } from './evaluation-page';
import { leaveEvaluation } from './leave-guard';
import { EvalSettingsTab } from './settings-tab';
import { EvalResultsTab } from './results-tab';
import { afterEach, describe, expect, it, vi } from 'vitest';

const SUPERUSER = { name: 'Gether', approved: true, is_superuser: true };

// Seo and the page header keep tasks pending – render by hand instead of whenStable()
const tick = async (fixture: { detectChanges(): void }) => {
  await new Promise((resolve) => setTimeout(resolve));
  fixture.detectChanges();
};

function setup(user: object, platform = 'browser') {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: PLATFORM_ID, useValue: platform },
      { provide: Scroll, useValue: { scrolled: signal(false), reducedMotion: true, onFrame: () => () => {} } },
      {
        provide: Auth,
        useValue: {
          ready: signal(true),
          failed: signal(false),
          enabled: signal(true),
          user: signal(user),
          accountLink: () => ({ path: '/account', query: { next: '/evaluation' } }),
          loginUrl: () => '/api/auth/discord/login/',
          reload: () => {},
        },
      },
    ],
  });
  return TestBed.inject(HttpTestingController);
}

/** the page with its data loaded – a saved benchmark that is not the default, so "Predvolené" makes it dirty */
async function open(user: object, tab?: string, players: object[] = [], data: object = {}): Promise<ComponentFixture<EvaluationPage>> {
  const http = setup(user);
  const fixture = TestBed.createComponent(EvaluationPage);
  if (tab) fixture.componentRef.setInput('tab', tab);
  fixture.detectChanges();
  http.expectOne('/api/evaluation/').flush({
    settings: { acclaim: { benchmark: 1_000_000 } },
    updated_at: null,
    pairs: [],
    pairs_version: '1',
    formations: {},
    formations_version: '1',
    players,
    overview: { published_at: null, rows: [] },
    ...data,
  });
  http.match('/api/commanders/marches/').forEach((r) => r.flush([]));
  http.match('/api/armory/').forEach((r) => r.flush(ARMORY));
  await tick(fixture);
  await tick(fixture);
  return fixture;
}

const shown = (fixture: ComponentFixture<EvaluationPage>) => {
  const el = fixture.nativeElement as HTMLElement;
  if (el.querySelector('app-eval-overview')) return 'overview';
  return el.querySelector('app-eval-settings') ? 'settings' : el.querySelector('app-eval-results') ? 'results' : null;
};

const button = (fixture: ComponentFixture<EvaluationPage>, text: string) =>
  Array.from((fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('button')).find(
    (b) => b.textContent?.trim() === text,
  )!;

const guard = (page: EvaluationPage | null) =>
  TestBed.runInInjectionContext(() =>
    leaveEvaluation(page as EvaluationPage, {} as ActivatedRouteSnapshot, {} as RouterStateSnapshot, {} as RouterStateSnapshot),
  );

const unload = () => {
  const event = new Event('beforeunload', { cancelable: true });
  dispatchEvent(event);
  return event.defaultPrevented;
};

describe('EvaluationPage', () => {
  afterEach(() => vi.restoreAllMocks());

  it('opens the tab named in the address and keeps the picked one there', async () => {
    const fixture = await open(SUPERUSER);
    expect(shown(fixture)).toBe('results');

    const router = TestBed.inject(Router);
    button(fixture, 'Premenné').click();
    await tick(fixture);
    expect(router.url).toBe('/?tab=settings');
    button(fixture, 'Odhad acclaimu').click();
    await tick(fixture);
    expect(router.url).toBe('/');

    fixture.componentRef.setInput('tab', 'settings');
    await tick(fixture);
    expect(shown(fixture)).toBe('settings');
    // an unknown value shows the table
    fixture.componentRef.setInput('tab', 'xyz');
    await tick(fixture);
    expect(shown(fixture)).toBe('results');

    // the published overview, as the players see it (Gether 14. 10. 2026)
    button(fixture, 'Požadovaný acclaim').click();
    await tick(fixture);
    expect(router.url).toBe('/?tab=overview');
    fixture.componentRef.setInput('tab', 'overview');
    await tick(fixture);
    TestBed.inject(HttpTestingController).expectOne('/api/evaluation/overview/').flush({ published_at: null, rows: [] });
    await tick(fixture);
    expect(shown(fixture)).toBe('overview');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('Požadovaný acclaim zatiaľ nie je zverejnený.');
  });

  it('says why a player approved after the last publishing is not in the overview', async () => {
    const http = setup({ name: 'Slim', approved: true, evaluation_overview: true });
    const fixture = TestBed.createComponent(EvaluationPage);
    fixture.detectChanges();
    const row = { avatar_url: '', missing: 0, you: false, power: null, recommended: null, marches: 3 };
    http.expectOne('/api/evaluation/overview/').flush({
      published_at: '2026-10-14T16:30:00Z',
      rows: [{ ...row, id: 1, name: 'Gether', required: 4_000_000, acclaim: null }],
    });
    await tick(fixture);
    await tick(fixture);
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.ov-mine')).toBeNull();
    expect(el.textContent).toContain('Ešte tu nie si');
  });

  it('shows every player the acclaim reached, the % in colour and a thumbs-down for 0 (Slim 30. 11. 2026)', async () => {
    const http = setup({ name: 'Slim', approved: true, evaluation_overview: true });
    const fixture = TestBed.createComponent(EvaluationPage);
    fixture.detectChanges();
    const row = { avatar_url: '', missing: 0, you: false, power: null, recommended: null, marches: 3 };
    http.expectOne('/api/evaluation/overview/').flush({
      published_at: '2026-10-14T16:30:00Z',
      rows: [
        { ...row, id: 1, name: 'Gether', required: 4_000_000, acclaim: 6_000_000 },
        { ...row, id: 2, name: 'Slim', required: 2_000_000, acclaim: 1_000_000, you: true },
        { ...row, id: 3, name: 'Enko', required: 1_000_000, acclaim: 0 },
        { ...row, id: 4, name: 'Nikto', required: 500_000, acclaim: null },
      ],
    });
    await tick(fixture);
    await tick(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const cells = (name: string) => {
      const tr = Array.from(el.querySelectorAll('tbody tr')).find((r) => r.querySelector('.ov-name')?.textContent?.trim() === name)!;
      const tds = Array.from(tr.querySelectorAll('td'));
      return tds.slice(-2);
    };
    const text = (e: Element) => e.textContent?.replace(/\s+/g, ' ').trim();
    expect(text(cells('Gether')[0])).toBe('6 000 000');
    expect(text(cells('Gether')[1].querySelector('.ov-done')!)).toBe('150 %');
    // a phone shows the reached acclaim under the %
    expect(text(cells('Gether')[1].querySelector('.ov-done__sub')!)).toBe('6 000 000');
    expect(cells('Gether')[1].querySelector<HTMLElement>('.ov-done')!.style.background).toContain('green-500');
    expect(text(cells('Slim')[1].querySelector('.ov-done')!)).toBe('50 %');
    expect(cells('Slim')[1].querySelector<HTMLElement>('.ov-done')!.style.background).toContain('red-500');
    // an explicit 0: a thumbs-down instead of the number, still 0 %
    expect(cells('Enko')[0].querySelector('svg')).not.toBeNull();
    expect(text(cells('Enko')[0])).toBe('Nula – zatiaľ nič');
    expect(text(cells('Enko')[1].querySelector('.ov-done')!)).toBe('0 %');
    // not written down: dashes
    expect(text(cells('Nikto')[0])).toBe('–');
    expect(text(cells('Nikto')[1])).toBe('–');
    // the reader's own on top with it
    expect(text(el.querySelector('.ov-mine__done')!)).toBe('Dosiahnutý: 1 000 000 50 %');
  });

  it('shows a player with the overview switch only the published required acclaim', async () => {
    const http = setup({ name: 'Slim', approved: true, evaluation_overview: true });
    const fixture = TestBed.createComponent(EvaluationPage);
    fixture.componentRef.setInput('tab', 'settings');
    fixture.detectChanges();
    // nothing of the evaluation itself is asked for
    http.expectNone('/api/evaluation/');
    const row = { avatar_url: '', missing: 0, you: false, power: null, recommended: null };
    http.expectOne('/api/evaluation/overview/').flush({
      published_at: '2026-10-14T16:30:00Z',
      rows: [
        { ...row, id: 1, name: 'Gether', marches: 5, required: 3_000_000, power: 95, recommended: 101.5 },
        { ...row, id: 2, name: 'Slim', marches: 3, missing: 2, required: 5_600_000, you: true, power: 104.2, recommended: 80 },
        { ...row, id: 3, name: 'Enko', marches: 1, required: 200_000 },
      ],
    });
    await tick(fixture);
    await tick(fixture);
    const el = fixture.nativeElement as HTMLElement;
    expect(shown(fixture)).toBe('overview');
    expect(button(fixture, 'Premenné')).toBeUndefined();
    expect(el.querySelector('input:not([type=search]), select, textarea')).toBeNull();
    // the highest first, the reader's own on top too
    const names = () => Array.from(el.querySelectorAll('.ov-name')).map((n) => n.textContent?.trim());
    expect(names()).toEqual(['Slim', 'Gether', 'Enko']);
    expect(el.querySelector('.ov-mine__value')?.textContent?.replace(/\s/g, '')).toBe('5600000');
    expect(el.querySelector('tr.is-you .ov-you')?.textContent?.trim()).toBe('ty');
    // the power with the recommended power under it, red when the marches carry less (Gether 14. 10. 2026)
    const power = el.querySelector('tr.is-you .ov-power')!;
    expect(power.querySelector('.is-over')?.textContent?.trim()).toBe('104,2');
    expect(power.querySelector('.ov-power__rec')?.textContent?.trim()).toBe('odp. 80');
    expect(el.querySelector('tr:not(.is-you) .ov-power .is-over')).toBeNull();

    // a click on a header sorts by it, again the other way; no power is always last; the rank stays
    const header = (text: string) =>
      Array.from(el.querySelectorAll<HTMLButtonElement>('.ov-sort')).find((b) => b.textContent?.trim().startsWith(text))!;
    header('Power (M)').click();
    await tick(fixture);
    expect(names()).toEqual(['Slim', 'Gether', 'Enko']);
    expect(header('Power (M)').closest('th')?.getAttribute('aria-sort')).toBe('descending');
    header('Power (M)').click();
    await tick(fixture);
    expect(names()).toEqual(['Gether', 'Slim', 'Enko']);
    header('Hráč').click();
    await tick(fixture);
    expect(names()).toEqual(['Enko', 'Gether', 'Slim']);
    expect(Array.from(el.querySelectorAll('td.ov-rank')).map((n) => n.textContent?.trim())).toEqual(['3', '2', '1']);
  });

  it('publishes what the table counts – not while the variables are unsaved', async () => {
    const player = { id: 7, name: 'nelly', ingame_name: 'Nelly', avatar_url: '', approved: true, marches: [], power: 100, t4: false };
    const waiting = { ...player, id: 8, approved: false };
    const fixture = await open(SUPERUSER, undefined, [player, waiting]);
    const http = TestBed.inject(HttpTestingController);
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.ev-publish__state')?.textContent?.trim()).toBe('Požadovaný acclaim hráči zatiaľ nevidia.');

    // everyone sees it: the newest numbers first – a power written down elsewhere meanwhile is shown, not published
    const answer = (power: number) => ({
      ...{ settings: { acclaim: { benchmark: 1_000_000 } }, updated_at: null, pairs: [], pairs_version: '1', formations: {}, formations_version: '1' },
      players: [{ ...player, power }, waiting],
      overview: { published_at: null, rows: [] },
    });
    button(fixture, 'Zverejniť').click();
    http.expectOne('/api/evaluation/').flush(answer(80));
    await tick(fixture);
    http.expectNone('/api/evaluation/overview/');
    expect(el.querySelector('.ev-publish__state')?.textContent).toContain('nič sa nezverejnilo');

    button(fixture, 'Zverejniť').click();
    http.expectOne('/api/evaluation/').flush(answer(80));
    await tick(fixture);
    const put = http.expectOne('/api/evaluation/overview/');
    expect(put.request.method).toBe('PUT');
    expect(put.request.body.rows[0].power).toBe(80);
    // the approved player only; no marches, but the power asks for five
    const rows = put.request.body.rows;
    expect(rows.map((r: { id: number; marches: number; missing: number }) => [r.id, r.marches, r.missing])).toEqual([[7, 0, 3]]);
    put.flush({ published_at: '2026-10-14T16:30:00Z', rows });
    await tick(fixture);
    expect(el.querySelector('.ev-publish__state')?.textContent).toContain('Hráči vidia to isté ako táto tabuľka.');

    // the variables changed and not saved: the button waits
    fixture.componentRef.setInput('tab', 'settings');
    await tick(fixture);
    button(fixture, 'Predvolené').click();
    fixture.componentRef.setInput('tab', undefined);
    await tick(fixture);
    await tick(fixture);
    expect(button(fixture, 'Zverejniť').disabled).toBe(true);
    expect(el.querySelector('.ev-publish__state')?.textContent?.trim()).toBe('Pred zverejnením ulož premenné.');
  });

  it('the CSV: a name that starts like a formula is a text for Excel', async () => {
    const player = { id: 7, name: '@nelly', ingame_name: '=HYPERLINK("http://x")', avatar_url: '', approved: true, marches: [], power: 100, t4: false };
    const fixture = await open(SUPERUSER, undefined, [player]);
    let csv = Promise.resolve('');
    const url = vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => ((csv = (blob as Blob).text()), 'blob:x'));
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    const results = fixture.debugElement.query((d) => d.name === 'app-eval-results').componentInstance;
    results['show'].set('all');
    await tick(fixture);
    results['download']();
    const line = (await csv).split('\r\n')[1];
    // the acclaim is the whole number there, the power in millions
    const head = (await csv).split('\r\n')[0];
    expect(head).toContain(';Aktuálny acclaim;');
    expect(head).toMatch(/;Power \(M\);.*;Ručná úprava acclaimu$/);
    expect(line.startsWith(`"'=HYPERLINK(""http://x"")";"'@nelly";`)).toBe(true);
    url.mockRestore();
    click.mockRestore();
  });

  it('asks for the newest numbers on coming back, never over what is being changed', async () => {
    const player = { id: 7, name: 'nelly', ingame_name: 'Nelly', avatar_url: '', approved: true, marches: [], power: 100, t4: false };
    const fixture = await open(SUPERUSER, undefined, [player]);
    const http = TestBed.inject(HttpTestingController);
    const page = fixture.componentInstance;
    const now = vi.spyOn(Date, 'now');
    let minutes = 1;
    const back = () => {
      now.mockReturnValue(new Date().getTime() + minutes++ * 60_000);
      document.dispatchEvent(new Event('visibilitychange'));
    };
    const data = {
      ...{ settings: { acclaim: { benchmark: 1_000_000 } }, updated_at: null, pairs: [], pairs_version: '1', formations: {}, formations_version: '1' },
      overview: { published_at: null, rows: [] },
    };
    back();
    http.expectOne('/api/evaluation/').flush({ ...data, players: [{ ...player, power: 80 }] });
    await tick(fixture);
    expect(page['players']()[0].power).toBe(80);
    // no signal: the table stays
    back();
    http.expectOne('/api/evaluation/').flush('down', { status: 502, statusText: 'Bad Gateway' });
    await tick(fixture);
    expect(page['players']()[0].power).toBe(80);
    // a power saved after the question: the older answer does not undo it
    back();
    const slow = http.expectOne('/api/evaluation/');
    void page['saveRecord'](7, { power: 90 });
    http.expectOne('/api/evaluation/players/7/').flush({ id: 7, power: 90 });
    await tick(fixture);
    slow.flush({ ...data, players: [{ ...player, power: 80 }] });
    await tick(fixture);
    expect(page['players']()[0].power).toBe(90);
    // unsaved variables: not even asked
    page['defaults']();
    back();
    http.expectNone('/api/evaluation/');
  });

  it('the published numbers are asked for again on coming back; no signal keeps them, a failed first load gets over it', async () => {
    const http = setup({ name: 'Slim', approved: true, evaluation_overview: true });
    const fixture = TestBed.createComponent(EvaluationPage);
    fixture.componentRef.setInput('tab', 'overview');
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const now = vi.spyOn(Date, 'now');
    let minutes = 1;
    const answer = async (required: number | null) => {
      const req = http.expectOne('/api/evaluation/overview/');
      const row = { id: 2, name: 'Slim', avatar_url: '', marches: 3, missing: 0, you: true, power: null, recommended: null, required };
      if (required) req.flush({ published_at: '2026-10-14T16:30:00Z', rows: [row] });
      else req.flush('down', { status: 502, statusText: 'Bad Gateway' });
      await tick(fixture);
      await tick(fixture);
    };
    const back = async (required: number | null) => {
      now.mockReturnValue(new Date().getTime() + minutes++ * 60_000);
      document.dispatchEvent(new Event('visibilitychange'));
      await tick(fixture);
      await answer(required);
    };
    const mine = () => el.querySelector('.ov-mine__value')?.textContent?.replace(/\s/g, '');
    await answer(null);
    expect(el.querySelector('.state')).not.toBeNull();
    await back(5_600_000);
    expect(mine()).toBe('5600000');
    await back(4_000_000);
    expect(mine()).toBe('4000000');
    await back(null);
    expect(mine()).toBe('4000000');
    now.mockRestore();
  });

  it('the power cell takes the power as the profile does', async () => {
    const player = { id: 7, name: 'nelly', ingame_name: 'Nelly', avatar_url: '', approved: true, marches: [], power: 100, t4: false };
    const fixture = await open(SUPERUSER, undefined, [player]);
    const http = TestBed.inject(HttpTestingController);
    // everyone approved, not only the players with a march
    fixture.debugElement.query(By.directive(EvalResultsTab)).componentInstance.show.set('approved');
    await tick(fixture);
    const type = (value: string) => {
      const box = fixture.nativeElement.querySelector('.ev-input--power[aria-label^="Power"]') as HTMLInputElement;
      box.value = value;
      box.dispatchEvent(new Event('change'));
      return box;
    };
    type('101,5 M');
    const first = http.expectOne('/api/evaluation/players/7/');
    expect(first.request.body).toMatchObject({ power: 101.5 });
    first.flush({ id: 7, power: 101.5 });
    await tick(fixture);
    type('99 500 000');
    const second = http.expectOne('/api/evaluation/players/7/');
    expect(second.request.body).toMatchObject({ power: 99.5 });
    second.flush({ id: 7, power: 99.5 });
    await tick(fixture);
    expect(type('veľa').value).toBe('99,5');
    http.expectNone('/api/evaluation/players/7/');
  });

  it('a new website: says that nobody has a march yet, offers all approved players and does not publish nothing', async () => {
    const player = { id: 7, name: 'nelly', ingame_name: 'Nelly', avatar_url: '', approved: true, marches: [], power: null, t4: false };
    const fixture = await open(SUPERUSER, undefined, [player]);
    const el = fixture.nativeElement as HTMLElement;
    expect(button(fixture, 'Zverejniť').disabled).toBe(true);
    expect(el.textContent).toContain('Zatiaľ žiadny schválený hráč nemá march');
    expect(el.textContent).not.toContain('Power zatiaľ nikto nemá zapísanú');
    button(fixture, 'Ukázať všetkých schválených').click();
    await tick(fixture);
    expect(el.querySelector('.ev-results')?.textContent).toContain('Nelly');
  });

  it('a visitor gets a link to sign in and back, a player waiting for the approval is told so', async () => {
    setup(null as unknown as object);
    const visitor = TestBed.createComponent(EvaluationPage);
    visitor.detectChanges();
    const link = (visitor.nativeElement as HTMLElement).querySelector<HTMLAnchorElement>('.state a');
    expect(link?.getAttribute('href')).toBe('/account?next=%2Fevaluation');
    TestBed.resetTestingModule();
    setup({ name: 'Nova', approved: false });
    const waiting = TestBed.createComponent(EvaluationPage);
    waiting.detectChanges();
    expect((waiting.nativeElement as HTMLElement).querySelector('app-pending-approval')).not.toBeNull();
  });

  it('waits with publishing for the equipment catalog – without it every march counts as without equipment', async () => {
    const http = setup(SUPERUSER);
    const fixture = TestBed.createComponent(EvaluationPage);
    fixture.detectChanges();
    http.expectOne('/api/evaluation/').flush({
      ...{ settings: null, settings_version: 'v1', updated_at: null, pairs: [], pairs_version: '1', formations: {}, formations_version: '1' },
      players: [],
      overview: { published_at: '2026-11-04T12:00:00Z', rows: [] },
    });
    await tick(fixture);
    await tick(fixture);
    expect(button(fixture, 'Zverejniť').disabled).toBe(true);
    http.expectOne('/api/armory/').flush(ARMORY);
    await tick(fixture);
    await tick(fixture);
    expect(button(fixture, 'Zverejniť').disabled).toBe(false);
  });

  it('a pair with one commander is marked and nothing is sent until it is complete or removed', async () => {
    const fixture = await open(SUPERUSER, 'settings', [], {});
    const el = fixture.nativeElement as HTMLElement;
    const http = TestBed.inject(HttpTestingController);
    const page = fixture.componentInstance;
    const rows = (first: [string, string, number][]) =>
      page['draft'].update((d) => ({ ...d, pairs: { ...d.pairs, rows: [...first, ...d.pairs.rows] } }));
    const save = () => http.match('/api/evaluation/settings/');
    for (const half of [['Attila', '', 90], ['', 'Attila', 90], ['Attila', 'attila', 90]] as [string, string, number][]) {
      rows([half]);
      await tick(fixture);
      button(fixture, 'Uložiť').click();
      await tick(fixture);
      expect(save().length, String(half)).toBe(0);
      expect(el.querySelector('.ev-actions .is-error')?.textContent).toContain('bez jedného commandera');
      expect(el.querySelectorAll('.ev-table--pairs tbody tr:first-child [aria-invalid]').length, String(half)).toBeGreaterThan(0);
      button(fixture, 'Zahodiť zmeny').click();
      await tick(fixture);
    }
    // an empty row added and not filled in is only left out
    rows([['', '', 0]]);
    await tick(fixture);
    button(fixture, 'Uložiť').click();
    expect(save().length).toBe(1);
  });

  it('saves the variables over the version it loaded, says when someone was faster and keeps what is changed meanwhile', async () => {
    const fixture = await open(SUPERUSER, 'settings', [], { settings_version: 'v1' });
    const http = TestBed.inject(HttpTestingController);
    const page = fixture.componentInstance;
    const answer = (benchmark: number, version: string) => ({
      ...{ settings: { acclaim: { benchmark } }, settings_version: version, updated_at: '2026-12-22T10:00:00Z' },
      ...{ pairs: [], pairs_version: '1', formations: {}, formations_version: '1' },
    });
    const benchmark = (value: number) =>
      page['draft'].update((d) => ({ ...d, acclaim: { ...d.acclaim, benchmark: value } }));

    benchmark(2_000_000);
    await tick(fixture);
    button(fixture, 'Uložiť').click();
    let req = http.expectOne('/api/evaluation/settings/');
    expect(req.request.body.settings_version).toBe('v1');
    req.flush({ settings: 'stale' }, { status: 409, statusText: 'Conflict' });
    await tick(fixture);
    await tick(fixture);
    expect((fixture.nativeElement as HTMLElement).querySelector('.ev-actions .is-error')?.textContent).toContain('medzitým zmenil niekto iný');
    // "Zahodiť zmeny" goes on from the newer ones, over the old version every next save would be refused
    button(fixture, 'Zahodiť zmeny').click();
    http.expectOne('/api/evaluation/').flush({ ...page['loaded'](), settings_version: 'v1b' });
    await tick(fixture);
    await tick(fixture);
    benchmark(2_000_000);
    await tick(fixture);

    // typed on while the save runs: it stays, unsaved
    button(fixture, 'Uložiť').click();
    req = http.expectOne('/api/evaluation/settings/');
    benchmark(3_000_000);
    req.flush(answer(2_000_000, 'v2'));
    await tick(fixture);
    await tick(fixture);
    expect([page['draft']().acclaim.benchmark, page['dirty']()]).toEqual([3_000_000, true]);
    button(fixture, 'Uložiť').click();
    req = http.expectOne('/api/evaluation/settings/');
    expect(req.request.body.settings_version).toBe('v2');
    req.flush(answer(3_000_000, 'v3'));
    await tick(fixture);
    expect(page['dirty']()).toBe(false);
  });

  it('sends a changed pair table and formation over their own versions and names the commanders nobody has', async () => {
    const pairs = [
      ['Attila', 'Takeda Shingen', 100],
      ['Nevsky', 'Joan of Arc', 90],
    ];
    const fixture = await open(SUPERUSER, 'settings', [], { settings_version: 'v1', pairs, pairs_version: 'p7', formations_version: 'f9' });
    const http = TestBed.inject(HttpTestingController);
    const el = fixture.nativeElement as HTMLElement;
    const change = async (field: HTMLInputElement | HTMLSelectElement, value: string) => {
      field.value = value;
      field.dispatchEvent(new Event('change'));
      await tick(fixture);
    };
    await change(el.querySelector<HTMLInputElement>('.ev-table--pairs .ev-input--points')!, '75');
    el.querySelectorAll<HTMLButtonElement>('.ev-table--pairs .ev-icon-btn')[1].click();
    await tick(fixture);
    await change(el.querySelector<HTMLSelectElement>('.ev-input--formation')!, 'delta');
    button(fixture, 'Uložiť').click();
    const put = http.expectOne('/api/evaluation/settings/');
    expect(put.request.body).toMatchObject({
      ...{ settings_version: 'v1', pairs: [['Attila', 'Takeda Shingen', 75]], pairs_version: 'p7' },
      ...{ formations: { Attila: ['delta'] }, formations_version: 'f9' },
    });
    put.flush({ names: ['Atila'] }, { status: 400, statusText: 'Bad Request' });
    await tick(fixture);
    await tick(fixture);
    expect(el.querySelector('.ev-actions .is-error')?.textContent).toContain('neznámi commanderi: Atila');
  });

  it('the power saved and T4 ticked right after it do not undo each other', async () => {
    const player = { id: 7, name: 'nelly', ingame_name: 'Nelly', avatar_url: '', approved: true, marches: [], power: 90, t4: false };
    const fixture = await open(SUPERUSER, undefined, [player]);
    const http = TestBed.inject(HttpTestingController);
    const page = fixture.componentInstance;
    const now = () => [page['players']()[0].power, page['players']()[0].t4];
    void page['saveRecord'](7, { power: 100 });
    void page['saveRecord'](7, { t4: true });
    const [power, t4] = http.match('/api/evaluation/players/7/');
    // the answer to the power was written before T4
    power.flush({ id: 7, power: 100, t4: false, power_bonus: 0, acclaim_bonus: 0, missed_last: false });
    await tick(fixture);
    expect(now()).toEqual([100, true]);
    t4.flush('x', { status: 500, statusText: 'Server Error' });
    await tick(fixture);
    expect(now()).toEqual([100, false]);
  });

  it('fewer counted marches and back again: the power table is the same', async () => {
    const fixture = await open(SUPERUSER, 'settings');
    const tab = fixture.debugElement.query(By.directive(EvalSettingsTab)).componentInstance as EvalSettingsTab;
    const max = async (value: number) => {
      tab['setMax']({ target: Object.assign(document.createElement('input'), { value: String(value) }) } as unknown as Event);
      await tick(fixture);
      return tab['settings']().power.table;
    };
    const before = tab['settings']().power.table;
    expect(await max(3)).toEqual(before.slice(0, 3));
    expect(await max(5)).toEqual(before);
    expect((await max(6)).slice(0, 5)).toEqual(before);
  });

  it('asks before leaving unsaved variables, and the browser asks when the tab closes', async () => {
    const fixture = await open(SUPERUSER, 'settings');
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    expect(guard(fixture.componentInstance)).toBe(true);
    expect(unload()).toBe(false);
    expect(confirm).not.toHaveBeenCalled();

    button(fixture, 'Predvolené').click();
    await tick(fixture);
    await tick(fixture);
    // Cancel keeps the page and the draft
    expect(guard(fixture.componentInstance)).toBe(false);
    expect(confirm).toHaveBeenCalledWith('Premenné majú neuložené zmeny. Odísť bez uloženia?');
    expect(button(fixture, 'Zahodiť zmeny').disabled).toBe(false);
    // closing, reloading – and the full page load of a newer build (SiteUpdate.go) – get the browser's own question
    expect(unload()).toBe(true);
    confirm.mockReturnValue(true);
    expect(guard(fixture.componentInstance)).toBe(true);

    button(fixture, 'Zahodiť zmeny').click();
    await tick(fixture);
    await tick(fixture);
    confirm.mockClear();
    expect(guard(fixture.componentInstance)).toBe(true);
    expect(confirm).not.toHaveBeenCalled();
    expect(unload()).toBe(false);
    // the yes above counts for the full load right after it only
    agreedToLeave(0);

    // the listener goes with the page
    button(fixture, 'Predvolené').click();
    await tick(fixture);
    await tick(fixture);
    expect(unload()).toBe(true);
    fixture.destroy();
    expect(unload()).toBe(false);
  });

  it('narrows the table by a quick filter kept in ?f=, with counts that follow the search and Hráči', async () => {
    const march = { id: 1, position: 1, kind: 'archer', primary: 'Qin Shi Huang', secondary: 'Yi Seong-Gye' };
    const solo = { ...march, id: 2, position: 2, secondary: '' };
    const p = { ingame_name: '', avatar_url: '', approved: true, t4: false };
    const players = [
      // more power than one march carries
      { ...p, id: 1, name: 'Anna', marches: [march], power: 100 },
      // a solo march, no power
      { ...p, id: 2, name: 'Boris', marches: [march, solo], power: null },
      // no marches – not among "S marchmi"
      { ...p, id: 3, name: 'Cyril', marches: [], power: null },
      { ...p, id: 4, name: 'Dana', marches: [march], power: 50 },
    ];
    const fixture = await open(SUPERUSER, undefined, players, { pairs: [['Qin Shi Huang', 'Yi Seong-Gye', 117]] });
    const el = fixture.nativeElement as HTMLElement;
    const router = TestBed.inject(Router);
    const quick = () => Array.from(el.querySelectorAll<HTMLButtonElement>('.ev-quick button'));
    const labels = () => quick().map((b) => b.textContent?.trim());
    const pressed = () => quick().find((b) => b.getAttribute('aria-pressed') === 'true')?.textContent?.trim();
    const names = () => Array.from(el.querySelectorAll('.ev-player__name')).map((n) => n.textContent?.trim());
    const change = async (id: string, value: string) => {
      const box = el.querySelector<HTMLInputElement | HTMLSelectElement>(id)!;
      box.value = value;
      box.dispatchEvent(new Event(id === '#ev-search' ? 'input' : 'change'));
      await tick(fixture);
    };

    expect(el.querySelector('.ev-quick')?.getAttribute('aria-label')).toBe('Rýchly filter');
    expect(labels()).toEqual(['Všetci · 3', 'Na opravu · 1', 'Bez power · 1', 'Nad odp. power · 1', 'Nesplnil minulé KvK · 0']);
    // the counts follow the search and "Hráči"
    await change('#ev-search', 'da');
    expect(labels()).toEqual(['Všetci · 1', 'Na opravu · 0', 'Bez power · 0', 'Nad odp. power · 0', 'Nesplnil minulé KvK · 0']);
    await change('#ev-search', '');
    await change('#ev-show', 'approved');
    expect(labels()).toEqual(['Všetci · 4', 'Na opravu · 1', 'Bez power · 2', 'Nad odp. power · 1', 'Nesplnil minulé KvK · 0']);

    // by power: the most first, without power last
    await change('#ev-sort', 'power');
    expect(names()).toEqual(['Anna', 'Dana', 'Boris', 'Cyril']);

    quick()[2].click();
    await tick(fixture);
    expect(names()).toEqual(['Boris', 'Cyril']);
    expect(router.url).toBe('/?f=nopower');
    // the tabs keep ?f=
    button(fixture, 'Premenné').click();
    await tick(fixture);
    expect(router.url).toBe('/?f=nopower&tab=settings');
    button(fixture, 'Odhad acclaimu').click();
    await tick(fixture);
    expect(router.url).toBe('/?f=nopower');
    quick()[0].click();
    await tick(fixture);
    expect(router.url).toBe('/');

    // a link with ?f=fix opens the same view
    fixture.componentRef.setInput('f', 'fix');
    await tick(fixture);
    expect(pressed()).toBe('Na opravu · 1');
    expect(names()).toEqual(['Boris']);

    // "Rátať s power" off: no power filters, an active one back to all and out of the address
    await router.navigateByUrl('/?f=over');
    fixture.componentRef.setInput('f', 'over');
    await tick(fixture);
    expect(pressed()).toBe('Nad odp. power · 1');
    expect(names()).toEqual(['Anna']);
    el.querySelector<HTMLInputElement>('.ev-switch input')!.click();
    await tick(fixture);
    await tick(fixture);
    expect(labels()).toEqual(['Všetci · 4', 'Na opravu · 1', 'Nesplnil minulé KvK · 0']);
    expect(pressed()).toBe('Všetci · 4');
    expect(router.url).toBe('/');
    // and a link with a power filter is not taken while it is off
    fixture.componentRef.setInput('f', undefined);
    await router.navigateByUrl('/?f=nopower');
    fixture.componentRef.setInput('f', 'nopower');
    await tick(fixture);
    await tick(fixture);
    expect(pressed()).toBe('Všetci · 4');
    expect(router.url).toBe('/');
  });

  it('shows the manual correction of the acclaim next to the required acclaim in the row', async () => {
    const march = { id: 1, position: 1, kind: 'archer', primary: 'Qin Shi Huang', secondary: 'Yi Seong-Gye' };
    const p = { ingame_name: '', avatar_url: '', approved: true, t4: false, marches: [march], power: 60 };
    const players = [
      { ...p, id: 1, name: 'Anna', acclaim_bonus: 2_000_000 },
      { ...p, id: 2, name: 'Boris', acclaim_bonus: -1_500_000 },
      { ...p, id: 3, name: 'Cyril', acclaim_bonus: 0 },
    ];
    const fixture = await open(SUPERUSER, undefined, players, { pairs: [['Qin Shi Huang', 'Yi Seong-Gye', 117]] });
    const el = fixture.nativeElement as HTMLElement;
    const cell = (name: string) =>
      Array.from(el.querySelectorAll('.ev-row'))
        .find((row) => row.querySelector('.ev-player__name')?.textContent?.trim() === name)!
        .querySelector('.ev-required')!;
    const bonus = (name: string) => cell(name).querySelector('.ev-bonus');
    const said = (node: Element | null) => node?.textContent?.replace(/\s+/g, ' ').trim();

    expect(said(bonus('Anna'))).toBe('ručná úprava +2 M');
    expect(bonus('Anna')!.querySelector('.sr-only')?.textContent?.trim()).toBe('ručná úprava');
    expect(bonus('Anna')!.getAttribute('title')?.replace(/\s/g, ' ')).toBe('ručná úprava: +2 000 000');
    expect(said(bonus('Boris'))).toBe('ručná úprava −1,5 M');
    expect(bonus('Cyril')).toBeNull();
    // one value under the card's label on a phone: the number and the correction together
    expect(cell('Anna').children.length).toBe(2);
  });

  it('ticks "Minulé KvK nesplnil" in the row, saves it and filters by it (Gether 4. 11. 2026)', async () => {
    const march = { id: 1, position: 1, kind: 'archer', primary: 'Qin Shi Huang', secondary: 'Yi Seong-Gye' };
    const p = { ingame_name: '', avatar_url: '', approved: true, t4: false, marches: [march], power: 60 };
    const players = [
      { ...p, id: 1, name: 'Anna', missed_last: false },
      { ...p, id: 2, name: 'Boris', missed_last: true },
    ];
    const fixture = await open(SUPERUSER, undefined, players, { pairs: [['Qin Shi Huang', 'Yi Seong-Gye', 117]] });
    const http = TestBed.inject(HttpTestingController);
    const el = fixture.nativeElement as HTMLElement;
    const box = (name: string) => el.querySelector<HTMLInputElement>(`input[aria-label="Minulé KvK nesplnil: ${name}"]`);
    const quick = () => Array.from(el.querySelectorAll<HTMLButtonElement>('.ev-quick button'));
    const names = () => Array.from(el.querySelectorAll('.ev-player__name')).map((n) => n.textContent?.trim());

    expect(el.querySelector('thead abbr[title="Minulé KvK nesplnil"]')?.textContent?.trim()).toBe('Nesplnil');
    expect([box('Anna')!.checked, box('Boris')!.checked]).toEqual([false, true]);
    expect(quick().at(-1)?.textContent?.trim()).toBe('Nesplnil minulé KvK · 1');

    box('Anna')!.click();
    const req = http.expectOne('/api/evaluation/players/1/');
    expect([req.request.method, req.request.body]).toEqual(['PATCH', { missed_last: true }]);
    req.flush({ id: 1, power: 60, t4: false, power_bonus: 0, acclaim_bonus: 0, missed_last: true });
    await tick(fixture);
    await tick(fixture);
    expect(quick().at(-1)?.textContent?.trim()).toBe('Nesplnil minulé KvK · 2');

    quick().at(-1)!.click();
    await tick(fixture);
    expect(names()).toEqual(expect.arrayContaining(['Anna', 'Boris']));
    expect(TestBed.inject(Router).url).toBe('/?f=missed');
    expect(http.match('/api/evaluation/players/1/')).toEqual([]);
  });

  it('writes down the current acclaim and shows how much of the required one, red to green (Gether 30. 11. 2026)', async () => {
    const march = { id: 1, position: 1, kind: 'archer', primary: 'Qin Shi Huang', secondary: 'Yi Seong-Gye' };
    const p = { ingame_name: '', avatar_url: '', approved: true, t4: false, marches: [march], power: 60 };
    const players = [
      { ...p, id: 1, name: 'Anna', current_acclaim: null },
      { ...p, id: 2, name: 'Boris', current_acclaim: 100_000_000 },
    ];
    const fixture = await open(SUPERUSER, undefined, players, { pairs: [['Qin Shi Huang', 'Yi Seong-Gye', 117]] });
    const http = TestBed.inject(HttpTestingController);
    const el = fixture.nativeElement as HTMLElement;
    const field = (name: string) => el.querySelector<HTMLInputElement>(`input[aria-label="Aktuálny acclaim (M): ${name}"]`)!;
    const done = (name: string) => field(name).closest('tr')!.querySelector('.ev-done')!;

    expect(field('Anna').value).toBe('');
    expect(done('Anna').textContent?.replace(/\s+/g, ' ').trim()).toBe('Splnené –');
    expect(field('Boris').value).toBe('100');
    // far above the required one: dark green
    const boris = done('Boris').querySelector<HTMLElement>('.ev-done__value')!;
    expect(boris.textContent).toMatch(/\d+ %/);
    expect(boris.style.background).toContain('green-500');

    // a whole number from the game (millions with a comma work too: "0,5")
    field('Anna').value = '1000';
    field('Anna').dispatchEvent(new Event('change'));
    const req = http.expectOne('/api/evaluation/players/1/');
    expect([req.request.method, req.request.body]).toEqual(['PATCH', { current_acclaim: 1000 }]);
    req.flush({ id: 1, power: 60, t4: false, power_bonus: 0, acclaim_bonus: 0, missed_last: false, current_acclaim: 1000 });
    await tick(fixture);
    await tick(fixture);
    const anna = done('Anna').querySelector<HTMLElement>('.ev-done__value')!;
    expect(anna.style.background).toContain('red-500');
    // not a number: nothing is sent, the field shows what is saved
    field('Anna').value = 'veľa';
    field('Anna').dispatchEvent(new Event('change'));
    expect(http.match('/api/evaluation/players/1/')).toEqual([]);
    expect(field('Anna').value).toBe('0,001');
    // an explicit 0 is 0 %, not a dash
    field('Anna').value = '0';
    field('Anna').dispatchEvent(new Event('change'));
    await tick(fixture);
    expect(done('Anna').querySelector('.ev-done__value')?.textContent?.trim()).toBe('0 %');
    // refused by the server: the number and its % go back, and the same number can be sent again
    http.expectOne('/api/evaluation/players/1/').flush({}, { status: 400, statusText: 'Bad Request' });
    await tick(fixture);
    await tick(fixture);
    expect(field('Anna').value).toBe('0,001');
    expect(el.querySelector('.list-error')?.textContent?.trim()).toContain('Zmenu sa nepodarilo uložiť. Skús to znova.');
    field('Anna').value = '0';
    field('Anna').dispatchEvent(new Event('change'));
    expect(http.expectOne('/api/evaluation/players/1/').request.body).toEqual({ current_acclaim: 0 });
  });

  it('reports the pasted power only once it is saved, a refused list stays in the box', async () => {
    const p = { ingame_name: '', avatar_url: '', approved: true, t4: false, marches: [], power: null };
    const fixture = await open(SUPERUSER, undefined, [{ ...p, id: 1, name: 'Anna' }]);
    const http = TestBed.inject(HttpTestingController);
    const el = fixture.nativeElement as HTMLElement;
    button(fixture, 'Vyplniť všetkým').click();
    await tick(fixture);
    const box = el.querySelector<HTMLTextAreaElement>('#ev-bulk-text')!;
    const result = () => el.querySelector('.ev-bulk [role=status]')?.textContent?.trim();
    const list = 'Anna 60\nNikto 50';
    box.value = list;
    box.dispatchEvent(new Event('input'));

    button(fixture, 'Uložiť power').click();
    await tick(fixture);
    expect(result()).toBe('');
    http.expectOne('/api/evaluation/players/').flush({}, { status: 400, statusText: 'Bad Request' });
    await tick(fixture);
    await tick(fixture);
    expect([result(), box.value]).toEqual(['', list]);
    expect(el.querySelector('.list-error')?.textContent?.trim()).toBe('Vyplniť všetkým: Zmenu sa nepodarilo uložiť. Skús to znova.');

    button(fixture, 'Uložiť power').click();
    const req = http.expectOne('/api/evaluation/players/');
    expect(req.request.body).toEqual({ players: [{ id: 1, power: 60 }] });
    req.flush({ players: [{ id: 1, power: 60, t4: false, acclaim_bonus: 0, missed_last: false }] });
    await tick(fixture);
    await tick(fixture);
    expect(result()).toMatch(/^Uložené: 1\. Nerozpoznané riadky: /);
    expect(box.value).toBe('Nikto 50');
    expect(el.querySelector('.list-error')?.textContent?.trim()).toBe('');
  });

  it('the acclaim of everyone pasted at once: only it is sent, shown at once and nothing else of the players changes', async () => {
    const p = { ingame_name: '', avatar_url: '', approved: true, t4: false, marches: [], power: null, current_acclaim: null };
    const fixture = await open(SUPERUSER, undefined, [
      { ...p, id: 1, name: 'Anna' },
      { ...p, id: 2, name: 'Bob' },
    ]);
    const http = TestBed.inject(HttpTestingController);
    const el = fixture.nativeElement as HTMLElement;
    button(fixture, 'Vyplniť všetkým').click();
    await tick(fixture);
    const box = el.querySelector<HTMLTextAreaElement>('#ev-bulk-text')!;
    box.value = 'Anna 5,6\nNikto 3';
    box.dispatchEvent(new Event('input'));
    const kind = (name: string) =>
      [...el.querySelectorAll<HTMLButtonElement>('.ev-bulk .segmented button')].find((b) => b.textContent?.trim() === name)!;
    kind('Aktuálny acclaim').click();
    await tick(fixture);
    expect(box.value).toBe('Anna 5,6\nNikto 3'); // the list stays when the kind changes
    button(fixture, 'Uložiť acclaim').click();
    await tick(fixture);
    const req = http.expectOne('/api/evaluation/players/');
    expect(req.request.body).toEqual({ players: [{ id: 1, current_acclaim: 5_600_000 }] });

    // on its way: neither the kind changes nor a second save goes out; T4 of the same player is another request
    kind('Power').click();
    button(fixture, 'Uložiť acclaim').click();
    await tick(fixture);
    expect(kind('Aktuálny acclaim').getAttribute('aria-pressed')).toBe('true');
    http.expectNone('/api/evaluation/players/');
    const page = fixture.componentInstance as unknown as { saveRecord(id: number, change: object): Promise<void>; players(): { current_acclaim: number | null; t4: boolean }[] };
    void page.saveRecord(1, { t4: true });
    http.expectOne('/api/evaluation/players/1/').flush({ id: 1, power: null, t4: true, acclaim_bonus: 0, missed_last: false });
    req.flush({ players: [{ id: 1, power: null, t4: false, acclaim_bonus: 0, missed_last: false, current_acclaim: 5_600_000 }] });
    await tick(fixture);
    await tick(fixture);
    expect(page.players().map((x) => [x.current_acclaim, x.t4])).toEqual([
      [5_600_000, true],
      [null, false],
    ]);
    expect(box.value).toBe('Nikto 3');
    kind('Power').click();
    await tick(fixture);
    expect(kind('Power').getAttribute('aria-pressed')).toBe('true');
    http.expectNone('/api/evaluation/overview/');
  });

  describe('filling the table in', () => {
    const march = { id: 1, position: 1, kind: 'archer', primary: 'Qin Shi Huang', secondary: 'Yi Seong-Gye' };
    const p = { ingame_name: '', avatar_url: '', approved: true, t4: false, marches: [march], power: null, current_acclaim: 1_000_000 };
    const data = { pairs: [['Qin Shi Huang', 'Yi Seong-Gye', 117]] };
    const players = [
      { ...p, id: 1, name: 'Anna' },
      { ...p, id: 2, name: 'Bob' },
      { ...p, id: 3, name: 'Cyril' },
    ];
    const names = (el: HTMLElement) => Array.from(el.querySelectorAll('.ev-player__name'), (n) => n.textContent!.trim());
    const cell = (el: HTMLElement, label: string) => el.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`)!;
    const write = (box: HTMLInputElement, value: string) => {
      box.value = value;
      box.dispatchEvent(new Event('change'));
    };

    it('a row stays where it is while it is being filled in, also under "Bez power"', async () => {
      const fixture = await open(SUPERUSER, undefined, players, data);
      const http = TestBed.inject(HttpTestingController);
      const el = fixture.nativeElement as HTMLElement;
      const results = fixture.debugElement.query(By.directive(EvalResultsTab)).componentInstance;
      results.setQuick('nopower');
      await tick(fixture);
      const before = names(el);
      expect(before.length).toBe(3);
      write(cell(el, 'Power (M): Cyril'), '150');
      http.expectOne('/api/evaluation/players/3/').flush({ id: 3, power: 150 });
      await tick(fixture);
      expect(names(el)).toEqual(before);
      expect(cell(el, 'Power (M): Cyril').value).toBe('150');
      // back from the game: the same loaded again
      vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 60_000);
      document.dispatchEvent(new Event('visibilitychange'));
      http.expectOne('/api/evaluation/').flush({
        ...{ settings: { acclaim: { benchmark: 1_000_000 } }, updated_at: null, pairs_version: '1', formations: {}, formations_version: '1' },
        ...{ ...data, overview: { published_at: null, rows: [] } },
        players: players.map((x) => (x.id === 3 ? { ...x, power: 150 } : x)),
      });
      await tick(fixture);
      expect(names(el)).toEqual(before);
      // another sort puts the rows in order, now without the player who has power
      results.sort.set('name');
      await tick(fixture);
      expect(names(el)).toEqual(['Anna', 'Bob']);
      results.setQuick('all');
      results.sort.set('required');
      await tick(fixture);
      expect(names(el)[0]).toBe('Cyril');
    });

    it('counts the percentage from the published acclaim, as the players see it', async () => {
      const rows = [{ id: 1, marches: 1, missing: 0, required: 2_000_000, power: null, recommended: null }];
      const fixture = await open(SUPERUSER, undefined, players, { ...data, overview: { published_at: '2026-12-01T10:00:00Z', rows } });
      const el = fixture.nativeElement as HTMLElement;
      const done = (name: string) => cell(el, `Power (M): ${name}`).closest('tr')!.querySelector('.ev-done__value')!.textContent;
      expect(done('Anna')).toBe('50 %');
      const detail = async (name: string) => {
        cell(el, `Power (M): ${name}`).closest('tr')!.querySelector<HTMLButtonElement>('button[aria-expanded]')!.click();
        await tick(fixture);
        return el.querySelector('.ev-detail')!.textContent;
      };
      expect((await detail('Anna'))!.replace(/\s/g, ' ')).toContain('Zverejnený acclaim je 2 000 000 – z neho sa ráta Splnené.');
      // not published for him: the estimate of the table
      expect(done('Bob')).not.toBe('50 %');
    });

    it('a note that was not saved is named until the same player\'s is', async () => {
      const fixture = await open(SUPERUSER, undefined, players, data);
      const http = TestBed.inject(HttpTestingController);
      const el = fixture.nativeElement as HTMLElement;
      const error = () => el.querySelector('.list-error')?.textContent?.trim();
      write(cell(el, 'Power (M): Anna'), '80');
      http.expectOne('/api/evaluation/players/1/').flush({}, { status: 429, statusText: 'Too Many Requests' });
      await tick(fixture);
      write(cell(el, 'Power (M): Bob'), '81');
      http.expectOne('/api/evaluation/players/2/').flush({ id: 2, power: 81 });
      await tick(fixture);
      expect(error()).toBe('Anna (80 M): Zmenu sa nepodarilo uložiť. Skús to znova.');
      write(cell(el, 'Power (M): Anna'), '80');
      http.expectOne('/api/evaluation/players/1/').flush({ id: 1, power: 80 });
      await tick(fixture);
      expect(error()).toBe('');
      // or a pasted list with the player in it is
      write(cell(el, 'Power (M): Anna'), '82');
      http.expectOne('/api/evaluation/players/1/').flush({}, { status: 429, statusText: 'Too Many Requests' });
      await tick(fixture);
      expect(error()).toMatch(/^Anna \(82 M\): /);
      const saved = fixture.componentInstance['saveRecords']([{ id: 1, power: 82 }], () => undefined);
      http.expectOne('/api/evaluation/players/').flush({ players: [{ id: 1, power: 82 }] });
      await saved;
      await tick(fixture);
      expect(error()).toBe('');
    });

    it('a pasted list waits while another tab is looked at', async () => {
      const fixture = await open(SUPERUSER, undefined, players, data);
      const el = fixture.nativeElement as HTMLElement;
      button(fixture, 'Vyplniť všetkým').click();
      await tick(fixture);
      const box = el.querySelector<HTMLTextAreaElement>('#ev-bulk-text')!;
      box.value = 'Nikto 5';
      box.dispatchEvent(new Event('input'));
      for (const tab of ['settings', undefined]) {
        fixture.componentRef.setInput('tab', tab);
        await tick(fixture);
      }
      expect(el.querySelector<HTMLTextAreaElement>('#ev-bulk-text')!.value).toBe('Nikto 5');
      // and leaving asks, like with unsaved variables
      const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
      expect(guard(fixture.componentInstance)).toBe(false);
      expect(confirm).toHaveBeenCalledWith('Vložený zoznam nie je uložený. Odísť bez uloženia?');
    });

    const guardAsks = (fixture: ComponentFixture<EvaluationPage>) => {
      const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
      confirm.mockClear();
      guard(fixture.componentInstance);
      return confirm.mock.calls.length > 0;
    };

    it('a player gone meanwhile does not block the pasted list for ever', async () => {
      const fixture = await open(SUPERUSER, undefined, players, data);
      const save = fixture.componentInstance['saveRecords']([{ id: 1, power: 82 }, { id: 2, power: 70 }], () => undefined);
      TestBed.inject(HttpTestingController).expectOne('/api/evaluation/players/').flush({ players: 'invalid', unknown: [2] }, { status: 400, statusText: 'Bad Request' });
      await save;
      expect(fixture.componentInstance['players']().map((p) => p.id)).not.toContain(2);
      expect(fixture.componentInstance['players']().map((p) => p.id)).toContain(1);
      // only the unrecognised lines of a saved list are left: leaving does not ask
      const bulk = fixture.componentInstance['bulk'];
      bulk.text.set('Nikto 5');
      expect(guardAsks(fixture)).toBe(true);
      bulk.rest.set('Nikto 5');
      expect(guardAsks(fixture)).toBe(false);
    });
  });

  it('never asks on the server', () => {
    setup(SUPERUSER, 'server');
    const confirm = vi.spyOn(window, 'confirm');
    const dirty = { canLeave: () => false } as unknown as EvaluationPage;
    expect(guard(dirty)).toBe(true);
    expect(guard(null)).toBe(true);
    expect(confirm).not.toHaveBeenCalled();
  });

  describe('?player= – the player of a link from /marches', () => {
    const player = { name: 'x', ingame_name: '', avatar_url: '', approved: true, marches: [], power: null, t4: false };
    const players = [
      { ...player, id: 1, name: 'nelly' },
      { ...player, id: 2, name: 'bob' },
    ];

    async function load(back = false) {
      const http = setup(SUPERUSER);
      const scroll = vi.spyOn(TestBed.inject(ViewportScroller), 'scrollToAnchor').mockImplementation(() => {});
      if (back) vi.spyOn(TestBed.inject(Router), 'currentNavigation').mockReturnValue({ trigger: 'popstate' } as Navigation);
      const fixture = TestBed.createComponent(EvaluationPage);
      fixture.componentRef.setInput('player', '2');
      fixture.detectChanges();
      await tick(fixture);
      // nothing to scroll to before the data is there
      expect(scroll).not.toHaveBeenCalled();
      http.expectOne('/api/evaluation/').flush({
        settings: null,
        updated_at: null,
        pairs: [],
        pairs_version: '1',
        formations: {},
        formations_version: '1',
        players,
        overview: { published_at: '2026-10-14T16:30:00Z', rows: [] },
      });
      http.match('/api/commanders/marches/').forEach((r) => r.flush([]));
      http.match('/api/armory/').forEach((r) => r.flush(ARMORY));
      await tick(fixture);
      await tick(fixture);
      return { fixture, scroll, el: fixture.nativeElement as HTMLElement };
    }

    it('opens the row – shown although it has no marches – scrolls to it once and links to the marches', async () => {
      const { fixture, scroll, el } = await load();
      const row = el.querySelector('#ev-player-2')!;
      expect(row.classList).toContain('is-open');
      expect(row.classList).toContain('is-focus');
      expect(el.querySelector('#ev-player-1')?.classList).not.toContain('is-open');
      expect(scroll.mock.calls).toEqual([['ev-player-2']]);
      // the detail spans the whole table
      const columns = el.querySelectorAll('.ev-scroll--results thead th').length;
      expect(el.querySelector<HTMLTableCellElement>('#ev-detail-2 > td')!.colSpan).toBe(columns);
      // the detail links to the player's marches – what the visitor sees there, /marches decides
      const link = el.querySelector<HTMLAnchorElement>('#ev-detail-2 a[href^="/marches"]')!;
      expect(link.getAttribute('href')).toBe('/marches?player=2');
      expect(link.textContent).toContain('Marche hráča');
      // closed by hand: stays closed, no second scroll
      el.querySelector<HTMLButtonElement>('#ev-player-2 .ev-icon-btn')!.click();
      await tick(fixture);
      await tick(fixture);
      expect(el.querySelector('#ev-player-2')?.classList).not.toContain('is-open');
      expect(scroll).toHaveBeenCalledTimes(1);
    });

    it('highlights the row in "Požadovaný acclaim" and scrolls to it', async () => {
      const http = setup({ name: 'Slim', approved: true, evaluation_overview: true });
      const scroll = vi.spyOn(TestBed.inject(ViewportScroller), 'scrollToAnchor').mockImplementation(() => {});
      const fixture = TestBed.createComponent(EvaluationPage);
      fixture.componentRef.setInput('player', '3');
      fixture.detectChanges();
      const row = { avatar_url: '', missing: 0, you: false, power: null, recommended: null, marches: 1 };
      http.expectOne('/api/evaluation/overview/').flush({
        published_at: '2026-10-14T16:30:00Z',
        rows: [
          { ...row, id: 2, name: 'Slim', required: 500_000, you: true },
          { ...row, id: 3, name: 'Enko', required: 200_000 },
        ],
      });
      await tick(fixture);
      await tick(fixture);
      const el = fixture.nativeElement as HTMLElement;
      expect(Array.from(el.querySelectorAll('tr.is-focus .ov-name'), (n) => n.textContent?.trim())).toEqual(['Enko']);
      expect(scroll.mock.calls).toEqual([['ev-player-3']]);
    });

    it('leaves back/forward to App', async () => {
      const { scroll, el } = await load(true);
      expect(el.querySelector('#ev-player-2')?.classList).toContain('is-open');
      expect(scroll).not.toHaveBeenCalled();
    });
  });
});
