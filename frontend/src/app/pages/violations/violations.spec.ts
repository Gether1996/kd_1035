import { PLATFORM_ID } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ViolationBoard, ViolationData, ViolationPlayer, levelOf, nextLevel } from './violations-api';
import { UnsavedWork } from '../../core/unsaved';
import { VIOLATION_TEXTS } from './texts';
import { Violations } from './violations';
import { ViolationsBoard } from './violations-board';

// Gether 18. 11. 2026: "prvý priestupok 1 týždeň kick z Ali, druhý kumulatívny 2 týždne, tretí zero"
const LEVELS = [
  { name: '1. strike', penalty: 'Kick z aliancie', days: 7 },
  { name: '2. strike', penalty: 'Kick z aliancie', days: 14 },
  { name: '3. strike', penalty: 'Zero', days: 0 },
];
const RULES = { reset_days: 30, keep_days: 365, description: '1. strike – týždeň kick z aliancie.', levels: LEVELS };
const card = (id: number, day: string, level: number) => ({ id, day, reason: 'MGE', level, added_by: 'Methiu', created_at: '' });
const tick = async (fixture: { detectChanges(): void }) => {
  for (let i = 0; i < 3; i++) await new Promise((resolve) => setTimeout(resolve));
  fixture.detectChanges();
};
const text = (el: Element | null) => el?.textContent?.replace(/\s+/g, ' ').trim() ?? '';

function setup() {
  TestBed.configureTestingModule({
    providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting(), { provide: PLATFORM_ID, useValue: 'browser' }],
  });
  return TestBed.inject(HttpTestingController);
}

describe('violations – the strike of the next violation (the server counts the same, accounts/violations.py)', () => {
  it('the next strike until the penalty ended and the reset days passed, later the first again', () => {
    expect(nextLevel([], '2026-11-18', RULES)).toBe(1);
    // the 1st on 1. 10.: the kick until 8. 10., the next strike until 7. 11.
    expect(nextLevel([card(1, '2026-10-01', 1)], '2026-11-07', RULES)).toBe(2);
    expect(nextLevel([card(1, '2026-10-01', 1)], '2026-11-08', RULES)).toBe(1);
    expect(nextLevel([card(2, '2026-11-01', 2), card(1, '2026-10-20', 1)], '2026-11-18', RULES)).toBe(3);
    // a zero during a 2-week kick: the next strike counts from the end of the kick
    const kick = [card(3, '2026-11-15', 3), card(2, '2026-11-10', 2), card(1, '2026-10-25', 1)];
    expect(nextLevel(kick, '2026-12-23', RULES)).toBe(4);
    // a violation later than the new one does not count before it
    expect(nextLevel([card(1, '2026-11-20', 1)], '2026-11-18', RULES)).toBe(1);
    expect(levelOf(LEVELS, 5)?.name).toBe('3. strike');
    expect(levelOf(LEVELS, 0)).toBeNull();
  });
});

describe('ViolationsBoard – the Prehľad tab every approved player sees (Gether 18. 11. 2026)', () => {
  afterEach(() => vi.useRealTimers());

  it('the description, the strikes and who has one with the penalty counting down', async () => {
    vi.useFakeTimers({ now: new Date('2026-11-18T11:00:00Z'), toFake: ['Date'] });
    const http = setup();
    const fixture = TestBed.createComponent(ViolationsBoard);
    fixture.detectChanges();
    const board: ViolationBoard = {
      description: RULES.description,
      reset_days: 30,
      levels: LEVELS,
      manage: false,
      players: [
        { id: 2, name: 'Bob', avatar_url: '/b.png', level: 1, penalty_until: '2026-11-24', penalty: 'Kick z aliancie', reset_on: '2026-12-25' },
        { id: 1, name: 'Nelly', avatar_url: '/a.png', level: 3, penalty_until: null, penalty: '', reset_on: '2026-12-16' },
      ],
    };
    http.expectOne('/api/violations/board/').flush(board);
    await tick(fixture);
    const el = fixture.nativeElement as HTMLElement;
    expect(text(el.querySelector('.about__text'))).toBe('1. strike – týždeň kick z aliancie.');
    expect(text(el.querySelector('.about__reset'))).toBe(
      'Po skončení trestu sa počítadlo vynuluje, ak do 30 dní nepríde ďalší priestupok.',
    );
    expect(Array.from(el.querySelectorAll('.strike__name'), text)).toEqual(['1. strike', '2. strike', '3. strike']);
    const rows = Array.from(el.querySelectorAll('.row'));
    expect(rows.map((r) => text(r.querySelector('.row__name')))).toEqual(['Bob', 'Nelly']);
    // 18. 11. 12:00 → the end of 24. 11.: 6 days 12 hours
    expect(text(rows[0].querySelector('.row__left'))).toBe('Trest ešte 6 d 12 h');
    expect(text(rows[0].querySelector('.row__date'))).toBe('Kick z aliancie do 24. 11. 2026');
    expect(rows[0].querySelector('[role="img"]')?.getAttribute('aria-label')).toBe('Strike 1 z 3');
    expect(rows[0].querySelectorAll('.mark.is-on').length).toBe(1);
    // the zero: no time – the strike holds until the reset
    expect(text(rows[1].querySelector('.row__date'))).toBe('Bez trestu, strike platí do 15. 12. 2026');
    expect(rows[1].querySelectorAll('.mark.is-on').length).toBe(3);
  });
});

describe('Violations – the Správa tab (Gether 18. 11. 2026)', () => {
  afterEach(() => vi.useRealTimers());

  const nelly: ViolationPlayer = {
    id: 1,
    name: 'Nelly',
    avatar_url: '/a.png',
    level: 2,
    penalty_until: '2026-11-30',
    penalty: 'Kick z aliancie',
    reset_on: '2026-12-31',
    cards: [card(11, '2026-11-16', 2), card(10, '2026-11-01', 1)],
    approved: true,
  };
  const bob: ViolationPlayer = { id: 2, name: 'Bob', avatar_url: '/b.png', level: 0, penalty_until: null, penalty: '', reset_on: null, cards: [], approved: true };
  const data: ViolationData = { rules: RULES, players: [bob, nelly], edit_rules: false };

  async function render(answer = data) {
    const http = setup();
    const fixture = TestBed.createComponent(Violations);
    fixture.detectChanges();
    http.expectOne('/api/violations/').flush(answer);
    await tick(fixture);
    return { answer, fixture, http, el: fixture.nativeElement as HTMLElement };
  }

  it('the rules with the description, and the players with a strike by default', async () => {
    const { el, fixture } = await render();
    expect(text(el.querySelector('.rules__description'))).toBe('1. strike – týždeň kick z aliancie.');
    expect(Array.from(el.querySelectorAll('.level__name'), text)).toEqual(['1. strike', '2. strike', '3. strike']);
    // only the superadmin edits them
    expect(el.querySelector('.rules .pill-btn')).toBeNull();
    const rows = () => Array.from(el.querySelectorAll('.row__name'), text);
    expect(rows()).toEqual(['Nelly']);
    expect(Array.from(el.querySelectorAll('.row__state > span'), text)).toEqual([
      '2. strike',
      'trest do 30. 11. 2026',
      'čistý od 31. 12. 2026',
    ]);
    el.querySelectorAll<HTMLButtonElement>('.segmented button')[2].click();
    fixture.detectChanges();
    expect(rows()).toEqual(['Bob', 'Nelly']);
  });

  it('no day the nightly cleanup would delete, and typed work is asked about', async () => {
    const { el, fixture } = await render();
    const work = TestBed.inject(UnsavedWork);
    const ask = vi.spyOn(window, 'confirm').mockReturnValue(false);
    expect(work.canLeave()).toBe(true);
    const type = (selector: string, value: string, event = 'input') => {
      const field = el.querySelector<HTMLInputElement>(selector)!;
      field.value = value;
      field.dispatchEvent(new Event(event));
    };
    type('.add select', '1', 'change');
    type('.add__reason input', 'MGE');
    expect(work.canLeave()).toBe(false);
    type('.add__day input', '0026-11-18');
    await tick(fixture);
    expect(text(el.querySelector('.add__preview'))).toBe('');
    el.querySelector('.add__form')!.dispatchEvent(new Event('submit'));
    await tick(fixture);
    expect(text(el.querySelector('.add .is-error'))).toContain('najviac 365 dní dozadu');
    ask.mockRestore();
  });

  it('a double click does not delete, and the question does not wait in a closed row', async () => {
    const { el, fixture, http } = await render();
    const toggle = () => el.querySelector<HTMLButtonElement>('.row__toggle')!;
    const bin = () => el.querySelector<HTMLButtonElement>('.card__delete')!;
    toggle().click();
    await tick(fixture);
    bin().dispatchEvent(new MouseEvent('click', { detail: 1, bubbles: true }));
    bin().dispatchEvent(new MouseEvent('click', { detail: 2, bubbles: true }));
    await tick(fixture);
    http.expectNone((r) => r.method === 'DELETE');
    expect(text(bin())).toBe('Naozaj zmazať?');
    toggle().click();
    await tick(fixture);
    toggle().click();
    await tick(fixture);
    expect(text(bin())).toBe('Zmazať');
  });

  it('offers approved players only for a new violation, the others stay in the list', async () => {
    const { el } = await render({ ...data, players: [bob, { ...nelly, approved: false }] });
    expect(Array.from(el.querySelectorAll('.add select option'), text).slice(1)).toEqual(['Bob']);
    expect(Array.from(el.querySelectorAll('.row__name'), text)).toEqual(['Nelly']);
  });

  it('says that the player lost the approval meanwhile and keeps the reason', async () => {
    const { answer, el, fixture, http } = await render();
    const select = el.querySelector<HTMLSelectElement>('.add select')!;
    select.value = '1';
    select.dispatchEvent(new Event('change'));
    const reason = el.querySelector<HTMLInputElement>('.add__reason input')!;
    reason.value = 'MGE';
    reason.dispatchEvent(new Event('input'));
    el.querySelector<HTMLFormElement>('.add__form')!.dispatchEvent(new Event('submit'));
    http.expectOne((r) => r.method === 'POST').flush({ player: 'unknown' }, { status: 400, statusText: '' });
    await tick(fixture);
    http.expectOne('/api/violations/').flush(answer);
    await tick(fixture);
    expect(text(el.querySelector('.add .state-line'))).toContain('už nie je schválený');
    expect(el.querySelector<HTMLInputElement>('.add__reason input')!.value).toBe('MGE');
  });

  it('the same offence written by another manager meanwhile is refused and the list loaded again', async () => {
    const { answer, el, fixture, http } = await render();
    const select = el.querySelector<HTMLSelectElement>('.add select')!;
    select.value = '1';
    select.dispatchEvent(new Event('change'));
    const reason = el.querySelector<HTMLInputElement>('.add__reason input')!;
    reason.value = 'MGE';
    reason.dispatchEvent(new Event('input'));
    el.querySelector<HTMLFormElement>('.add__form')!.dispatchEvent(new Event('submit'));
    http.expectOne((r) => r.method === 'POST').flush({ reason: 'twice' }, { status: 400, statusText: '' });
    await tick(fixture);
    http.expectOne('/api/violations/').flush(answer);
    await tick(fixture);
    expect(text(el.querySelector('.add .state-line'))).toBe('Tento priestupok už hráč má – rovnaký deň aj dôvod.');
    expect(el.querySelector<HTMLInputElement>('.add__reason input')!.value).toBe('MGE');
  });

  it('adds a violation with the strike it will get, deletes one on the second click', async () => {
    vi.useFakeTimers({ now: new Date('2026-11-18T11:00:00Z'), toFake: ['Date'] }); // the day typed below is within a year
    const { answer, el, fixture, http } = await render();
    const select = el.querySelector<HTMLSelectElement>('.add select')!;
    select.value = '1';
    select.dispatchEvent(new Event('change'));
    const day = el.querySelector<HTMLInputElement>('.add input[type="date"]')!;
    day.value = '2026-11-17';
    day.dispatchEvent(new Event('input'));
    const reason = el.querySelector<HTMLInputElement>('.add__reason input')!;
    reason.value = ' Prestrelil MGE ';
    reason.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    expect(text(el.querySelector('.add__preview'))).toBe('Bude to 3. strike – Zero');
    el.querySelector<HTMLFormElement>('.add__form')!.dispatchEvent(new Event('submit'));
    const post = http.expectOne((r) => r.method === 'POST');
    expect(post.request.body).toEqual({ player: 1, day: '2026-11-17', reason: 'Prestrelil MGE' });
    fixture.detectChanges();
    // busy, but it keeps the focus; a second press sends nothing
    expect(el.querySelector<HTMLButtonElement>('.add button[type=submit]')!.disabled).toBe(false);
    el.querySelector<HTMLFormElement>('.add__form')!.dispatchEvent(new Event('submit'));
    http.expectNone((r) => r.method === 'POST');
    // the next one typed meanwhile stays
    reason.value = 'Ďalší';
    reason.dispatchEvent(new Event('input'));
    post.flush({ ...nelly, level: 3, cards: [card(12, '2026-11-17', 3), ...nelly.cards] });
    await tick(fixture);
    expect(reason.value).toBe('Ďalší');
    expect(text(el.querySelector('.add .state-line'))).toBe('Priestupok je pridaný.');
    expect(el.querySelectorAll('.card').length).toBe(3);

    const del = () => el.querySelector<HTMLButtonElement>('.card__delete')!;
    del().click();
    fixture.detectChanges();
    expect(text(del())).toBe('Naozaj zmazať?');
    http.expectNone((r) => r.method === 'DELETE');
    // deleted in another tab meanwhile: the list is loaded again instead of failing for ever
    del().click();
    http.expectOne((r) => r.method === 'DELETE').flush(null, { status: 404, statusText: '' });
    await tick(fixture);
    http.expectOne('/api/violations/').flush(answer);
    await tick(fixture);
    del().click();
    fixture.detectChanges();
    del().click();
    http.expectOne((r) => r.method === 'DELETE' && r.url === '/api/violations/12/').flush(nelly);
    await tick(fixture);
    expect(el.querySelectorAll('.card').length).toBe(2);
  });

  it('the superadmin rewrites the strikes: a too short keeping is refused here, the rest is saved and the list asked again', async () => {
    const { answer, el, fixture, http } = await render({ ...data, edit_rules: true });
    const click = async (label: string) => {
      [...el.querySelectorAll<HTMLButtonElement>('.rules button')].find((b) => text(b) === label)!.click();
      await tick(fixture);
    };
    const type = (field: Element, value: string) => {
      (field as HTMLInputElement).value = value;
      field.dispatchEvent(new Event('input'));
    };
    const x = VIOLATION_TEXTS.sk.rules;
    await click(x.edit);
    const save = async () => {
      el.querySelector('.rules__form')!.dispatchEvent(new Event('submit', { cancelable: true }));
      await tick(fixture);
    };
    const [reset, keep, , , days] = el.querySelectorAll('.rules__form input');
    type(days, '10');
    type(reset, '60');
    type(keep, '30');
    await save();
    http.expectNone((r) => r.method === 'PUT');
    expect(text(el.querySelector('.rules .is-error'))).toBe(x.keepShort.replace('{n}', '74'));
    type(keep, '400');
    type(el.querySelector('.rules__form textarea')!, ' Nové pravidlá ');
    el.querySelectorAll<HTMLButtonElement>('.rules__remove')[2].click();
    await tick(fixture);
    await click(x.addLevel);
    type([...el.querySelectorAll('.rules__form input')].at(-3)!, 'Ban');
    await save();
    const put = http.expectOne((r) => r.method === 'PUT' && r.url === '/api/violations/settings/');
    const saved = {
      ...{ reset_days: 60, keep_days: 400, description: 'Nové pravidlá' },
      levels: [{ ...LEVELS[0], days: 10 }, LEVELS[1], { name: 'Ban', penalty: '', days: 0 }],
    };
    expect(put.request.body).toEqual({ ...saved, seen: answer.rules });
    // the description was changed elsewhere too, the days of keeping only there
    put.flush({ rules: { ...answer.rules, description: 'Iné' } }, { status: 409, statusText: 'Conflict' });
    await tick(fixture);
    expect(text(el.querySelector('.rules .is-error'))).toBe(x.changed);
    await save();
    const again = http.expectOne((r) => r.method === 'PUT');
    expect(again.request.body).toEqual({ ...saved, seen: { ...answer.rules, description: 'Iné' } });
    again.flush(saved);
    await tick(fixture);
    expect(el.querySelector('.rules__form')).toBeNull();
    expect(text(el.querySelector('.rules__description'))).toBe('Nové pravidlá');
    http.expectOne('/api/violations/').flush({ ...answer, rules: saved });
  });
});
