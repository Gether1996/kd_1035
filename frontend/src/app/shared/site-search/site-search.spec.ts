import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, TestRequest, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Auth } from '../../core/auth';
import { SiteSearch } from './site-search';

const GUIDES = [
  {
    slug: 'karuak',
    category: 'eventy',
    title_sk: 'Karuak Ceremony (návod)',
    title_cs: 'Karuak Ceremony – český návod',
    excerpt_sk: 'Ako získať čo najviac bodov.',
    excerpt_cs: 'Jak získat co nejvíc bodů.',
  },
  { slug: 'vybava-pechota', category: 'vybava', title_sk: 'Výbava pre pechotu', title_cs: '', excerpt_sk: 'Sety a ikony.' },
  // more matches than one group shows
  ...Array.from({ length: 8 }, (_, i) => ({
    slug: `tip-${i}`,
    category: 'tipy',
    title_sk: `Tip na rally ${i}`,
    title_cs: `Tip na rally ${i}`,
  })),
];

const COMMANDERS = [{ name: 'Attila', entries: [{ category: 'commanderi', slug: 'pary-jazda' }] }, { name: 'Sun Tzu' }, { name: 'Cú Chulainn' }];

const EVENTS = {
  occurrences: [
    { id: 5, name_sk: 'Karuak Ceremony', name_cs: 'Karuakův obřad', start: '2026-11-10T00:00:00Z', end: '2026-11-16T00:00:00Z' },
    // the same event again (its next occurrence) – one hit
    { id: 5, name_sk: 'Karuak Ceremony', name_cs: 'Karuakův obřad', start: '2027-01-05T00:00:00Z', end: '2027-01-11T00:00:00Z' },
  ],
  irregular: [{ id: 9, name_sk: 'Silk Road', name_cs: '', start: null, end: null }],
};

const text = (el: Element | null) => el?.textContent?.replace(/\s+/g, ' ').trim() ?? '';

describe('SiteSearch (the header search)', () => {
  let http: HttpTestingController;
  /** who is signed in */
  const user = signal<object | null>(null);

  beforeEach(() => {
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
    HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
      this.removeAttribute('open');
      this.dispatchEvent(new Event('close'));
    };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: '**', children: [] }]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: Auth, useValue: { user, canEvaluate: () => !!(user() as { is_superuser?: boolean } | null)?.is_superuser } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    // an approved player; the tools and the commanders (the pair finder) are found by them only
    user.set({ approved: true });
  });

  afterEach(() => http.verify());

  /** opens the search at `url`; `fail` lists the API sources that answer with an error */
  async function open(url = '/', fail: string[] = [], events: object = EVENTS, later: object = { occurrences: [], irregular: [] }) {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    const fixture = TestBed.createComponent(SiteSearch);
    let closed = 0;
    fixture.componentInstance.closed.subscribe(() => closed++);
    fixture.detectChanges();
    await fixture.whenStable();
    const answer = (path: string, body: object) => {
      const req = http.expectOne(path);
      if (fail.includes(path)) req.flush(null, { status: 500, statusText: 'Error' });
      else req.flush(body);
    };
    answer('/api/guides/', GUIDES);
    answer('/api/commanders/', COMMANDERS);
    // two windows of days, asked after their helpers were imported
    const windows: TestRequest[] = [];
    for (let i = 0; i < 200 && windows.length < 2; i++) {
      windows.push(...http.match((req) => req.url === '/api/events/'));
      if (windows.length < 2) await new Promise((resolve) => setTimeout(resolve, 5));
    }
    expect(windows.length).toBe(2);
    windows.forEach((req, i) => {
      if (fail.includes('/api/events/')) req.flush(null, { status: 500, statusText: 'Error' });
      else req.flush(i ? later : events);
    });
    // the glossary and the helpers are dynamic imports – wait until every source answered (a slow machine needs more)
    const loading = () => (fixture.componentInstance as unknown as { loading(): boolean }).loading();
    for (let i = 0; i < 200 && loading(); i++) await new Promise((resolve) => setTimeout(resolve, 5));
    expect(loading()).toBe(false);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const type = async (value: string) => {
      const input = el.querySelector<HTMLInputElement>('input')!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
      fixture.detectChanges();
      await fixture.whenStable();
    };
    const groups = () =>
      [...el.querySelectorAll('.search__group')].map((g) => ({
        title: text(g.querySelector('.search__group-title')),
        hits: [...g.querySelectorAll<HTMLAnchorElement>('a.search__hit')].map((a) => [
          text(a.querySelector('.search__hit-title')),
          a.getAttribute('href'),
        ]),
      }));
    return { fixture, el, type, groups, closed: () => closed, windows };
  }

  it('opens as a modal dialog with a hint until two characters are typed', async () => {
    const { el, type, groups } = await open();
    const dialog = el.querySelector('dialog')!;
    expect(dialog.hasAttribute('open')).toBe(true);
    expect(dialog.getAttribute('aria-labelledby')).toBe('site-search-title');
    expect(text(el.querySelector('#site-search-title'))).toBe('Hľadať na webe');
    const status = el.querySelector('#site-search-status')!;
    expect(status.getAttribute('role')).toBe('status');
    expect(el.querySelector('input')!.getAttribute('aria-describedby')).toBe('site-search-status');
    expect(text(status)).toBe('Napíš aspoň dva znaky. Šípkami sa pohybuješ vo výsledkoch.');
    await type('m');
    expect(groups()).toEqual([]);
    expect(text(status)).toContain('aspoň dva znaky');
  });

  it('finds pages, guides, glossary terms and events without diacritics, each with its link', async () => {
    const { type, groups } = await open();
    await type('KARUAK');
    expect(groups()).toEqual([
      { title: 'Návody', hits: [['Karuak Ceremony (návod)', '/guides/events/karuak']] },
      { title: 'Eventy', hits: [['Karuak Ceremony', expect.stringMatching(/^\/calendar\?event=5(&on=\d{4}-\d{2}-\d{2})?$/)]] },
    ]);

    await type('vybava pre');
    expect(groups()).toEqual([{ title: 'Návody', hits: [['Výbava pre pechotu', '/guides/equipment/vybava-pechota']] }]);

    await type('kalendar');
    expect(groups()[0]).toEqual({ title: 'Stránky', hits: [['Kalendár', '/calendar']] });

    // the glossary searches its explanations too ("Kráľovstvo – herný server…")
    await type('kralovstvo');
    const glossary = groups().find((g) => g.title === 'Slovník pojmov');
    expect(glossary?.hits).toContainEqual(['KD', '/glossary#kd']);
  });

  it('finds the pages of the account menu for those who have them there', async () => {
    const { type, groups } = await open();
    const found = async (query: string) => {
      await type(query);
      return groups().find((g) => g.title === 'Stránky')?.hits.map((h) => h[1]) ?? [];
    };
    expect(await found('marche')).toContain('/marches');
    expect(await found('priestupky')).toContain('/violations');
    expect(await found('vyhodnocovanie')).toEqual([]);
    expect(await found('dizajn')).toEqual([]);
    user.set({ approved: true, is_superuser: true });
    expect(await found('dizajn')).toContain('/design');
    expect(await found('vyhodnocovanie')).toContain('/evaluation');
    user.set(null);
    expect(await found('marche')).toEqual([]);
  });

  it('finds the sections by what players call them: migration, leadership, Discord', async () => {
    const { type, groups } = await open();
    const pages = () => groups().find((g) => g.title === 'Stránky')?.hits;
    await type('migracia');
    expect(pages()).toEqual([
      ['Migrácia do KD 1035', '/about#migration'],
      ['Kalkulačka migrácie', '/tools/migration'],
    ]);
    await type('pasy');
    expect(pages()?.[0][1]).toBe('/tools/migration');
    await type('crystal tech');
    expect(pages()?.[0][1]).toBe('/tools/crystal-tech');
    await type('vedenie');
    expect(pages()).toEqual([['Aliancia', '/#alliance']]);
    await type('discord');
    expect(pages()).toEqual([['Komunita', '/#community']]);
  });

  it.each([
    [null, []],
    [{ approved: false }, []],
    [{ approved: true }, ['/tools', '/tools/skins']],
    [{ approved: false, is_superuser: true }, ['/tools', '/tools/skins']],
  ])('the tools are found only by approved players and the superadmin: %o', async (who, found) => {
    user.set(who);
    const { type, groups } = await open();
    const links = () => (groups().find((g) => g.title === 'Stránky')?.hits ?? []).map(([, link]) => link);
    await type('nastroje');
    const list = links();
    await type('zenith skin');
    expect([...list, ...links()]).toEqual(found);
  });

  it('opened before it is known who is signed in, the search finds the tools and commanders once it is', async () => {
    user.set(null);
    const { type, groups, fixture } = await open();
    await type('attila');
    // a visitor: the guide with the pair instead of the tool; a commander of no guide is not found
    expect(groups().find((g) => g.title === 'Commanderi')?.hits).toEqual([['Attila', '/guides/commanders/pary-jazda']]);
    await type('sun tzu');
    expect(groups().some((g) => g.title === 'Commanderi')).toBe(false);
    await type('attila');
    user.set({ approved: true });
    await fixture.whenStable();
    expect(groups().find((g) => g.title === 'Commanderi')?.hits).toEqual([['Attila', '/tools/pair-finder?commander=attila']]);
  });

  it('an event leads to its running or next run, to the last one only when nothing is ahead', async () => {
    vi.useFakeTimers({ now: new Date('2026-12-22T12:00:00Z'), toFake: ['Date'] });
    try {
      // the API sends the whole month: runs that are over too
      const run = (id: number, name_sk: string, day: number) => ({
        id,
        name_sk,
        name_cs: '',
        start: `2026-12-${String(day).padStart(2, '0')}T00:00:00Z`,
        end: `2026-12-${String(day + 2).padStart(2, '0')}T00:00:00Z`,
      });
      const occurrences = [
        run(7, 'Wheel of Fortune', 1),
        run(8, 'Wheel of Past', 2),
        run(8, 'Wheel of Past', 9),
        run(7, 'Wheel of Fortune', 15),
        run(7, 'Wheel of Fortune', 29),
      ];
      const { type, groups } = await open('/', [], { occurrences, irregular: [] });
      await type('wheel of');
      expect(groups().find((g) => g.title === 'Eventy')?.hits).toEqual([
        ['Wheel of Fortune', '/calendar?event=7&on=2026-12-29'],
        ['Wheel of Past', '/calendar?event=8&on=2026-12-09'],
      ]);
    } finally {
      vi.useRealTimers();
    }
  });

  it('finds an event by its type and by its name in the other language', async () => {
    const variant = { name_sk: 'Pirátsky poklad', name_cs: 'Pirátský poklad' };
    const row = { id: 9, name_sk: 'Ruiny', name_cs: 'Zříceniny', start: '2999-12-29T00:00:00Z', end: null, variant };
    const { type, groups } = await open('/', [], { occurrences: [row], irregular: [] });
    for (const query of ['piratsky', 'zriceniny']) {
      await type(query);
      expect(groups().find((g) => g.title === 'Eventy')?.hits.map(([title]) => title), query).toEqual(['Ruiny']);
    }
  });

  it('finds the next run of an event that comes back after months, within the days the API allows', async () => {
    vi.useFakeTimers({ now: new Date('2026-12-31T12:00:00Z'), toFake: ['Date'] });
    try {
      const run = (start: string, end: string) => ({ id: 7, name_sk: 'MGE', name_cs: '', start, end });
      const { type, groups, windows } = await open(
        '/',
        [],
        { occurrences: [run('2026-12-14T00:00:00Z', '2026-12-20T00:00:00Z')], irregular: [] },
        { occurrences: [run('2027-02-08T00:00:00Z', '2027-02-14T00:00:00Z')], irregular: [] },
      );
      await type('mge');
      expect(groups().find((g) => g.title === 'Eventy')?.hits).toEqual([['MGE', '/calendar?event=7&on=2027-02-08']]);
      // no gap between the windows, each at most 62 days (MAX_CALENDAR_DAYS), a 12-week cycle fits
      expect(windows.map((req) => [req.request.params.get('from'), req.request.params.get('to')])).toEqual([
        ['2026-12-03', '2027-02-01'],
        ['2027-02-02', '2027-04-04'],
      ]);
    } finally {
      vi.useRealTimers();
    }
  });

  it('shows at most six hits per group', async () => {
    const { type, groups } = await open();
    await type('tip na rally');
    expect(groups()).toEqual([{ title: 'Návody', hits: expect.any(Array) }]);
    expect(groups()[0].hits.length).toBe(6);
  });

  it('every word counts in any order, what is called so comes first', async () => {
    const { type, groups } = await open();
    // the ending does not matter ("pre pechotu")
    for (const query of ['pechotu vybava', 'pechota vybava']) {
      await type(query);
      expect(groups()).toEqual([{ title: 'Návody', hits: [['Výbava pre pechotu', '/guides/equipment/vybava-pechota']] }]);
    }
    // a term called exactly that, though many others mention the letters
    for (const term of ['AP', 'CH']) {
      await type(term);
      expect(groups().find((g) => g.title === 'Slovník pojmov')?.hits[0][0]).toBe(term);
    }
    // the line under every commander is not searched
    await type('navod');
    expect(groups().find((g) => g.title === 'Commanderi')).toBeUndefined();
  });

  it('a guide by the English words of its address, the categories by their name', async () => {
    const { type, groups } = await open();
    await type('tip 3');
    expect(groups()).toContainEqual({ title: 'Návody', hits: [['Tip na rally 3', '/guides/tips/tip-3']] });
    await type('tipy a triky');
    expect(groups()[0]).toEqual({ title: 'Stránky', hits: [['Tipy a triky', '/guides/tips']] });
    await type('equipment');
    expect(groups()[0].hits).toContainEqual(['Výbava', '/guides/equipment']);
  });

  it('commanders lead to the pair finder, hidden ones are left out', async () => {
    const { el, type, groups } = await open();
    await type('attila');
    expect(groups()).toContainEqual({ title: 'Commanderi', hits: [['Attila', '/tools/pair-finder?commander=attila']] });
    await type('sun tzu');
    expect(groups().find((g) => g.title === 'Commanderi')).toBeUndefined();
    await type('xyzxyz');
    expect(text(el.querySelector('#site-search-status'))).toBe('Nič sme nenašli.');
    await type('cu chul');
    expect(groups()).toContainEqual({ title: 'Commanderi', hits: [['Cú Chulainn', '/tools/pair-finder?commander=cu-chulainn']] });
  });

  it('a source that fails is left out, the others still answer; nothing found says so', async () => {
    const { el, type, groups } = await open('/', ['/api/guides/', '/api/events/']);
    await type('karuak');
    expect(groups()).toEqual([]);
    expect(text(el.querySelector('#site-search-status'))).toContain('Všetko sa nepodarilo načítať');
    await type('attila');
    expect(groups().map((g) => g.title)).toEqual(['Commanderi']);
    // read out: something was found
    expect(text(el.querySelector('#site-search-status'))).toBe('Počet výsledkov: 1');
  });

  it('in Czech: Czech texts, Czech titles (Slovak still found) and links under /cz', async () => {
    const { el, type, groups } = await open('/cz');
    expect(text(el.querySelector('#site-search-title'))).toBe('Hledat na webu');
    await type('karuakuv obrad');
    expect(groups()).toEqual([
      { title: 'Eventy', hits: [['Karuakův obřad', expect.stringMatching(/^\/cz\/calendar\?event=5/)]] },
    ]);
    // the Slovak title is searched too, the Czech one shown
    await type('karuak ceremony (navod)');
    expect(groups()[0]).toEqual({ title: 'Návody', hits: [['Karuak Ceremony – český návod', '/cz/guides/events/karuak']] });
    // no Czech title → the Slovak one
    await type('silk road');
    expect(groups()).toEqual([{ title: 'Eventy', hits: [['Silk Road', '/cz/calendar?event=9']] }]);
  });

  it('arrow keys move through the results and back to the field', async () => {
    const { el, type } = await open();
    await type('karuak');
    const input = el.querySelector('input')!;
    const links = [...el.querySelectorAll<HTMLAnchorElement>('a.search__hit')];
    input.focus();
    const press = (key: string) => {
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
      (document.activeElement ?? input).dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect(press('ArrowDown')).toBe(true);
    expect(document.activeElement).toBe(links[0]);
    press('ArrowDown');
    expect(document.activeElement).toBe(links[1]);
    press('ArrowDown'); // stays on the last one
    expect(document.activeElement).toBe(links[1]);
    press('ArrowUp');
    press('ArrowUp');
    expect(document.activeElement).toBe(input);
    expect(press('a')).toBe(false); // other keys are left alone
  });

  it('a click goes through the router and closes the search; Ctrl+click is left to the browser', async () => {
    const { el, type, closed } = await open();
    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigateByUrl');
    await type('kalendar');
    const link = el.querySelector<HTMLAnchorElement>('a.search__hit')!;

    const ctrl = new MouseEvent('click', { ctrlKey: true, bubbles: true, cancelable: true });
    link.dispatchEvent(ctrl);
    expect(ctrl.defaultPrevented).toBe(false);
    expect(navigate).not.toHaveBeenCalled();

    const click = new MouseEvent('click', { button: 0, bubbles: true, cancelable: true });
    link.dispatchEvent(click);
    expect(click.defaultPrevented).toBe(true);
    expect(navigate).toHaveBeenCalledWith('/calendar');
    expect(el.querySelector('dialog')!.hasAttribute('open')).toBe(false);
    await new Promise((resolve) => setTimeout(resolve)); // a native dialog fires "close" in a task
    expect(closed()).toBe(1);
  });

  it('the close button closes it', async () => {
    const { el, closed } = await open();
    el.querySelector<HTMLButtonElement>('.modal__close')!.click();
    expect(el.querySelector('dialog')!.hasAttribute('open')).toBe(false);
    expect(el.querySelector('.modal__close')!.getAttribute('aria-label')).toBe('Zavrieť');
    await new Promise((resolve) => setTimeout(resolve)); // a native dialog fires "close" in a task
    expect(closed()).toBe(1);
  });
});
