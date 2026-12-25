import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { ManageData, ManagedEvent } from '../../../core/events-admin-api';
import { DateDialog } from './date-dialog';

const silk = (history: ManagedEvent['history']): ManagedEvent => ({
  id: 1,
  name_sk: 'Silk Road',
  name_cs: '',
  icon: '',
  icon_url: null,
  message: '',
  starts_at: '2026-10-01T18:00:00Z',
  duration_minutes: 60,
  repeat_days: 0,
  until: null,
  irregular: true,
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
  history,
});

function render(history: ManagedEvent['history'], event: Partial<ManagedEvent> = {}) {
  TestBed.configureTestingModule({
    providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
  });
  const fixture = TestBed.createComponent(DateDialog);
  const data: ManageData = { events: [{ ...silk(history), ...event }], icons: [], guides: [], reminder_choices: [], webhook: true };
  fixture.componentRef.setInput('data', data);
  fixture.componentRef.setInput('day', '2026-11-20');
  fixture.detectChanges();
  return { fixture, el: fixture.nativeElement as HTMLElement };
}

const text = (el: Element | null) => el?.textContent?.replace(/\s+/g, ' ').trim() ?? '';

describe('DateDialog – the dates an irregular event had (Gether 7. 11. 2026)', () => {
  it('shows them, the usual gap and a guess that fills in the day and the hour', () => {
    const { fixture, el } = render({
      dates: ['2026-10-09T18:00:00Z', '2026-09-11T18:00:00Z'],
      every_days: 28,
      guess: '2026-11-06T19:00:00Z',
    });
    expect(text(el.querySelector('#date-history'))).toBe('Minulé termíny');
    expect(text(el.querySelector('.history__dates'))).toBe('9. 10. 2026 · 11. 9. 2026');
    expect(text(el.querySelector('.history__every'))).toBe('Zvyčajne každých 28 dní.');
    expect(text(el.querySelector('.history__guess span'))).toContain('Odhad ďalšieho:');
    const day = el.querySelector<HTMLInputElement>('#date-day')!;
    const time = el.querySelector<HTMLInputElement>('#date-time')!;
    expect(day.value).toBe('2026-11-20');
    el.querySelector<HTMLButtonElement>('.history__guess button')!.click();
    fixture.detectChanges();
    // in our time: 20:00 in Bratislava (UTC+1 in November)
    expect([day.value, time.value]).toEqual(['2026-11-06', '20:00']);
  });

  it('says the dates will be written down when there are none yet', () => {
    const { el } = render({ dates: [], every_days: null, guess: null });
    expect(text(el.querySelector('.history'))).toContain('Zatiaľ žiadny');
    expect(el.querySelector('.history__guess')).toBeNull();
  });

  it('a new date during the run says it takes the running one off the calendar', () => {
    const { el } = render(null, { next_start: new Date(Date.now() - 3_600_000).toISOString() });
    expect(text(el)).toContain('Práve beží (od');
  });

  it('one date: no gap, no guess', () => {
    const { el } = render({ dates: ['2026-10-09T18:00:00Z'], every_days: null, guess: null });
    expect(text(el.querySelector('.history__dates'))).toBe('9. 10. 2026');
    expect(el.querySelector('.history__every')).toBeNull();
    expect(el.querySelector('.history__guess')).toBeNull();
  });

  it('a past day or one over a year ahead is refused at once, in a sentence', () => {
    const { fixture, el } = render(null);
    const day = el.querySelector<HTMLInputElement>('#date-day')!;
    const save = (value: string) => {
      day.value = value;
      day.dispatchEvent(new Event('input'));
      fixture.detectChanges();
      el.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
      fixture.detectChanges();
      return text(el.querySelector('.error'));
    };
    expect(save('2020-01-01')).toBe('Termín musí byť v budúcnosti, najviac o rok.');
    expect(save(`${new Date().getFullYear() + 3}-01-01`)).toBe('Termín musí byť v budúcnosti, najviac o rok.');
    TestBed.inject(HttpTestingController).verify(); // nothing sent
  });

  it('a reload of the calendar keeps the picked event and the typed hour', () => {
    const data = (): ManageData => ({ events: [silk(null), { ...silk(null), id: 2, name_sk: 'Ceroli' }], icons: [], guides: [], reminder_choices: [], webhook: true });
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    const dialog = TestBed.createComponent(DateDialog);
    dialog.componentRef.setInput('data', data());
    dialog.detectChanges();
    const page = dialog.nativeElement as HTMLElement;
    const options = () => Array.from(page.querySelectorAll<HTMLInputElement>('input[name="date-event"]'));
    options()[1].click();
    dialog.detectChanges();
    const time = page.querySelector<HTMLInputElement>('#date-time')!;
    time.value = '17:30';
    time.dispatchEvent(new Event('input'));
    dialog.componentRef.setInput('data', data());
    dialog.detectChanges();
    expect([options().map((o) => o.checked), page.querySelector<HTMLInputElement>('#date-time')!.value]).toEqual([[false, true], '17:30']);
  });

  it('saves the picked day of the event, says why the server refused it and cancels a date', async () => {
    const { fixture, el } = render(null, { next_start: '2026-11-13T19:00:00Z' });
    const http = TestBed.inject(HttpTestingController);
    const dialog = el.querySelector('dialog')!;
    dialog.close = vi.fn();
    const changed = vi.fn();
    fixture.componentInstance.changed.subscribe(changed);
    const day = new Date(Date.now() + 30 * 86_400_000).toISOString().slice(0, 10);
    const input = el.querySelector<HTMLInputElement>('#date-day')!;
    input.value = day;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    const submit = () => el.querySelector('form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    const settle = async () => {
      await new Promise((resolve) => setTimeout(resolve));
      fixture.detectChanges();
    };
    submit();
    http
      .expectOne((r) => r.method === 'PUT' && r.url === '/api/events/manage/1/date/')
      .flush({ start: ['Taký event už v ten deň je.'] }, { status: 400, statusText: 'Bad Request' });
    await settle();
    expect(text(el.querySelector('.error'))).toBe('Taký event už v ten deň je.');
    expect(changed).not.toHaveBeenCalled();
    submit();
    http
      .expectOne((r) => r.method === 'PUT')
      .flush({ detail: 'moved', starts_at: '2027-01-20T19:00:00Z', next_start: '2027-01-20T19:00:00Z' }, { status: 409, statusText: 'Conflict' });
    await settle();
    expect(text(el.querySelector('.error'))).toContain('zmenil inde, teraz je');
    // the calendar loaded the other date: what was typed here stays
    const hour = el.querySelector<HTMLInputElement>('#date-time')!.value;
    const loaded = fixture.componentInstance.data();
    const elsewhere = loaded.events.map((e) => ({ ...e, starts_at: '2027-01-20T09:15:00Z', next_start: '2027-01-20T09:15:00Z' }));
    fixture.componentRef.setInput('data', { ...loaded, events: elsewhere });
    fixture.detectChanges();
    expect(el.querySelector<HTMLInputElement>('#date-time')!.value).toBe(hour);
    changed.mockClear();
    submit();
    const put = http.expectOne((r) => r.method === 'PUT' && r.url === '/api/events/manage/1/date/');
    expect(put.request.body.start.slice(0, 10)).toBe(day);
    expect(put.request.body.was).toBe('2027-01-20T19:00:00Z');
    put.flush(silk(null));
    await settle();
    expect(changed).toHaveBeenCalledTimes(1);
    el.querySelector<HTMLButtonElement>('.current .danger')!.click();
    http.expectOne((r) => r.method === 'DELETE' && r.url === '/api/events/manage/1/date/').flush(silk(null));
    await settle();
    expect(changed).toHaveBeenCalledTimes(2);
    expect(dialog.close).toHaveBeenCalledTimes(2);
  });
});
