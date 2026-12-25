import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ManageData, ManagedEvent } from '../../../core/events-admin-api';
import { Lang } from '../../../core/i18n/langs';
import { sk } from '../../../core/i18n/sk';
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
  let fixture: ComponentFixture<EventEditor>;

  function render(event: ManagedEvent | null, langs?: Lang[]) {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(EventEditor);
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
    return { el, fixture, names, type, save, saved, title: () => el.querySelector('#editor-title')?.textContent };
  }

  afterEach(() => http.verify());

  it('KD 1035 asks for the Slovak and the Czech name', async () => {
    const { el, fixture, names, type, save, saved, title } = render(EVENT);
    expect(names().map((input) => [input.id, input.value, input.required])).toEqual([
      ['ev-name-sk', 'MGE – Jazda', true],
      ['ev-name-cs', 'MGE – Jízda', false],
    ]);
    expect([...el.querySelectorAll('label[for^="ev-name-"]')].map((l) => l.textContent)).toEqual(['Názov (SK)', 'Názov (CZ)']);
    expect(el.querySelector('#ev-name-cs-hint')?.textContent).toBe('Prázdne = slovenský názov.');

    type(names()[0], ' ');
    save();
    expect(el.querySelector('#ev-name-sk-error')?.textContent).toBe('Povinné.');
    await fixture.whenStable();
    expect(document.activeElement).toBe(names()[0]); // far above the button

    type(names()[0], 'MGE – Jazda 2 ');
    expect(title()).toBe('MGE – Jazda 2');
    const { body } = saved();
    // only what was changed: the channel or the date may be newer on the server than in this page
    expect(body).toEqual({ name_sk: 'MGE – Jazda 2' });
  });

  it('an English website renames the English name and keeps the Slovak one', () => {
    const { el, names, type, saved, title } = render(EVENT, ['en']);
    expect(names().map((input) => [input.id, input.value, input.required])).toEqual([['ev-name-en', 'MGE – Cavalry', true]]);
    expect(el.querySelector('label[for="ev-name-en"]')?.textContent).toBe('Názov (EN)');
    expect(title()).toBe('MGE – Cavalry');
    type(names()[0], 'Cavalry MGE');
    const { method, body } = saved();
    expect(method).toBe('PATCH');
    expect(body).toEqual({ name_en: 'Cavalry MGE' });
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
    const dated = { ...silk, starts_at: '2026-12-29T19:00:00Z', next_start: '2026-12-29T19:00:00Z' };
    const editor = render(dated);
    editor.type(editor.el.querySelector<HTMLInputElement>('input[type="date"]')!, '');
    // 20:00 in Bratislava, summer time – NOT_PLANNED in backend/kingdom/event_templates.py
    expect(editor.saved().body).toMatchObject({ starts_at: '2026-10-01T18:00:00Z' });
    TestBed.resetTestingModule();
    // nothing touched, nothing sent – neither for a date that has passed
    expect(render(silk).saved().body).toEqual({});
    TestBed.resetTestingModule();
    const moved = render(dated);
    moved.type(moved.el.querySelector<HTMLInputElement>('input[type="time"]')!, '21:00');
    expect(moved.saved().body).toMatchObject({ starts_at: '2026-12-29T20:00:00Z' });
  });

  it('Esc drops changes only when the superadmin agrees; an untouched form closes at once', () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const { el, names, type } = render(EVENT);
    const stays = () => !el.querySelector('dialog')!.dispatchEvent(new Event('cancel', { cancelable: true }));
    expect(stays()).toBe(false);
    expect(confirm).not.toHaveBeenCalled();
    const closing = () => !dispatchEvent(new Event('beforeunload', { cancelable: true }));
    TestBed.tick();
    expect(closing()).toBe(false);
    type(names()[0], 'MGE 2');
    TestBed.tick();
    expect(closing()).toBe(true); // the browser tab too
    expect(stays()).toBe(true);
    expect(confirm).toHaveBeenCalledWith('Máš tu neuložené zmeny. Zahodiť ich?');
    confirm.mockReturnValue(true);
    expect(stays()).toBe(false);
    confirm.mockRestore();
  });

  it('an event deleted in another tab is gone here too', async () => {
    const { el } = render(EVENT);
    // jsdom has no close(); whether another spec added one depends on the order they run in
    const dialog = el.querySelector('dialog')!;
    dialog.close = () => dialog.removeAttribute('open');
    const remove = () => el.querySelector<HTMLButtonElement>('.danger')!.click();
    remove();
    remove();
    http.expectOne((r) => r.method === 'DELETE').flush(null, { status: 404, statusText: '' });
    await vi.waitFor(() => expect(dialog.hasAttribute('open')).toBe(false));
    expect(el.querySelector('[role="alert"], .is-error')).toBeNull();
  });

  it('every switch, chip and choice of a new event reaches the server', async () => {
    const { el, names, type, save } = render(null);
    const dialog = el.querySelector('dialog')!;
    dialog.close = () => dialog.removeAttribute('open');
    const changed = vi.fn();
    fixture.componentInstance.changed.subscribe(changed);
    const press = (text: string) => {
      [...el.querySelectorAll('button')].find((b) => b.textContent?.trim() === text)!.click();
      fixture.detectChanges();
    };
    const toggle = (label: string) => {
      const found = [...el.querySelectorAll('.inline-switch, .chip')].find((l) => l.textContent?.trim() === label)!;
      found.querySelector('input')!.click();
      fixture.detectChanges();
    };
    const before = { web: fixture.componentInstance['web'](), active: fixture.componentInstance['active'](), mention: fixture.componentInstance['mention']() };
    type(names()[0], 'Ruiny');
    press(sk.eventAdmin.kinds.repeat);
    type(el.querySelector<HTMLInputElement>('#ev-every')!, '14');
    type(el.querySelector<HTMLInputElement>('.start__date')!, '2026-12-29');
    type(el.querySelector<HTMLInputElement>('.start__time')!, '20:00');
    el.querySelector<HTMLInputElement>('[aria-labelledby="ev-discord"].switch')!.click();
    fixture.detectChanges();
    const chips = () => [...el.querySelectorAll<HTMLInputElement>('.box .chip input')];
    const wasOn = chips()[0].checked;
    chips()[0].click();
    toggle(sk.eventAdmin.mention);
    toggle(sk.eventAdmin.web);
    toggle(sk.eventAdmin.active);
    save();
    // refused: the server's reason stands at its field and nothing is reported as saved
    const refused = http.expectOne('/api/events/manage/');
    refused.flush({ repeat_days: ['Príliš často.'] }, { status: 400, statusText: 'Bad Request' });
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect([...el.querySelectorAll('.field__error')].map((e) => e.textContent?.trim())).toEqual(['Príliš často.']);
    });
    expect(changed).not.toHaveBeenCalled();
    save();
    const req = http.expectOne('/api/events/manage/');
    const { body } = req.request;
    expect(body).toMatchObject({
      ...{ name_sk: 'Ruiny', repeat_days: 14, irregular: false, notify_discord: true },
      ...{ mention_role: !before.mention, show_on_web: !before.web, is_active: !before.active },
    });
    expect(body.reminders.includes(60)).toBe(!wasOn);
    req.flush(EVENT);
    await vi.waitFor(() => expect(changed).toHaveBeenCalledOnce()); // the calendar loads again
  });
});
