import { Component, signal } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { ReminderEvent, RemindersApi } from '../../core/reminders-api';
import { cs } from '../../core/i18n/cs';
import { en } from '../../core/i18n/en';
import { sk } from '../../core/i18n/sk';
import { EVENING_BEFORE, reminderLabel, repeatLabel } from './format';
import { ReminderPicker, ownMinutes } from './reminder-picker';

const EVENT: ReminderEvent = {
  id: 7,
  name_sk: 'Ruiny',
  name_cs: '',
  icon: null,
  next_start: '2026-10-10T18:00:00Z',
  running_until: null,
  repeat_days: 7,
  duration_minutes: 60,
  irregular: false,
  offered: [60, 10],
  offsets: null,
};

@Component({
  imports: [ReminderPicker],
  template: `<p id="event-7">Ruiny</p>
    <app-reminder-picker
      [event]="event()"
      describedBy="event-7"
      (changed)="changes.push($event)"
    />`,
})
class Host {
  readonly event = signal(EVENT);
  readonly changes: (number[] | null)[] = [];
}

describe('reminder labels', () => {
  it('read naturally in both languages, days, hours and minutes combined', () => {
    const label = (minutes: number) => reminderLabel(minutes, sk.reminders);
    expect([0, 10, 60, 90, 1440, 1500, 1800, 2880, 3075, 7200].map(label)).toEqual([
      'pri začiatku',
      '10 min vopred',
      '1 h vopred',
      '1 h 30 min vopred',
      '1 deň vopred',
      '1 deň 1 h vopred',
      '1 deň 6 h vopred',
      '2 dni vopred',
      '2 dni 3 h 15 min vopred',
      '5 dní vopred',
    ]);
    expect(reminderLabel(4320, cs.reminders)).toBe('3 dny předem');
    expect(reminderLabel(1800, cs.reminders)).toBe('1 den 6 h předem');
    expect(reminderLabel(EVENING_BEFORE, sk.reminders)).toBe('deň vopred o 18:00');
    expect(reminderLabel(EVENING_BEFORE, cs.reminders)).toBe('den předem v 18:00');
    // English: whose 18:00 it is
    expect(reminderLabel(EVENING_BEFORE, en.reminders)).toBe('the day before at 18:00 CET/CEST');
    expect([0, 1, 7, 3, 10, 14, 56].map((d) => repeatLabel(d, sk.reminders))).toEqual([
      'jednorazovo',
      'denne',
      'každý týždeň',
      'každé 3 dni',
      'každých 10 dní',
      'každé 2 týždne',
      'každých 8 týždňov',
    ]);
    expect(repeatLabel(14, cs.reminders)).toBe('každé 2 týdny');
    expect(repeatLabel(56, cs.reminders)).toBe('každých 8 týdnů');
  });

  it('own time: days, hours and minutes add up, empty fields count as 0', () => {
    const own = (days: string, hours: string, minutes: string) =>
      ownMinutes({ days, hours, minutes });
    expect(own('1', '', '')).toBe(1440);
    expect(own('', '2', '')).toBe(120);
    expect(own('1', '6', '')).toBe(1800);
    expect(own('0', '2', '30')).toBe(150);
    expect(own('', '', '90')).toBe(90);
    expect(own('7', '', '')).toBe(10080);
    // nothing, 0 (offered as "pri začiatku"), more than a week, negative or not whole
    for (const bad of [
      ['', '', ''],
      ['0', '0', '0'],
      ['7', '0', '1'],
      ['8', '', ''],
      ['', '-1', ''],
      ['', '1.5', ''],
    ]) {
      expect(own(bad[0], bad[1], bad[2])).toBeNull();
    }
  });
});

describe('ReminderPicker', () => {
  let http: HttpTestingController;

  async function render(event: Partial<ReminderEvent> = {}) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', children: [] }]),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(Host);
    fixture.componentInstance.event.set({ ...EVENT, ...event });
    await fixture.whenStable();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  const chips = (el: HTMLElement) =>
    [...el.querySelectorAll('.chip')].map((c) => c.textContent?.trim());
  const flush = (offsets: number[] | null) => {
    const req = http.expectOne('/api/me/reminders/7/');
    if (offsets) req.flush({ ...EVENT, offsets });
    else req.flush(null, { status: 204, statusText: 'No Content' });
    return req.request;
  };
  /** types into the days / hours / minutes fields and submits the form (Enter) */
  const addOwn = (el: HTMLElement, ...values: string[]) => {
    el.querySelectorAll<HTMLInputElement>('.unit__input').forEach(
      (input, i) => (input.value = values[i] ?? ''),
    );
    el.querySelector('.own')!.dispatchEvent(new Event('submit'));
  };

  afterEach(() => http.verify());

  it('keeps the times another tab saved meanwhile', async () => {
    const { fixture, el } = await render({ offsets: null });
    el.querySelector<HTMLInputElement>('.switch')!.click();
    const req = http.expectOne('/api/me/reminders/7/');
    expect(req.request.body.was).toEqual([]);
    req.flush({ ...EVENT, offsets: [...req.request.body.offsets, 17] });
    await new Promise((done) => setTimeout(done));
    await fixture.whenStable();
    expect(el.querySelector('.chip__remove')?.closest('.chip')?.textContent).toContain('17');
  });

  it("the kingdom's channel: the switch says so, nobody is reminded in private", async () => {
    await render();
    const fixture = TestBed.createComponent(ReminderPicker);
    fixture.componentRef.setInput('event', EVENT);
    fixture.componentRef.setInput('saver', async () => undefined);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.toggle__text')?.textContent).toBe('Posielať do kanála');
    expect(el.querySelector('.switch')?.getAttribute('aria-label')).toMatch(/^Posielať do kanála: /);
    // one more time than a player, as in the event's editor
    fixture.componentRef.setInput('event', { ...EVENT, offsets: [1, 2, 3, 4, 5] });
    await fixture.whenStable();
    expect(el.querySelector('.own__hint')?.textContent?.trim()).toBe('');
    fixture.componentRef.setInput('event', { ...EVENT, offsets: [1, 2, 3, 4, 5, 6] });
    await fixture.whenStable();
    expect(el.querySelector('.own__hint')?.textContent?.trim()).toBe('Najviac 6 pripomienok na event.');
  });

  it('switching on picks the shortest offered time and saves it', async () => {
    const { fixture, el } = await render();
    expect(el.querySelector('.chips')).toBeNull();
    el.querySelector<HTMLInputElement>('.switch')!.click();
    const put = flush([10]);
    expect(put.method).toBe('PUT');
    expect(put.body).toMatchObject({ offsets: [10] });
    await fixture.whenStable();
    expect(chips(el)).toEqual(['10 min vopred', '1 h vopred']);
    expect(el.querySelector<HTMLInputElement>('.chip input')!.checked).toBe(true);
    expect(el.querySelector('.picker__state')?.textContent).toContain('Uložené.');
    expect(el.querySelector('.switch')?.getAttribute('aria-describedby')).toBe('event-7');
  });

  it('a game event switches on with the evening before, listed where it falls (7–8 h)', async () => {
    const { fixture, el } = await render({ offered: [180, 1440, EVENING_BEFORE] });
    el.querySelector<HTMLInputElement>('.switch')!.click();
    expect(flush([EVENING_BEFORE]).body).toMatchObject({ offsets: [EVENING_BEFORE] });
    await fixture.whenStable();
    expect(chips(el)).toEqual(['3 h vopred', 'deň vopred o 18:00', '1 deň vopred']);
    el.querySelectorAll<HTMLInputElement>('.chip input')[2].click();
    expect(flush([1440, EVENING_BEFORE]).body).toMatchObject({ offsets: [1440, EVENING_BEFORE] });
  });

  it('changes made while saving are sent afterwards, in order', async () => {
    const { fixture, el } = await render({ offsets: [10] });
    const [ten, hour] = el.querySelectorAll<HTMLInputElement>('.chip input');
    hour.click(); // [60, 10] → request 1
    ten.click(); // [60] → waits
    const first = http.expectOne('/api/me/reminders/7/');
    expect(first.request.body).toMatchObject({ offsets: [60, 10] });
    first.flush({ ...EVENT, offsets: [60, 10] });
    await fixture.whenStable();
    expect(flush([60]).body).toMatchObject({ offsets: [60] });
    await fixture.whenStable();
  });

  it('adds an own time from days, hours and minutes and refuses an invalid one', async () => {
    const { fixture, el } = await render({ offsets: [10] });
    const fields = el.querySelectorAll<HTMLInputElement>('.unit__input');
    expect([...fields].map((f) => f.closest('label')?.textContent?.trim())).toEqual([
      'dni',
      'h',
      'min',
    ]);

    addOwn(el, '8');
    await fixture.whenStable();
    expect(fields[0].getAttribute('aria-invalid')).toBe('true');
    expect(el.querySelector('.own__hint')?.textContent).toContain('1 min až 7 dní');
    addOwn(el, '', '', '');
    await fixture.whenStable();
    expect(el.querySelector('.own__hint')?.textContent).toContain('1 min až 7 dní');

    addOwn(el, '1');
    expect(flush([1440, 10]).body).toMatchObject({ offsets: [1440, 10] });
    await fixture.whenStable();
    expect([...fields].map((f) => f.value)).toEqual(['', '', '']); // cleared for the next one
    addOwn(el, '', '2');
    expect(flush([1440, 120, 10]).body).toMatchObject({ offsets: [1440, 120, 10] });
    await fixture.whenStable();
    addOwn(el, '1', '6', '');
    expect(flush([1800, 1440, 120, 10]).body).toMatchObject({ offsets: [1800, 1440, 120, 10] });
    await fixture.whenStable();
    expect(chips(el)).toEqual([
      '10 min vopred',
      '1 h vopred',
      '2 h vopred',
      '1 deň vopred',
      '1 deň 6 h vopred',
    ]);

    // own times are removed with their × (shortest first), removing the last times stops the reminders
    for (const left of [[1800, 1440, 10], [1800, 10], [10]]) {
      el.querySelector<HTMLButtonElement>('.chip__remove')!.click();
      expect(flush(left).body).toMatchObject({ offsets: left });
      await fixture.whenStable();
    }
    el.querySelector<HTMLInputElement>('.chip input')!.click();
    expect(flush(null).method).toBe('DELETE');
    await fixture.whenStable();
    expect(el.querySelector('.chips')).toBeNull();
  });

  it('a time typed in but not added is saved when the picker closes', async () => {
    const type = (el: HTMLElement, hours: string) => {
      const field = el.querySelectorAll<HTMLInputElement>('.unit__input')[1];
      field.value = hours;
      field.dispatchEvent(new Event('input'));
    };
    const { fixture, el } = await render({ offsets: [10] });
    const late: unknown[] = [];
    TestBed.inject(RemindersApi).late.subscribe((change) => late.push(change));
    type(el, '2');
    fixture.destroy();
    expect(flush([120, 10]).body).toMatchObject({ offsets: [120, 10] });
    expect(late).toEqual([{ id: expect.any(Number), offsets: [120, 10] }]);
  });

  it('a typed time does not come back once the reminder was switched off', async () => {
    const { fixture, el } = await render({ offsets: [10] });
    const field = el.querySelectorAll<HTMLInputElement>('.unit__input')[1];
    field.value = '2';
    field.dispatchEvent(new Event('input'));
    const toggle = el.querySelector<HTMLInputElement>('.switch')!;
    toggle.click();
    flush(null);
    await fixture.whenStable();
    toggle.click();
    flush([10]);
    await fixture.whenStable();
    fixture.destroy();
    TestBed.inject(HttpTestingController).verify(); // nothing more is sent
  });

  it('a removed own time hands the focus to the next one, then to the button that adds a time', async () => {
    const { fixture, el } = await render({ offsets: [1800, 1440, 10] });
    document.body.appendChild(el);
    for (const [left, next] of [[[1800, 10], '.chip__remove'], [[10], '.own__add']] as const) {
      const button = el.querySelector<HTMLButtonElement>('.chip__remove')!;
      button.focus();
      button.click();
      flush([...left]);
      await fixture.whenStable();
      expect(document.activeElement).toBe(el.querySelector(next));
    }
    el.remove();
  });

  it('at most five times', async () => {
    const { fixture, el } = await render({ offsets: [100, 90, 80, 70, 10] });
    const hour = el.querySelectorAll<HTMLInputElement>('.chip input')[1];
    expect(hour.disabled).toBe(true);
    addOwn(el, '', '', '5');
    await fixture.whenStable();
    http.expectNone('/api/me/reminders/7/');
    expect(el.querySelector<HTMLInputElement>('.unit__input')!.disabled).toBe(false); // keeps keyboard focus
    expect(el.querySelector('.own__add')?.getAttribute('aria-disabled')).toBe('true');
    expect(el.querySelector('.own__hint')?.textContent).toContain('Najviac 5');
  });

  it('shows a failed save in Czech, with the Czech name read by the switch', async () => {
    const { fixture, el } = await render({ name_cs: 'Ruiny CZ', offsets: [10] });
    await TestBed.inject(Router).navigateByUrl('/cz/account');
    await fixture.whenStable();
    expect(el.querySelector('.switch')?.getAttribute('aria-label')).toBe('Připomínat: Ruiny CZ');
    el.querySelector<HTMLInputElement>('.switch')!.click();
    http
      .expectOne('/api/me/reminders/7/')
      .flush('down', { status: 502, statusText: 'Bad Gateway' });
    await fixture.whenStable();
    expect(el.querySelector('.picker__state')?.textContent).toContain('Nepodařilo se uložit');
    expect([...el.querySelectorAll('.unit__name')].map((u) => u.textContent)).toEqual([
      'dny',
      'h',
      'min',
    ]);
  });

  it('a failed save goes back to the times the server has and tells the parent', async () => {
    const { fixture, el } = await render({ offsets: [10] });
    const [ten, hour] = el.querySelectorAll<HTMLInputElement>('.chip input');
    hour.click(); // [60, 10] is saved
    flush([60, 10]);
    await new Promise((done) => setTimeout(done));
    await fixture.whenStable();
    ten.click(); // [60] is not
    await fixture.whenStable();
    http.expectOne('/api/me/reminders/7/').flush(null, { status: 429, statusText: 'Too Many Requests' });
    await new Promise((done) => setTimeout(done));
    await fixture.whenStable();
    expect([ten.checked, hour.checked]).toEqual([true, true]);
    expect(el.querySelector('.picker__state')?.classList).toContain('is-error');
    expect(fixture.componentInstance.changes).toEqual([[60, 10], [60], [60, 10]]);
  });
});
