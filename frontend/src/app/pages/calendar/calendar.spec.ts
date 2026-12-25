import { signal } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Me } from '../../core/auth';
import { EventCalendar } from '../../core/events-api';
import { ReminderSettings } from '../../core/reminders-api';
import { Scroll } from '../../core/scroll';
import { Calendar } from './calendar';

const MGE = {
  id: 2,
  name_sk: 'MGE – Jazda',
  name_cs: 'MGE – Jízda',
  icon: '/static/kingdom/events/mge.webp',
  offered: [60, 1440],
  guide: { category: 'eventy' as const, slug: 'mge', title_sk: 'Mightiest Governor', title_cs: '' },
  start: '2026-10-05T00:00:00Z',
  end: '2026-10-11T00:00:00Z',
  repeat_days: 56,
  irregular: false,
};
const SILK_ROAD = {
  id: 11,
  name_sk: 'Silk Road',
  name_cs: '',
  icon: null,
  offered: [15, 60],
  guide: null,
  start: '2026-10-13T18:00:00Z',
  end: '2026-10-13T19:00:00Z',
  repeat_days: 0,
  irregular: true,
};
const DATA: EventCalendar = {
  from: '2026-09-27',
  to: '2026-11-02',
  occurrences: [MGE, SILK_ROAD],
  // the next date first, then those without one
  irregular: [
    { ...SILK_ROAD, start: SILK_ROAD.start, end: SILK_ROAD.end },
    {
      id: 12,
      name_sk: 'Shadow Legion',
      name_cs: '',
      icon: null,
      offered: [15, 60],
      guide: null,
      start: null,
      end: null,
    },
  ],
};
const PLAYER: Me = {
  login_enabled: true,
  user: {
    discord_id: '1',
    name: 'Nelly',
    avatar_url: '',
    ingame_name: '',
    approved: true,
    terms_accepted: true,
    is_staff: false,
    is_superuser: false,
  },
};
const SETTINGS: ReminderSettings = {
  discord: false,
  discord_available: true,
  lang: 'sk',
  last_delivery: null,
  events: [
    {
      id: 11,
      name_sk: 'Silk Road',
      name_cs: '',
      icon: null,
      next_start: SILK_ROAD.start,
      running_until: null,
      repeat_days: 0,
      duration_minutes: 60,
      irregular: true,
      offered: [15, 60],
      offsets: null,
    },
  ],
};

describe('Calendar', () => {
  let fixture: ComponentFixture<Calendar>;
  let http: HttpTestingController;
  const el = () => fixture.nativeElement as HTMLElement;
  const dialog = () => el().querySelector('app-event-dialog');
  const bar = (name: string) =>
    [...el().querySelectorAll<HTMLButtonElement>('.bar')].find((b) =>
      b.textContent?.includes(name),
    )!;

  beforeEach(() => {
    // Thursday 8 October 2026 (only Date is faked – timers and promises run normally)
    vi.useFakeTimers({ now: new Date('2026-10-08T12:00:00Z'), toFake: ['Date'] });
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        // no parallax in the page header
        {
          provide: Scroll,
          useValue: { scrolled: signal(false), reducedMotion: true, onFrame: () => () => {} },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    vi.useRealTimers();
  });

  /** lets an answered request reach its resource (a microtask), then renders */
  async function settle() {
    await new Promise((resolve) => setTimeout(resolve));
    TestBed.tick();
  }

  // whenStable() would wait for the open requests, so they are answered first
  async function render(
    me: Me,
    data: EventCalendar | 'error' = DATA,
    { query = {}, range = ['2026-09-27', '2026-11-02'] }: { query?: Record<string, string>; range?: string[] } = {},
  ) {
    fixture = TestBed.createComponent(Calendar);
    for (const [name, value] of Object.entries(query)) fixture.componentRef.setInput(name, value);
    fixture.detectChanges();
    http.expectOne('/api/auth/me/').flush(me);
    await settle(); // the month is set after the first render, in the browser
    // a signed-in player's reminders are asked as soon as the player is known (not without Discord – no bot DMs)
    if (me.user && !me.user.local) http.expectOne('/api/me/reminders/').flush(SETTINGS);
    const events = http.expectOne((req) => req.url === '/api/events/');
    // the month grid in whole weeks and a day more on each side
    expect(events.request.params.get('from')).toBe(range[0]);
    expect(events.request.params.get('to')).toBe(range[1]);
    if (data === 'error') events.flush('down', { status: 502, statusText: 'Bad Gateway' });
    else events.flush(data);
    await fixture.whenStable();
  }

  async function open(button: HTMLElement) {
    button.click();
    await fixture.whenStable();
    expect(dialog()).not.toBeNull();
  }

  it('left open into a new month it moves on with today – not when another month is shown', async () => {
    const every = vi.spyOn(globalThis, 'setInterval');
    await render({ login_enabled: true, user: null });
    const at = async (iso: string) => {
      vi.setSystemTime(new Date(iso));
      for (const [tick, ms] of every.mock.calls) if (ms === 60_000) (tick as () => void)();
      await settle();
      return http.match((req) => req.url === '/api/events/').map((r) => r.request.params.get('from'));
    };
    expect(await at('2026-10-31T21:00:00Z')).toEqual([]);
    vi.setSystemTime(new Date('2026-11-01T08:00:00Z'));
    for (const [tick, ms] of every.mock.calls) if (ms === 60_000) (tick as () => void)();
    await settle();
    const november = http.expectOne((req) => req.url === '/api/events/');
    expect(november.request.params.get('from')).toBe('2026-10-25');
    // the phone is not online yet: asked again with the next minute
    november.error(new ProgressEvent('offline'));
    await settle();
    expect(await at('2026-11-01T08:01:00Z')).toEqual(['2026-10-25']);
    // October picked by hand: the next midnight leaves it alone
    (fixture.componentInstance as unknown as { month: { set(m: object): void } }).month.set({ year: 2026, month: 9 });
    await settle();
    http.match((req) => req.url === '/api/events/');
    expect(await at('2026-12-01T08:00:00Z')).toEqual([]);
    every.mockRestore();
  });

  it('back in the tab it asks again: a new date shows, a failed answer keeps the month, an open dialog is left alone', async () => {
    await render({ login_enabled: true, user: null });
    const silk = () => [...el().querySelectorAll('.strip--irregular li')].map((b) => b.textContent).join(' ');
    const back = (at: string) => {
      vi.setSystemTime(new Date(at));
      document.dispatchEvent(new Event('visibilitychange'));
      http.expectOne('/api/auth/me/').flush({ login_enabled: true, user: null });
      TestBed.tick();
    };
    const bars = el().querySelectorAll('.bar').length;
    back('2026-10-08T13:00:00Z');
    http.expectOne((req) => req.url === '/api/events/').flush('down', { status: 502, statusText: 'Bad Gateway' });
    await settle();
    expect(el().querySelectorAll('.bar').length).toBe(bars);
    back('2026-10-08T14:00:00Z');
    const moved = DATA.irregular!.map((e) => (e.name_sk === 'Silk Road' ? { ...e, start: '2026-10-16T18:00:00Z', end: '2026-10-16T19:00:00Z' } : e));
    http.expectOne((req) => req.url === '/api/events/').flush({ ...DATA, irregular: moved });
    await settle();
    expect(silk()).toContain('16. 10.');
    await open(bar(el().querySelector('.bar')!.textContent!.trim()));
    back('2026-10-08T15:00:00Z');
    http.expectNone((req) => req.url === '/api/events/');
  });

  it('a failed return keeps the reminders in the dialogs, and asks again when the signal is back', async () => {
    vi.useFakeTimers({ now: new Date('2026-10-08T12:00:00Z'), toFake: ['Date', 'setInterval'] });
    await render(PLAYER);
    vi.setSystemTime(new Date('2026-10-08T13:00:00Z'));
    document.dispatchEvent(new Event('visibilitychange'));
    TestBed.tick();
    const down = () => {
      http.expectOne((req) => req.url === '/api/events/').flush('down', { status: 502, statusText: 'Bad Gateway' });
      http.expectOne('/api/me/reminders/').flush('down', { status: 502, statusText: 'Bad Gateway' });
      http.expectOne('/api/auth/me/').flush('down', { status: 502, statusText: 'Bad Gateway' });
    };
    down();
    await settle();
    const c = fixture.componentInstance;
    c['selected'].set(SILK_ROAD);
    expect(c['remind']().kind).toBe('player');
    // saved in the dialog while the list is still down: shown when opened again
    c['changed']({ id: 11, offsets: [60] });
    expect(c['remind']()).toMatchObject({ event: { offsets: [60] } });
    c['selected'].set(null);
    await settle();
    vi.advanceTimersByTime(60_000);
    TestBed.tick();
    http.expectOne((req) => req.url === '/api/events/').flush(DATA);
    // the reminders were set by the dialog meanwhile: nothing to ask
    http.expectNone('/api/me/reminders/');
    await settle();
  });

  it('under an open dialog it stays in the old month and moves on after it closes', async () => {
    const every = vi.spyOn(globalThis, 'setInterval');
    await render({ login_enabled: true, user: null });
    await open(bar('Silk Road'));
    const page = fixture.componentInstance as unknown as { selected: { set(e: null): void } };
    const minute = async (iso: string) => {
      vi.setSystemTime(new Date(iso));
      for (const [tick, ms] of every.mock.calls) if (ms === 60_000) (tick as () => void)();
      await settle();
      return http.match((req) => req.url === '/api/events/').map((r) => r.request.params.get('from'));
    };
    expect(await minute('2026-11-01T08:00:00Z')).toEqual([]);
    page.selected.set(null);
    expect(await minute('2026-11-01T08:01:00Z')).toEqual(['2026-10-25']);
    every.mockRestore();
  });

  it('has no start time for an irregular event that runs for days', async () => {
    const mobilization = {
      ...SILK_ROAD,
      id: 13,
      name_sk: 'Alliance Mobilization',
      start: '2026-10-19T00:00:00Z',
      end: '2026-10-26T00:00:00Z',
    };
    await render(
      { login_enabled: false, user: null },
      { ...DATA, occurrences: [MGE, SILK_ROAD, mobilization] },
    );
    expect(bar('Alliance Mobilization').querySelector('.bar__time')).toBeNull();
    expect(bar('Silk Road').querySelector('.bar__time')).not.toBeNull();
  });

  it('shows the month with today, running events and the irregular ones', async () => {
    await render({ login_enabled: false, user: null });
    expect(el().querySelector('.toolbar__title')?.textContent).toContain('október 2026');
    expect(el().querySelector('.day.is-today .day__num')?.textContent?.trim()).toBe('8');
    expect(el().querySelectorAll('.bar').length).toBe(2);
    expect(bar('MGE').querySelector('.bar__live')).not.toBeNull(); // running now
    expect(bar('Silk Road').querySelector('.bar__live')).toBeNull();
    // the start time only for irregular events (recurring game events start at 00:00 UTC)
    expect(bar('Silk Road').querySelector('.bar__time')?.textContent).toBe('18:00'); // the test runs in UTC
    expect(bar('MGE').querySelector('.bar__time')).toBeNull();
    expect(el().querySelector('.strip--irregular')?.textContent).toContain('Shadow Legion');
    // phones: from today on, the running event under "Dnes"
    const days = [...el().querySelectorAll('.agenda__day')];
    expect(days.map((d) => d.querySelector('.agenda__rel')?.textContent ?? '')).toEqual([
      'Dnes',
      '',
    ]);
    expect(days[0].textContent).toContain('Prebieha');
    expect(days[0].querySelector('.row--untimed')).not.toBeNull(); // MGE
    expect(days[0].querySelector('.row__time')).toBeNull();
    expect(days[1].querySelector('.row__time')?.textContent).toContain('18:00');
  });

  it('the dialog shows the details and, with login on, a Discord login back to the same event', async () => {
    await render({ login_enabled: true, discord_login: true, user: null });
    await open(bar('MGE'));
    const text = dialog()!.textContent ?? '';
    expect(text).toContain('MGE – Jazda');
    expect(text).toContain('každých 8 týždňov');
    expect(text).toContain('Prebieha');
    expect(text).toContain('UTC 5. 10. 00:00 – 11. 10. 00:00');
    expect(dialog()!.querySelector('.guide')?.getAttribute('href')).toBe('/guides/events/mge');
    const login = dialog()!.querySelector('.remind__login');
    expect(login?.getAttribute('href')).toBe(
      '/api/auth/discord/login/?next=%2Fcalendar%3Fevent%3D2%26on%3D2026-10-08',
    );
    expect(dialog()!.querySelector('.switch')).toBeNull();
    // into the visitor's own calendar: Google prefilled with the exact UTC run, the .ics file of its first day
    const [google, ics] = dialog()!.querySelectorAll<HTMLAnchorElement>('.export a');
    const params = new URL(google.href).searchParams;
    expect(params.get('dates')).toBe('20261005T000000Z/20261011T000000Z');
    expect(params.get('text')).toBe('MGE – Jazda');
    expect(params.get('details')).toContain('/calendar?event=2&on=2026-10-08');
    expect(google.target).toBe('_blank');
    expect(ics.getAttribute('href')).toBe('/api/events/2/ics?on=2026-10-05');
    expect(ics.hasAttribute('download')).toBe(true);

    dialog()!.querySelector<HTMLButtonElement>('.modal__close')!.click();
    await fixture.whenStable();
    expect(dialog()).toBeNull();
  });

  it('a signed-in player sets the reminders right in the dialog', async () => {
    await render(PLAYER);
    await open(bar('Silk Road'));
    // the bot's messages are switched off → the warning with a link to the reminders page
    const note = dialog()!.querySelector('.remind__note');
    expect(note?.classList).toContain('is-warning');
    expect(note?.querySelector('a')?.getAttribute('href')).toBe('/reminders');

    dialog()!.querySelector<HTMLInputElement>('.switch')!.click();
    const put = http.expectOne('/api/me/reminders/11/');
    expect(put.request.body).toEqual({ offsets: [15], was: [] });
    put.flush({ ...SETTINGS.events[0], offsets: [15] });
    await fixture.whenStable();

    // closed and opened again: the choice is still there
    dialog()!.querySelector<HTMLButtonElement>('.modal__close')!.click();
    await fixture.whenStable();
    await open(bar('Silk Road'));
    expect(dialog()!.querySelector<HTMLInputElement>('.switch')!.checked).toBe(true);

    // an event that will not run again has nothing to pick
    dialog()!.querySelector<HTMLButtonElement>('.modal__close')!.click();
    await fixture.whenStable();
    await open(bar('MGE'));
    expect(dialog()!.querySelector('.switch')).toBeNull();
    expect(dialog()!.textContent).toContain('nebude opakovať');
  });

  describe('a player without Discord', () => {
    const LOCAL: Me = {
      login_enabled: true,
      discord_login: true,
      user: { ...PLAYER.user!, discord_id: null, local: true },
    };

    it('is not asked for reminders: the dialog says why and links the account to Discord', async () => {
      await render(LOCAL); // http.verify() – no request to /api/me/reminders/
      await open(bar('Silk Road'));
      const remind = dialog()!.querySelector('.remind')!;
      expect(remind.textContent).toContain('na účte bez Discordu nefungujú');
      expect(remind.querySelector('.is-error')).toBeNull();
      expect(remind.querySelector('.switch')).toBeNull();
      const link = remind.querySelector('a.remind__login');
      // linking returns to this event (v1.59.2)
      expect(link?.getAttribute('href')).toMatch(/^\/api\/auth\/discord\/login\/\?link=1&next=%2Fcalendar%3Fevent%3D\d+%26on%3D/);
      expect(link?.textContent).toContain('Prepojiť s Discordom');
    });

    it('without the Discord sign-in on the server there is nothing to link', async () => {
      await render({ ...LOCAL, discord_login: false });
      await open(bar('MGE'));
      const remind = dialog()!.querySelector('.remind')!;
      expect(remind.textContent).toContain('na účte bez Discordu nefungujú');
      expect(remind.querySelector('a')).toBeNull();
    });
  });

  it('an irregular event without a date opens too; login off = no reminders part', async () => {
    await render({ login_enabled: false, user: null });
    const pills = el().querySelectorAll<HTMLButtonElement>('.strip--irregular .pill-event');
    // every irregular event with its date: Silk Road on Tuesday evening, Shadow Legion not dated yet
    expect([...pills].map((p) => p.querySelector('.pill-event__when')?.textContent?.trim())).toEqual([
      'ut 13. 10. 18:00',
      'termín oznámime',
    ]);
    await open(pills[1]);
    expect(dialog()!.textContent).toContain('Ďalší termín oznámime.');
    expect(dialog()!.textContent).toContain('nepravidelne');
    expect(dialog()!.querySelector('.remind')).toBeNull();
    expect(dialog()!.querySelector('.export')).toBeNull();
  });

  describe('an event of every day', () => {
    // around the clock: a run ends the moment the next one starts (02:00 in Bratislava)
    const day = (n: number) => `2026-10-${String(n).padStart(2, '0')}T00:00:00Z`;
    const runs = [6, 7, 8, 9, 10].map((n) => ({ ...MGE, id: 21, name_sk: 'Denný', start: day(n), end: day(n + 1), repeat_days: 1 }));
    const data = { ...DATA, occurrences: runs, irregular: [] };

    it('opens the run going on now, not the first of the month', async () => {
      await render({ login_enabled: false, user: null }, data);
      const daily = el().querySelectorAll<HTMLButtonElement>('.strip .pill-event');
      expect(daily.length).toBe(1);
      await open(daily[0]);
      expect(dialog()?.textContent).toContain('8. 10.');
      expect(dialog()?.textContent).not.toContain('6. 10.');
    });

    it('a link to a day opens the run starting that day, not the one ending that morning', async () => {
      await render({ login_enabled: false, user: null }, data, { query: { event: '21', on: '2026-10-09' } });
      expect(dialog()?.textContent).toContain('9. 10.');
      expect(dialog()?.textContent).not.toContain('8. 10.');
    });
  });

  it('a link with ?event= and ?on= opens that month and the run on that day, and keeps both while it is open', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    // MGE again in November: the link from the home page names the day of the run
    const november = { ...MGE, start: '2026-11-30T00:00:00Z', end: '2026-12-06T00:00:00Z' };
    await render(
      { login_enabled: false, user: null },
      { ...DATA, from: '2026-10-25', to: '2026-12-07', occurrences: [november], irregular: [] },
      { query: { event: '2', on: '2026-11-30' }, range: ['2026-10-25', '2026-12-07'] },
    );
    expect(el().querySelector('.toolbar__title')?.textContent).toContain('november 2026');
    expect(dialog()?.textContent).toContain('30. 11.');
    // the address already names this run (the language switch carries it over)
    expect(navigate).not.toHaveBeenCalled();

    // closed: the query goes, replaced in the history
    dialog()!.querySelector<HTMLButtonElement>('.modal__close')!.click();
    await fixture.whenStable();
    expect(dialog()).toBeNull();
    expect(navigate).toHaveBeenCalledExactlyOnceWith([], {
      queryParams: { event: null, on: null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  });

  it('a bad ?on= is ignored: the current month, and the event still opens (with its own day in the address)', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    await render({ login_enabled: false, user: null }, DATA, { query: { event: '11', on: '2026-02-30' } });
    expect(el().querySelector('.toolbar__title')?.textContent).toContain('október 2026');
    expect(dialog()?.textContent).toContain('Silk Road');
    expect(navigate.mock.calls).toHaveLength(1);
    expect(navigate.mock.calls[0][1]?.queryParams).toEqual({ event: 11, on: '2026-10-13' });
  });

  it('an unknown event in the link opens nothing and drops the query', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    await render({ login_enabled: false, user: null }, DATA, { query: { event: '99', on: '2026-10-13' } });
    expect(dialog()).toBeNull();
    expect(navigate.mock.calls[0][1]?.queryParams).toEqual({ event: null, on: null });
  });

  it('the open dialog is in the address, and its own query never opens it again', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    // the router hands the written query back to the inputs
    navigate.mockImplementation(async (_commands, extras) => {
      const { event, on } = extras!.queryParams as { event: number | null; on: string | null };
      fixture.componentRef.setInput('event', event === null ? undefined : String(event));
      fixture.componentRef.setInput('on', on ?? undefined);
      return true;
    });
    await render({ login_enabled: false, user: null });
    await open(bar('MGE'));
    // running since Monday: today, so the link opens the dialog while the run lasts
    expect(navigate).toHaveBeenCalledExactlyOnceWith([], {
      queryParams: { event: 2, on: '2026-10-08' },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
    await fixture.whenStable();
    expect(dialog()?.textContent).toContain('MGE – Jazda');

    // another event: its own query
    dialog()!.querySelector<HTMLButtonElement>('.modal__close')!.click();
    await fixture.whenStable();
    expect(navigate.mock.lastCall![1]?.queryParams).toEqual({ event: null, on: null });
    await open(el().querySelectorAll<HTMLButtonElement>('.strip--irregular .pill-event')[1]);
    expect(navigate.mock.lastCall![1]?.queryParams).toEqual({ event: 12, on: null });

    // closed: the query goes and nothing opens again, not even when the calendar loads anew (another month)
    dialog()!.querySelector<HTMLButtonElement>('.modal__close')!.click();
    await fixture.whenStable();
    el().querySelector<HTMLButtonElement>('.toolbar__controls .round-btn:last-child')!.click();
    TestBed.tick();
    http.expectOne((req) => req.url === '/api/events/').flush(DATA);
    await settle();
    await fixture.whenStable();
    expect(dialog()).toBeNull();
    expect(navigate).toHaveBeenCalledTimes(4);
  });

  it('the dialog closes when the query goes away (the Kalendár link in the menu)', async () => {
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    await render({ login_enabled: false, user: null }, DATA, { query: { event: '11', on: '2026-10-13' } });
    expect(dialog()?.textContent).toContain('Silk Road');
    fixture.componentRef.setInput('event', undefined);
    fixture.componentRef.setInput('on', undefined);
    await fixture.whenStable();
    expect(dialog()).toBeNull();
  });

  it('a link followed on the calendar itself (the header search) opens the month of its run', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    await render({ login_enabled: false, user: null });
    el().querySelector<HTMLButtonElement>('.toolbar__controls .round-btn:last-child')!.click();
    TestBed.tick();
    http.expectOne((req) => req.url === '/api/events/').flush({ ...DATA, occurrences: [], irregular: [] });
    await settle();
    await fixture.whenStable();
    expect(el().querySelector('.toolbar__title')?.textContent).toContain('november 2026');

    fixture.componentRef.setInput('event', '2');
    fixture.componentRef.setInput('on', '2026-10-08');
    await settle();
    const events = http.expectOne((req) => req.url === '/api/events/');
    expect(events.request.params.get('from')).toBe('2026-09-27');
    events.flush(DATA);
    await settle();
    await fixture.whenStable();
    expect(el().querySelector('.toolbar__title')?.textContent).toContain('október 2026');
    expect(dialog()?.textContent).toContain('MGE – Jazda');
    // the address already names this run
    expect(navigate).not.toHaveBeenCalled();
  });

  it('says when the month has no events', async () => {
    await render(
      { login_enabled: false, user: null },
      { ...DATA, occurrences: [], irregular: [] },
    );
    expect(el().querySelector('.state')?.textContent).toContain(
      'Zatiaľ nie sú naplánované žiadne eventy.',
    );
    expect(el().querySelector('.strip')).toBeNull();
  });

  it('a failed API shows a short note instead of the grid', async () => {
    await render({ login_enabled: false, user: null }, 'error');
    expect(el().querySelector('.state')?.textContent).toContain('Kalendár sa nepodarilo načítať');
    expect(el().querySelector('.month')).toBeNull();
  });

  it('a superuser gets "+" on today and the days after it, players do not', async () => {
    fixture = TestBed.createComponent(Calendar);
    fixture.detectChanges();
    http
      .expectOne('/api/auth/me/')
      .flush({ ...PLAYER, user: { ...PLAYER.user!, is_superuser: true } });
    await settle();
    http.expectOne('/api/me/reminders/').flush(SETTINGS);
    http
      .expectOne('/api/events/manage/')
      .flush({ events: [], icons: [], guides: [], reminder_choices: [60], webhook: false });
    http.expectOne((req) => req.url === '/api/events/').flush(DATA);
    await fixture.whenStable();
    const adds = [...el().querySelectorAll<HTMLButtonElement>('.day__add')];
    // 8 – 31 October and Sunday 1 November
    expect(adds.length).toBe(25);
    expect(adds[0].getAttribute('aria-label')).toBe('Pridať event – štvrtok 8. októbra');
  });

  describe('the type of a 20 GH run', () => {
    const TRAINING_DAY = {
      name_sk: 'Training Day',
      name_cs: '',
      icon: '/static/kingdom/events/training-day.webp',
      max_reward_sk: '8 100 minút speedov na tréning jednotiek',
      max_reward_cs: '8 100 minut speedů na trénink jednotek',
    };
    const GH = {
      id: 13,
      name_sk: '20 GH',
      name_cs: '',
      icon: '/static/kingdom/events/gold-head.webp',
      offered: [60],
      guide: null,
      start: '2026-10-16T00:00:00Z',
      end: '2026-10-18T00:00:00Z',
      repeat_days: 14,
      irregular: false,
    };
    const typed = (variant: typeof TRAINING_DAY | null): EventCalendar => ({
      ...DATA,
      occurrences: [{ ...GH, icon: variant?.icon ?? GH.icon, variant }],
      irregular: [],
    });

    it('players see the type and what the top reward takes', async () => {
      await render({ login_enabled: false, user: null }, typed(TRAINING_DAY));
      expect(bar('20 GH').querySelector('img')?.getAttribute('src')).toBe(TRAINING_DAY.icon);
      await open(bar('20 GH'));
      const variant = dialog()!.querySelector('.variant')!;
      expect(variant.textContent).toContain('Training Day');
      expect(variant.textContent).toContain('Max. odmena');
      expect(variant.textContent).toContain('8 100 minút speedov na tréning jednotiek');
      expect(dialog()!.querySelector('select')).toBeNull();
    });

    it('a run without a type shows nothing about it', async () => {
      await render({ login_enabled: false, user: null }, typed(null));
      await open(bar('20 GH'));
      expect(dialog()!.querySelector('.variant')).toBeNull();
    });

    it('a superuser picks the type of the run in the dialog', async () => {
      const managed = { id: 13, icon_url: GH.icon, variants: [{ id: 5, ...TRAINING_DAY }] };
      const manage = { events: [managed], icons: [], guides: [], reminder_choices: [60], webhook: false };
      fixture = TestBed.createComponent(Calendar);
      // opened from its link: the address keeps standing for the dialog while the calendar loads again
      fixture.componentRef.setInput('event', '13');
      fixture.componentRef.setInput('on', '2026-10-16');
      fixture.detectChanges();
      http
        .expectOne('/api/auth/me/')
        .flush({ ...PLAYER, user: { ...PLAYER.user!, is_superuser: true } });
      await settle();
      http.expectOne('/api/me/reminders/').flush(SETTINGS);
      http.expectOne('/api/events/manage/').flush(manage);
      http.expectOne((req) => req.url === '/api/events/').flush(typed(null));
      // the dialog asks for the superadmin's notes to the event (Gether 12. 11. 2026)
      await settle();
      http.expectOne('/api/events/manage/13/notes/').flush({ notes: [] });
      await fixture.whenStable();
      expect(dialog()).not.toBeNull();
      expect(dialog()!.querySelector('app-event-notes .notes__empty')).not.toBeNull();
      // selecting the note's text with a drag that ends next to the dialog, or a click there, never drops the note
      const box = dialog()!.querySelector('dialog')!;
      const field = box.querySelector<HTMLTextAreaElement>('app-event-notes textarea')!;
      const press = async (from: Element) => {
        from.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
        box.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        await fixture.whenStable();
      };
      await press(field);
      expect(dialog()).not.toBeNull();
      const write = async (value: string) => {
        field.value = value;
        field.dispatchEvent(new Event('input'));
        await fixture.whenStable();
      };
      await write('1. Gether');
      await press(box);
      expect(dialog()).not.toBeNull();
      await write('');
      expect(dialog()!.querySelector('.variant')).toBeNull();

      const select = dialog()!.querySelector<HTMLSelectElement>('.manage__variant select')!;
      select.value = '5';
      select.dispatchEvent(new Event('change'));
      const put = http.expectOne('/api/events/manage/13/run/');
      expect(put.request.method).toBe('PUT');
      expect(put.request.body).toEqual({ start: '2026-10-16T00:00:00Z', variant: 5 });
      put.flush({ start: GH.start, variant: 5 });
      await settle();
      // the calendar, the list and the reminders load again; the dialog shows the type at once
      http.expectOne('/api/events/manage/').flush(manage);
      http.expectOne('/api/me/reminders/').flush(SETTINGS);
      http.expectOne((req) => req.url === '/api/events/').flush(typed(TRAINING_DAY));
      await fixture.whenStable();
      expect(dialog()!.querySelector('.variant')?.textContent).toContain('Training Day');
      expect(dialog()!.querySelector('.event-pic img')?.getAttribute('src')).toBe(TRAINING_DAY.icon);

      select.value = '';
      select.dispatchEvent(new Event('change'));
      const clear = http.expectOne('/api/events/manage/13/run/');
      expect(clear.request.method).toBe('DELETE');
      expect(clear.request.body).toEqual({ start: '2026-10-16T00:00:00Z' });
      clear.flush({ start: GH.start, variant: null });
      await settle();
      http.expectOne('/api/events/manage/').flush(manage);
      http.expectOne('/api/me/reminders/').flush(SETTINGS);
      http.expectOne((req) => req.url === '/api/events/').flush(typed(null));
      await fixture.whenStable();
      expect(dialog()!.querySelector('.variant')).toBeNull();
      expect(dialog()!.querySelector('.event-pic img')?.getAttribute('src')).toBe(GH.icon);
      // nothing unsaved: a click next to the dialog closes it
      await press(box);
      expect(dialog()).toBeNull();
    });
  });

  it('a player sees no "+" and the event management is not asked for', async () => {
    await render(PLAYER);
    expect(el().querySelector('.day__add')).toBeNull();
    expect(el().querySelector('app-events-panel')).toBeNull();
  });

  describe('"Kopírovať odkaz na event" in the dialog', () => {
    const share = () => dialog()!.querySelector<HTMLElement>('.share')!;

    afterEach(() => vi.unstubAllGlobals());

    it('copies the link to the run in the page language, without a hash', async () => {
      const writeText = vi.fn().mockResolvedValue(undefined);
      vi.stubGlobal('navigator', { clipboard: { writeText } });
      await render({ login_enabled: false, user: null });
      await open(bar('MGE'));
      const button = share().querySelector<HTMLButtonElement>('button')!;
      expect(button.textContent).toContain('Kopírovať odkaz na event');
      expect(share().querySelector('[role="status"]')?.textContent?.trim()).toBe('');

      button.click();
      // running since Monday: today's day, so the link opens the dialog while the run lasts
      expect(writeText).toHaveBeenCalledWith(`${location.origin}/calendar?event=2&on=2026-10-08`);
      await fixture.whenStable();
      expect(share().querySelector('[role="status"]')?.textContent).toContain('Odkaz skopírovaný');
      expect(share().querySelector('.share__manual')).toBeNull();
    });

    it('an irregular event without a date is linked by its id only', async () => {
      const writeText = vi.fn().mockResolvedValue(undefined);
      vi.stubGlobal('navigator', { clipboard: { writeText } });
      await render({ login_enabled: false, user: null });
      await open(el().querySelectorAll<HTMLButtonElement>('.strip--irregular .pill-event')[1]);
      share().querySelector<HTMLButtonElement>('button')!.click();
      expect(writeText).toHaveBeenCalledWith(`${location.origin}/calendar?event=12`);
    });

    it('the Czech page copies the Czech address', async () => {
      const router = TestBed.inject(Router);
      router.resetConfig([{ path: '**', children: [] }]);
      await router.navigateByUrl('/cz/calendar');
      const writeText = vi.fn().mockResolvedValue(undefined);
      vi.stubGlobal('navigator', { clipboard: { writeText } });
      await render({ login_enabled: false, user: null });
      await open(bar('Silk Road'));
      const button = share().querySelector<HTMLButtonElement>('button')!;
      expect(button.textContent).toContain('Kopírovat odkaz na event');
      button.click();
      expect(writeText).toHaveBeenCalledWith(`${location.origin}/cz/calendar?event=11&on=2026-10-13`);
      await fixture.whenStable();
      expect(share().querySelector('[role="status"]')?.textContent).toContain('Odkaz zkopírován');
    });

    it('without clipboard and share sheet the address to copy by hand stays inside the dialog', async () => {
      vi.stubGlobal('navigator', {});
      await render({ login_enabled: false, user: null });
      await open(bar('Silk Road'));
      share().querySelector<HTMLButtonElement>('button')!.click();
      await fixture.whenStable();
      const input = dialog()!.querySelector<HTMLInputElement>('dialog .share__manual input');
      expect(input?.value).toBe(`${location.origin}/calendar?event=11&on=2026-10-13`);
      expect(input?.readOnly).toBe(true);
      expect(input?.tabIndex).toBe(0);
    });
  });

  describe('"Odber kalendára"', () => {
    const section = () => el().querySelector<HTMLElement>('.subscribe')!;
    const feed = (lang: string) => `${location.origin}/api/calendar.ics?lang=${lang}`;

    afterEach(() => vi.unstubAllGlobals());

    it('subscribes through webcal:// and copies the https address', async () => {
      const writeText = vi.fn().mockResolvedValue(undefined);
      vi.stubGlobal('navigator', { clipboard: { writeText } });
      await render({ login_enabled: false, user: null });
      expect(section().querySelector('h2')?.textContent).toContain('Odber kalendára');
      const [add, copy] = section().querySelectorAll<HTMLElement>('.pill-btn');
      expect(add.textContent).toContain('Pridať do kalendára');
      expect(add.getAttribute('href')).toBe(`webcal://${location.host}/api/calendar.ics?lang=sk`);
      expect(copy.textContent).toContain('Kopírovať odkaz');

      copy.click();
      expect(writeText).toHaveBeenCalledWith(feed('sk'));
      await fixture.whenStable();
      expect(section().querySelector('[role="status"]')?.textContent).toContain('Odkaz skopírovaný');
      expect(section().querySelector('.subscribe__manual')).toBeNull();
    });

    it('shows the address to copy by hand without clipboard and share sheet', async () => {
      vi.stubGlobal('navigator', {});
      await render({ login_enabled: false, user: null });
      section().querySelector<HTMLButtonElement>('button')!.click();
      await fixture.whenStable();
      const input = section().querySelector<HTMLInputElement>('.subscribe__manual input');
      expect(input?.value).toBe(feed('sk'));
      expect(input?.readOnly).toBe(true);
    });

    it('stays when the calendar fails to load', async () => {
      await render({ login_enabled: false, user: null }, 'error');
      expect(section()).not.toBeNull();
    });

    it('the Czech page subscribes to the Czech feed', async () => {
      const router = TestBed.inject(Router);
      router.resetConfig([{ path: '**', children: [] }]);
      await router.navigateByUrl('/cz/calendar');
      const writeText = vi.fn().mockResolvedValue(undefined);
      vi.stubGlobal('navigator', { clipboard: { writeText } });
      await render({ login_enabled: false, user: null });
      expect(section().querySelector('h2')?.textContent).toContain('Odběr kalendáře');
      expect(section().querySelector('a')?.getAttribute('href')).toBe(
        `webcal://${location.host}/api/calendar.ics?lang=cs`,
      );
      section().querySelector<HTMLButtonElement>('button')!.click();
      expect(writeText).toHaveBeenCalledWith(feed('cs'));
    });
  });
});
