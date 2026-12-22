import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ManageData, ManagedEvent } from '../../../core/events-admin-api';
import { Lang } from '../../../core/i18n/langs';
import { EventEditor } from './event-editor';

const DATA: ManageData = { events: [], icons: [], guides: [], reminder_choices: [60], webhook: true };
const EVENT: ManagedEvent = {
  id: 2,
  name_sk: 'MGE – Jazda',
  name_cs: 'MGE – Jízda',
  name_en: 'MGE – Cavalry',
  icon: '',
  icon_url: null,
  message: '',
  starts_at: '2026-12-05T19:00:00Z',
  duration_minutes: 60,
  repeat_days: 56,
  until: null,
  irregular: false,
  time_basis: 'local',
  reminders: [],
  notify_discord: false,
  mention_role: false,
  mention_role_id: '',
  show_on_web: true,
  player_reminders: [],
  guide: null,
  is_active: true,
  next_start: null,
  usual_time: '20:00',
  players: 0,
  variants: [],
  history: null,
};

describe('EventEditor', () => {
  let http: HttpTestingController;

  function render(event: ManagedEvent | null, langs?: Lang[]) {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(EventEditor);
    fixture.componentRef.setInput('data', DATA);
    fixture.componentRef.setInput('event', event);
    if (langs) fixture.componentRef.setInput('langs', langs);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const names = () => [...el.querySelectorAll<HTMLInputElement>('[id^="ev-name-"].input')];
    const type = (input: HTMLInputElement, value: string) => {
      input.value = value;
      input.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    };
    const save = () => {
      el.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
      fixture.detectChanges();
    };
    /** saves and returns what was sent */
    const saved = () => {
      save();
      const req = http.expectOne((r) => r.url.startsWith('/api/events/manage/'));
      req.flush(EVENT);
      return req.request;
    };
    return { el, names, type, save, saved, title: () => el.querySelector('#editor-title')?.textContent };
  }

  afterEach(() => http.verify());

  it('KD 1035 asks for the Slovak and the Czech name', () => {
    const { el, names, type, save, saved, title } = render(EVENT);
    expect(names().map((input) => [input.id, input.value, input.required])).toEqual([
      ['ev-name-sk', 'MGE – Jazda', true],
      ['ev-name-cs', 'MGE – Jízda', false],
    ]);
    expect([...el.querySelectorAll('label[for^="ev-name-"]')].map((l) => l.textContent)).toEqual(['Názov (SK)', 'Názov (CZ)']);
    expect(el.querySelector('#ev-name-cs-hint')?.textContent).toBe('Prázdne = slovenský názov.');

    type(names()[0], ' ');
    save();
    expect(el.querySelector('#ev-name-sk-error')?.textContent).toBe('Povinné.');

    type(names()[0], 'MGE – Jazda 2 ');
    expect(title()).toBe('MGE – Jazda 2');
    const { body } = saved();
    expect([body.name_sk, body.name_cs]).toEqual(['MGE – Jazda 2', 'MGE – Jízda']);
    expect('name_en' in body).toBe(false);
  });

  it('an English website renames the English name and keeps the Slovak one', () => {
    const { el, names, type, saved, title } = render(EVENT, ['en']);
    expect(names().map((input) => [input.id, input.value, input.required])).toEqual([['ev-name-en', 'MGE – Cavalry', true]]);
    expect(el.querySelector('label[for="ev-name-en"]')?.textContent).toBe('Názov (EN)');
    expect(title()).toBe('MGE – Cavalry');
    type(names()[0], 'Cavalry MGE');
    const { method, body } = saved();
    expect(method).toBe('PATCH');
    expect([body.name_en, body.name_sk]).toEqual(['Cavalry MGE', 'MGE – Jazda']);
    expect('name_cs' in body).toBe(false);
  });

  it('an English website: the only name of an event is offered, a new event is named once', () => {
    const { names } = render({ ...EVENT, name_sk: 'Silk Road', name_cs: '', name_en: '' }, ['en']);
    expect(names()[0].value).toBe('Silk Road');
    TestBed.resetTestingModule();
    const created = render(null, ['en']);
    created.type(created.names()[0], 'Ruins');
    const { method, body } = created.saved();
    expect(method).toBe('POST');
    expect([body.name_en, body.name_sk]).toEqual(['Ruins', 'Ruins']);
  });

  it('an irregular event without a date is saved with the day the server knows as "no date"', () => {
    const silk = { ...EVENT, name_sk: 'Silk Road', irregular: true, repeat_days: 0 };
    // 20:00 in Bratislava, summer time – NOT_PLANNED in backend/kingdom/event_templates.py
    expect(render(silk).saved().body.starts_at).toBe('2026-10-01T18:00:00Z');
    TestBed.resetTestingModule();
    const dated = { ...silk, next_start: '2026-12-29T19:00:00Z' };
    expect(render(dated).saved().body.starts_at).toBe('2026-12-29T19:00:00Z');
  });
});
