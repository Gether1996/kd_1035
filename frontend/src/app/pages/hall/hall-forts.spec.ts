import { PLATFORM_ID, Type, signal } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Auth } from '../../core/auth';
import { UnsavedWork } from '../../core/unsaved';
import { HallAdmin, addDays, lastWeek } from './hall-admin';
import { HallEntry, weekRange } from './hall-data';
import { HallPage } from './hall-page';

const tick = async (fixture: { detectChanges(): void }) => {
  await new Promise((resolve) => setTimeout(resolve));
  fixture.detectChanges();
};

const PLACES = { forts: 5, kp: 5, rally: 1, garrison: 1, helper: 1, diplomat: 1, equipment: 3, mascot: 2, zero: 3 };
const entry = (category: HallEntry['category'], place: number, name: string, count = ''): HallEntry => ({
  id: place * 10 + category.length,
  category,
  place,
  name,
  avatar_url: '',
  photo: '',
  note: { sk: 'starý dôvod', cs: '' },
  count,
  player: null,
  custom_name: name,
  version: 'v1',
});

function setup(component: Type<unknown>, superuser = true) {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: PLATFORM_ID, useValue: 'browser' },
      {
        provide: Auth,
        useValue: { ready: signal(true), failed: () => false, user: signal({ name: 'Gether', approved: true, is_superuser: superuser }) },
      },
    ],
  });
  const fixture = TestBed.createComponent(component);
  fixture.detectChanges();
  return { fixture, http: TestBed.inject(HttpTestingController), el: fixture.nativeElement as HTMLElement };
}

describe('Ničiteľ pevností – the week (Gether 7. 11. 2026)', () => {
  afterEach(() => {
    const http = TestBed.inject(HttpTestingController);
    http.match((request) => !request.url.startsWith('/api/hall/'));
    http.verify();
  });

  async function editor(week: object) {
    const { fixture, http, el } = setup(HallAdmin);
    http.expectOne('/api/hall/').flush({
      entries: [entry('forts', 1, 'Nelly', '200'), entry('rally', 1, 'Maroš')],
      archive: [],
      places: PLACES,
      forts_week: week,
    });
    http.expectOne('/api/kvk/reviewers/').flush({ players: [] });
    await tick(fixture);
    const buttons = () => Array.from(el.querySelectorAll<HTMLButtonElement>('.week button'));
    const button = (text: string) => buttons().find((b) => b.textContent?.trim() === text)!;
    return { fixture, http, el, button };
  }

  it('five places, no reasons, the days of the week to save', async () => {
    const { fixture, http, el, button } = await editor({ from: null, to: null, published_at: null, webhook: true });
    expect(el.querySelectorAll('[aria-labelledby="hall-edit-forts"] form.slot').length).toBe(5);
    // the reasons are gone from every category
    expect(el.textContent).not.toContain('Dôvod');
    // the last full week offered, Monday to Sunday; the arrows move it a whole week
    const range = () => el.querySelector('.week__range')?.textContent?.trim();
    const offered = lastWeek();
    expect(new Date(offered.from + 'T12:00').getDay()).toBe(1);
    expect(addDays(offered.from, 6)).toBe(offered.to);
    expect(el.querySelector('.week__status')?.textContent?.trim()).toBe('Zatiaľ nezverejnené.');
    const arrow = (label: string) => el.querySelector<HTMLButtonElement>(`.week__picker button[aria-label="${label}"]`)!;
    arrow('Ďalší týždeň').click();
    fixture.detectChanges();
    expect(range()).toBe(weekRange(addDays(offered.from, 7), addDays(offered.to, 7)));
    arrow('Predchádzajúci týždeň').click();
    arrow('Predchádzajúci týždeň').click();
    fixture.detectChanges();
    expect(range()).toBe(weekRange(addDays(offered.from, -7), addDays(offered.to, -7)));
    button('Uložiť týždeň').click();
    const put = http.expectOne('/api/hall/forts/week/');
    expect(put.request.body).toEqual({ week_from: addDays(offered.from, -7), week_to: addDays(offered.to, -7) });
    put.flush({ from: '2026-10-26', to: '2026-11-01', published_at: null, webhook: true });
    await tick(fixture);
    expect(el.querySelector('.week__status')?.textContent?.trim()).toBe('26. 10. – 1. 11. 2026 · Zatiaľ nezverejnené.');
    // a save of a place empties its old reason
    el.querySelector<HTMLFormElement>('[aria-labelledby="hall-edit-forts"] form.slot')!.dispatchEvent(new Event('submit'));
    const save = http.expectOne((r) => r.url === '/api/hall/forts/1/');
    expect(save.request.body).toEqual({ player: null, name: 'Nelly', note_sk: '', note_cs: '', count: '200' });
    save.flush(entry('forts', 1, 'Nelly', '200'));
  });

  it('posts once after asking, then the forts are locked', async () => {
    const { fixture, http, el, button } = await editor({ from: '2026-10-26', to: '2026-11-01', published_at: null, webhook: true });
    button('Zverejniť posledný týždeň na Discord').click();
    fixture.detectChanges();
    expect(el.querySelector('.week .slot__confirm')?.textContent).toContain('Naozaj zverejniť poradie v kanáli sieň-slávy s @everyone?');
    button('Zverejniť').click();
    http.expectOne('/api/hall/forts/publish/').flush({ from: '2026-10-26', to: '2026-11-01', published_at: '2026-11-07T17:30:00Z', webhook: true });
    await tick(fixture);
    expect(el.querySelector('.week__status')?.textContent).toContain('Zverejnené na Discorde');
    expect(button('Zverejniť posledný týždeň na Discord').disabled).toBe(true);
    const forts = el.querySelector('[aria-labelledby="hall-edit-forts"]')!;
    expect(Array.from(forts.querySelectorAll<HTMLFieldSetElement>('fieldset')).every((f) => f.disabled)).toBe(true);
    // the other categories stay open
    const rally = el.querySelector('[aria-labelledby="hall-edit-rally"] fieldset') as HTMLFieldSetElement;
    expect(rally.disabled).toBe(false);
  });

  it('a ranking rewritten elsewhere is not archived unseen: it is shown as it is now first', async () => {
    const { fixture, http, el, button } = await editor({ from: '2026-10-26', to: '2026-11-01', published_at: null, webhook: true });
    button('Uložiť do archívu').click();
    fixture.detectChanges();
    button('Uložiť a vymazať').click();
    http.expectOne('/api/hall/forts/archive/').flush({ detail: 'changed' }, { status: 409, statusText: 'Conflict' });
    await tick(fixture);
    http.expectOne('/api/hall/').flush({
      entries: [entry('forts', 1, 'Maroš', '90'), entry('rally', 1, 'Maroš')],
      archive: [],
      places: PLACES,
      forts_week: { from: '2026-11-02', to: '2026-11-08', published_at: null, webhook: true },
    });
    await tick(fixture);
    expect(el.querySelector('.week .is-error')?.textContent).toContain('sa medzitým zmenili inde');
    expect(el.querySelector<HTMLInputElement>('[aria-labelledby="hall-edit-forts"] input[type="text"]')?.value).toBe('Maroš');
    expect(el.querySelector('.week__range')?.textContent?.trim()).toBe('2. 11. – 8. 11. 2026');
  });

  it('archives after a warning: the category is emptied and the next week offered', async () => {
    const week = { from: '2026-10-26', to: '2026-11-01', published_at: '2026-11-07T17:30:00Z', webhook: true };
    const { fixture, http, el, button } = await editor(week);
    button('Uložiť do archívu').click();
    fixture.detectChanges();
    expect(el.querySelector('.week .slot__confirm')?.textContent).toContain('Pozor, ľudia z kategórie sa vymažú.');
    button('Uložiť a vymazať').click();
    const post = http.expectOne('/api/hall/forts/archive/');
    // the week in the picker goes along (8. 11. 2026)
    expect(post.request.body).toEqual({
      week_from: '2026-10-26',
      week_to: '2026-11-01',
      seen: { week: '2026-10-26', entries: [[1, 'Nelly', '200']] },
    });
    post.flush({
      archive: [{ id: 3, label: 'Ničitelia pevností', week_from: '2026-10-26', week_to: '2026-11-01', created_at: '2026-11-07T18:00:00Z', entries: [] }],
      forts_week: { from: '2026-11-02', to: '2026-11-08', published_at: null, webhook: true },
    });
    await tick(fixture);
    expect(el.querySelector('.archive__label')?.textContent).toBe('Ničitelia pevností');
    expect(el.querySelector('.archive__meta')?.textContent).toContain('26. 10. – 1. 11. 2026');
    expect(el.querySelectorAll('[aria-labelledby="hall-edit-forts"] form.slot.is-filled').length).toBe(0);
    expect(el.querySelector('.week__range')?.textContent?.trim()).toBe('2. 11. – 8. 11. 2026');
    expect(button('Zverejniť posledný týždeň na Discord').disabled).toBe(false);
  });

  const typeIn = (el: HTMLElement, id: string, value: string) => {
    const input = el.querySelector<HTMLInputElement>(id)!;
    input.value = value;
    input.dispatchEvent(new Event('input'));
  };

  it('empties a place only after asking, and a name typed but not saved is asked about before leaving', async () => {
    const { fixture, http, el } = await editor({ from: null, to: null, published_at: null, webhook: true });
    const ask = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const work = TestBed.inject(UnsavedWork);
    expect(work.canLeave()).toBe(true);
    typeIn(el, '#forts-2-name', 'Bobo');
    expect(work.canLeave()).toBe(false);
    typeIn(el, '#forts-2-name', '');
    expect(work.canLeave()).toBe(true);
    ask.mockRestore();
    const rally = el.querySelector('[aria-labelledby="hall-edit-rally"] form.slot')!;
    rally.querySelector<HTMLButtonElement>('.slot__clear')!.click();
    fixture.detectChanges();
    http.expectNone((r) => r.method === 'DELETE');
    rally.querySelector<HTMLButtonElement>('.slot__confirm .danger')!.click();
    http.expectOne((r) => r.method === 'DELETE' && r.url === '/api/hall/rally/1/').flush(null);
    await tick(fixture);
    expect(rally.classList.contains('is-filled')).toBe(false);
    expect(el.querySelector<HTMLInputElement>('#rally-1-name')!.value).toBe('');
  });

  it('posts the week in the picker, and nothing while a change of the ranking is not saved', async () => {
    const { fixture, http, el, button } = await editor({ from: '2026-10-26', to: '2026-11-01', published_at: null, webhook: true });
    const publish = () => {
      button('Zverejniť posledný týždeň na Discord').click();
      fixture.detectChanges();
      button('Zverejniť').click();
      fixture.detectChanges();
    };
    typeIn(el, '#forts-1-count', '250');
    publish();
    expect(el.querySelector('.week .slot__state')?.textContent?.trim()).toBe('V poradí je neuložená zmena – najprv ju ulož.');
    button('Uložiť do archívu').click();
    fixture.detectChanges();
    button('Uložiť a vymazať').click(); // it would empty the category with the typed number
    http.expectNone('/api/hall/forts/archive/');
    typeIn(el, '#forts-1-count', '200');
    el.querySelector<HTMLButtonElement>('.week__picker button[aria-label="Ďalší týždeň"]')!.click();
    fixture.detectChanges();
    publish();
    const post = http.expectOne('/api/hall/forts/publish/');
    expect(post.request.body).toMatchObject({ week_from: '2026-11-02', week_to: '2026-11-08' });
    post.flush({ from: '2026-11-02', to: '2026-11-08', published_at: '2026-11-09T17:30:00Z', webhook: true });
    await tick(fixture);
    expect(el.querySelector('.week__range')?.textContent?.trim()).toBe('2. 11. – 8. 11. 2026');
  });

  it('a photo goes to the player picked in the form: the place is saved first', async () => {
    const { fixture, http, el } = await editor({ from: null, to: null, published_at: null, webhook: true });
    typeIn(el, '#rally-1-name', 'Boris');
    const file = el.querySelector<HTMLInputElement>('[aria-labelledby="hall-edit-rally"] input[type="file"]')!;
    Object.defineProperty(file, 'files', { value: [new File(['x'], 'b.png', { type: 'image/png' })] });
    file.dispatchEvent(new Event('change'));
    http.expectNone('/api/hall/rally/1/photo/');
    const put = http.expectOne((r) => r.url === '/api/hall/rally/1/');
    expect(put.request.body.name).toBe('Boris');
    put.flush(entry('rally', 1, 'Boris'));
    await tick(fixture);
    http.expectOne((r) => r.url === '/api/hall/rally/1/photo/').flush({ ...entry('rally', 1, 'Boris'), photo: '/p.webp' });
    await tick(fixture);
    // taking the photo away keeps what is typed
    typeIn(el, '#rally-1-name', 'Cyril');
    el.querySelector<HTMLButtonElement>('[aria-labelledby="hall-edit-rally"] .slot__icon-btn')!.click();
    http.expectOne((r) => r.url === '/api/hall/rally/1/photo/').flush(entry('rally', 1, 'Boris'));
    await tick(fixture);
    expect(el.querySelector<HTMLInputElement>('#rally-1-name')!.value).toBe('Cyril');
  });

  it('a place rewritten elsewhere is not written over: shown as it is now, what is typed at the others stays', async () => {
    const { fixture, http, el } = await editor({ from: null, to: null, published_at: null, webhook: true });
    typeIn(el, '#forts-1-count', '250');
    typeIn(el, '#rally-1-name', 'Fox');
    el.querySelector<HTMLFormElement>('[aria-labelledby="hall-edit-rally"] form.slot')!.dispatchEvent(new Event('submit'));
    const put = http.expectOne((r) => r.url === '/api/hall/rally/1/');
    expect(put.request.params.get('seen')).toBe('v1');
    put.flush({ detail: 'changed' }, { status: 409, statusText: 'Conflict' });
    await tick(fixture);
    http.expectOne('/api/hall/').flush({
      entries: [entry('forts', 1, 'Nelly', '200'), { ...entry('rally', 1, 'Bobo'), version: 'v2' }],
      archive: [],
      places: PLACES,
      forts_week: { from: null, to: null, published_at: null, webhook: true },
    });
    await tick(fixture);
    expect(el.querySelector<HTMLInputElement>('#rally-1-name')!.value).toBe('Bobo');
    expect(el.querySelector<HTMLInputElement>('#forts-1-count')!.value).toBe('250');
    expect(el.querySelector('[aria-labelledby="hall-edit-rally"] .slot__state')?.textContent).toContain('Medzitým sa to zmenilo inde');
  });

  it('a double submit of a place sends it once', async () => {
    const { fixture, http, el } = await editor({ from: null, to: null, published_at: null, webhook: true });
    typeIn(el, '#rally-1-name', 'Fox');
    const form = el.querySelector<HTMLFormElement>('[aria-labelledby="hall-edit-rally"] form.slot')!;
    form.dispatchEvent(new Event('submit'));
    form.dispatchEvent(new Event('submit'));
    http.expectOne((r) => r.url === '/api/hall/rally/1/').flush({ ...entry('rally', 1, 'Fox'), version: 'v2' });
    await tick(fixture);
  });

  it('a double click archives the hall once', async () => {
    const { fixture, http, el } = await editor({ from: null, to: null, published_at: null, webhook: true });
    typeIn(el, '#hall-archive-label', 'KvK 3');
    const form = el.querySelector<HTMLFormElement>('.archive form')!;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    form.dispatchEvent(new Event('submit'));
    http.expectOne('/api/hall/archive/').flush({ archive: [] });
    await tick(fixture);
  });

  it('says why the post failed', async () => {
    const { fixture, http, el, button } = await editor({ from: '2026-10-26', to: '2026-11-01', published_at: null, webhook: false });
    const answers: [object, number, string][] = [
      [{ detail: 'no_webhook' }, 503, 'Na serveri chýba DISCORD_HALL_WEBHOOK_URL.'],
      [{ detail: 'discord', uncertain: true }, 502, 'Discord neodpovedal – pozri do kanála, správa mohla prísť.'],
      [{ detail: 'empty' }, 400, 'V poradí nie je nikto.'],
    ];
    for (const [body, status, said] of answers) {
      button('Zverejniť posledný týždeň na Discord').click();
      fixture.detectChanges();
      button('Zverejniť').click();
      http.expectOne('/api/hall/forts/publish/').flush(body, { status, statusText: String(status) });
      await tick(fixture);
      expect(el.querySelector('.week .slot__state')?.textContent?.trim()).toBe(said);
    }
  });

  it('the hall shows the week under the fort destroyers, no reasons', async () => {
    const { fixture, http, el } = setup(HallPage, false);
    http.expectOne('/api/hall/').flush({
      entries: [entry('forts', 1, 'Nelly', '200'), entry('forts', 5, 'Piaty', '1')],
      archive: [
        {
          id: 4,
          label: 'Ničitelia pevností',
          week_from: '2026-11-02',
          week_to: '2026-11-08',
          created_at: '2026-11-08T10:00:00Z',
          entries: [{ category: 'forts', place: 1, name: 'CrazyFox CZE', count: '237', note: { sk: '', cs: '' } }],
        },
      ],
      forts_week: { from: '2026-10-26', to: '2026-11-01' },
    });
    await tick(fixture);
    expect(el.querySelector('[data-cat="forts"] .pillar__period')?.textContent?.trim()).toBe('26. 10. – 1. 11. 2026');
    expect(Array.from(el.querySelectorAll('[data-cat="forts"] .pillar__ranks li')).map((li) => Array.from(li.querySelectorAll('span')).map((span) => span.textContent?.trim()).join(' '))).toEqual([
      '1. Nelly 200',
      '5. Piaty 1',
    ]);
    expect(el.textContent).not.toContain('starý dôvod');
    // Sieň legiend: the archived week, not the day it was saved (8. 11. 2026)
    // the week is the title, no name above the category (Gether 8. 11. 2026)
    expect(el.querySelector('.board__title')?.textContent?.trim()).toBe('2. 11. – 8. 11. 2026');
    expect(el.querySelector('.board__date')).toBeNull();
  });

});

describe('weekRange', () => {
  it('formats a week across New Year with both years', () => {
    expect(weekRange('2026-12-29', '2027-01-04')).toBe('29. 12. 2026 – 4. 1. 2027');
    expect(weekRange('2026-12-29', '2027-01-04', 'en')).toBe('29 Dec 2026 – 4 Jan 2027');
    expect(weekRange('2026-10-27', '2026-11-02', 'en')).toBe('27 Oct – 2 Nov 2026');
    expect(weekRange(null, '2027-01-04')).toBe('');
  });
});
