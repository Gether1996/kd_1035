import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { WritableSignal, DOCUMENT, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Auth } from '../../core/auth';
import { GuideHub } from './guide-hub';
import { GuideList } from './guide-list';
import { GuidePage } from './guide-page';

describe('Guide pages', () => {
  beforeEach(() => {
    // the page header parallax and the scroll reveal need browser APIs that jsdom does not have
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        // an approved player: the buttons to the tools are for them only
        { provide: Auth, useValue: { ready: () => true, failed: () => false, user: signal({ approved: true }) } },
      ],
    });
  });

  afterEach(() => vi.unstubAllGlobals());

  const head = () => TestBed.inject(DOCUMENT).head;
  const links = (el: HTMLElement) =>
    Array.from(el.querySelectorAll('app-not-found-links a'), (a) => [a.getAttribute('href'), a.textContent?.trim()]);

  async function settle(fixture: { whenStable(): Promise<unknown> }) {
    // other admin content (links, the guide list) is not under test
    TestBed.inject(HttpTestingController)
      .match(() => true)
      .forEach((req) => req.flush([]));
    TestBed.tick();
    await fixture.whenStable();
  }

  it('keeps an unknown guide out of search results and offers a way home', async () => {
    const fixture = TestBed.createComponent(GuidePage);
    fixture.componentRef.setInput('category', 'equipment');
    fixture.componentRef.setInput('slug', 'neexistuje');
    fixture.detectChanges();
    TestBed.inject(HttpTestingController)
      .expectOne('/api/guides/neexistuje/')
      .flush('missing', { status: 404, statusText: 'Not Found' });
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('.state')?.textContent).toContain('Tento návod neexistuje');
    expect(links(el)).toEqual([
      ['/', 'Domov'],
      ['/guides', 'Návody'],
    ]);
    expect(head().querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex');
    expect(head().querySelector('link[rel="canonical"]')).toBeNull();
    expect(TestBed.inject(DOCUMENT).title).toBe('Táto stránka neexistuje | KD 1035');
  });

  it('moves an old Slovak address of a guide to the English one', async () => {
    const go = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const fixture = TestBed.createComponent(GuidePage);
    fixture.componentRef.setInput('category', 'commanders');
    fixture.componentRef.setInput('slug', 'pary-pre-jazdu');
    fixture.detectChanges();
    // the server finds the guide also by its old slug (backend/guides/slugs.py)
    TestBed.inject(HttpTestingController)
      .expectOne('/api/guides/pary-pre-jazdu/')
      .flush({ slug: 'cavalry-pairs', category: 'commanderi', specialty: '', specialty_icon: null, title_sk: 'Páry', title_cs: '', excerpt_sk: '', excerpt_cs: '', html_sk: '<p>x</p>', html_cs: '', updated_at: '2026-12-01T00:00:00Z' });
    await settle(fixture);
    expect(go).toHaveBeenCalledWith('/guides/commanders/cavalry-pairs', { replaceUrl: true });
  });

  it('has a button to the tool that counts what the guide is about, for who may open it', async () => {
    const button = async (slug: string) => {
      const fixture = TestBed.createComponent(GuidePage);
      fixture.componentRef.setInput('category', 'tips');
      fixture.componentRef.setInput('slug', slug);
      fixture.detectChanges();
      TestBed.inject(HttpTestingController)
        .expectOne(`/api/guides/${slug}/`)
        .flush({ slug, category: 'tipy', specialty: '', specialty_icon: null, title_sk: 'Návod', title_cs: '', excerpt_sk: '', excerpt_cs: '', html_sk: '<p>x</p>', html_cs: '', updated_at: '2026-12-01T00:00:00Z' });
      await settle(fixture);
      const href = (fixture.nativeElement as HTMLElement).querySelector('.guide-tool a')?.getAttribute('href') ?? null;
      fixture.destroy();
      return href;
    };
    expect(await button('more-than-gems')).toBe('/tools/gems');
    expect(await button('wheel-of-fortune')).toBe('/tools/gems');
    expect(await button('maximum-speedups-from-forts')).toBe('/tools/action-points');
    expect(await button('commander-reset')).toBe('/tools/heads');
    expect(await button('mge')).toBeNull();
    for (const nobody of [null, { approved: false }]) {
      (TestBed.inject(Auth).user as unknown as WritableSignal<unknown>).set(nobody);
      expect(await button('commander-reset')).toBeNull();
      // migration is for players who are not in the kingdom yet
      expect(await button('before-migration')).toBe('/tools/migration');
    }
  });

  it('keeps an unknown category out of search results and offers a way home', async () => {
    const fixture = TestBed.createComponent(GuideList);
    fixture.componentRef.setInput('category', 'neexistuje');
    fixture.detectChanges();
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('.state')?.textContent).toContain('Tento návod neexistuje');
    expect(links(el).map(([href]) => href)).toEqual(['/', '/guides']);
    expect(head().querySelector('meta[name="robots"]')?.getAttribute('content')).toBe('noindex');
    expect(head().querySelector('link[rel="canonical"]')).toBeNull();
  });

  it('lets a real category be indexed', async () => {
    const fixture = TestBed.createComponent(GuideList);
    fixture.componentRef.setInput('category', 'equipment');
    fixture.detectChanges();
    await settle(fixture);

    expect((fixture.nativeElement as HTMLElement).querySelector('app-not-found-links')).toBeNull();
    expect(head().querySelector('meta[name="robots"]')).toBeNull();
    expect(head().querySelector('link[rel="canonical"]')).not.toBeNull();
  });

  const summary = (slug: string, category: string) => ({
    slug,
    category,
    specialty: '',
    specialty_icon: null,
    title_sk: slug,
    title_cs: '',
    excerpt_sk: '',
    excerpt_cs: '',
    updated_at: '2026-10-08T12:00:00Z',
  });
  const breadcrumbs = () => {
    const ld = JSON.parse(head().querySelector('script[type="application/ld+json"]')?.textContent ?? '{}');
    const list = ld['@graph'].find((node: { '@type': string }) => node['@type'] === 'BreadcrumbList');
    return list.itemListElement.map((item: { name: string; item: string }) => [item.name, new URL(item.item).pathname]);
  };

  describe('hub /guides', () => {
    async function open(answer: (req: ReturnType<HttpTestingController['expectOne']>) => void) {
      const fixture = TestBed.createComponent(GuideHub);
      fixture.detectChanges();
      answer(TestBed.inject(HttpTestingController).expectOne('/api/guides/'));
      await settle(fixture);
      return fixture.nativeElement as HTMLElement;
    }

    it('lists every guide under its category with a link to the whole category', async () => {
      const el = await open((req) =>
        req.flush([
          summary('mge', 'eventy'),
          summary('cavalry-pairs', 'commanderi'),
          summary('rally-pairs', 'commanderi'),
        ]),
      );
      const groups = [...el.querySelectorAll('.group')].map((group) => [
        group.querySelector('h2')?.textContent?.trim(),
        group.querySelector('.group__all')?.getAttribute('href'),
        [...group.querySelectorAll('a.row')].map((a) => a.getAttribute('href')),
      ]);
      // fixed category order, a category without guides is left out
      expect(groups).toEqual([
        ['Commanderi', '/guides/commanders', ['/guides/commanders/cavalry-pairs', '/guides/commanders/rally-pairs']],
        ['Eventy', '/guides/events', ['/guides/events/mge']],
      ]);
      expect(TestBed.inject(DOCUMENT).title).toBe('Návody pre Rise of Kingdoms · KD 1035 CZ/SK');
      expect(breadcrumbs()).toEqual([
        ['Domov', '/'],
        ['Návody', '/guides'],
      ]);
    });

    it('searches titles and intros without diacritics and filters by specialty chips', async () => {
      const guides = [
        { ...summary('cavalry-pairs', 'commanderi'), title_sk: 'Páry pre jazdu', title_cs: 'Páry pro jízdu', specialty: 'cavalry', specialty_icon: '/static/guides/specialties/cavalry.webp' },
        { ...summary('garrison', 'commanderi'), title_sk: 'Páry na garrison', specialty: 'garrison', specialty_icon: '/static/guides/specialties/garrison.webp' },
        { ...summary('ark', 'eventy'), title_sk: 'Ark of Osiris', excerpt_sk: 'Bitka aliancií o artefakt.' },
      ];
      const fixture = TestBed.createComponent(GuideHub);
      fixture.detectChanges();
      TestBed.inject(HttpTestingController).expectOne('/api/guides/').flush(guides);
      await settle(fixture);
      const el = fixture.nativeElement as HTMLElement;
      const found = () => [...el.querySelectorAll('.results a.row')].map((a) => a.getAttribute('href'));
      // only the specialties some guide has, in the fixed order
      expect([...el.querySelectorAll('.search__chips .chip')].map((c) => c.textContent?.trim())).toEqual(['Jazda', 'Garrison']);
      expect(el.querySelector('.results')).toBeNull();

      // the Czech title and the intro count, without diacritics; every word must match
      fixture.componentRef.setInput('q', 'JIZDU');
      await fixture.whenStable();
      expect(found()).toEqual(['/guides/commanders/cavalry-pairs']);
      expect(el.querySelector('.group')).toBeNull();
      expect(el.querySelector('.results__count')?.textContent).toContain('1 návod');
      fixture.componentRef.setInput('q', 'bitka artefakt');
      await fixture.whenStable();
      expect(found()).toEqual(['/guides/events/ark']);
      fixture.componentRef.setInput('q', 'nič také');
      await fixture.whenStable();
      expect(el.querySelector('.results__count')?.textContent).toContain('Nič sme nenašli.');

      fixture.componentRef.setInput('q', undefined);
      fixture.componentRef.setInput('type', 'garrison,cavalry');
      await fixture.whenStable();
      expect(found()).toEqual(['/guides/commanders/cavalry-pairs', '/guides/commanders/garrison']);
      expect([...el.querySelectorAll<HTMLInputElement>('.search__chips input')].map((i) => i.checked)).toEqual([true, true]);
    });

    describe('typing', () => {
      const guides = [
        { ...summary('cavalry-pairs', 'commanderi'), title_sk: 'Páry pre jazdu', specialty: 'cavalry', specialty_icon: '/c.webp' },
        summary('mge', 'eventy'),
      ];
      const found = (el: HTMLElement) => [...el.querySelectorAll('.results a.row')].map((a) => a.getAttribute('href'));

      it('shows the matches at once, the address follows', async () => {
        const el = await open((req) => req.flush(guides));
        // the router waits for a view transition, on a busy phone for seconds
        const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockReturnValue(new Promise(() => {}));
        const field = el.querySelector<HTMLInputElement>('#guide-search')!;
        field.value = 'jazdu';
        field.dispatchEvent(new Event('input'));
        TestBed.tick();
        expect(found(el)).toEqual(['/guides/commanders/cavalry-pairs']);
        // a chip clicked before the address caught up keeps the text in it
        el.querySelector<HTMLInputElement>('.search__chips input')!.click();
        TestBed.tick();
        expect(navigate.mock.lastCall?.[1]?.queryParams).toEqual({ q: 'jazdu', type: 'cavalry' });
        el.querySelector<HTMLButtonElement>('.results__clear')?.click();
        TestBed.tick();
        expect(found(el)).toEqual([]);
      });

      it('keeps what was typed into the prerendered field before the page came alive', async () => {
        const early = Object.assign(document.createElement('input'), { id: 'guide-search', value: 'jazdu' });
        document.body.prepend(early);
        try {
          const el = await open((req) => req.flush(guides));
          expect(el.querySelector<HTMLInputElement>('#guide-search')!.value).toBe('jazdu');
          expect(found(el)).toEqual(['/guides/commanders/cavalry-pairs']);
        } finally {
          early.remove();
        }
      });
    });

    it('finds a guide by its English title (KD 2492)', async () => {
      const el = await open((req) =>
        req.flush([
          { ...summary('zaklady', 'vybava'), title_sk: 'Základy výbavy', title_en: 'Equipment and crafting basics' },
          summary('mge', 'eventy'),
        ]),
      );
      vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
      const field = el.querySelector<HTMLInputElement>('#guide-search')!;
      field.value = 'crafting basics';
      field.dispatchEvent(new Event('input'));
      TestBed.tick();
      expect([...el.querySelectorAll('.results a.row')].map((a) => a.getAttribute('href'))).toEqual(['/guides/equipment/zaklady']);
    });

    it('a shared search link says that the API failed instead of loading forever', async () => {
      const fixture = TestBed.createComponent(GuideHub);
      fixture.componentRef.setInput('q', 'rally');
      fixture.detectChanges();
      TestBed.inject(HttpTestingController)
        .expectOne('/api/guides/')
        .flush('down', { status: 502, statusText: 'Bad Gateway' });
      await settle(fixture);
      const el = fixture.nativeElement as HTMLElement;
      expect(el.querySelector('.results .state')?.textContent).toContain('Návody sa nepodarilo načítať');
      expect(el.querySelector('.list--loading')).toBeNull();
    });

    it('asks for the list again when another page of the guides opens after a failure', async () => {
      const http = TestBed.inject(HttpTestingController);
      const first = TestBed.createComponent(GuideHub);
      first.detectChanges();
      http.expectOne('/api/guides/').flush('down', { status: 502, statusText: 'Bad Gateway' });
      await settle(first);
      const list = TestBed.createComponent(GuideList);
      list.componentRef.setInput('category', 'tips');
      list.detectChanges();
      TestBed.tick();
      http.expectOne('/api/guides/').flush([{ slug: 'x', category: 'tipy', specialty: '', specialty_icon: null, title_sk: 'Tip', title_cs: '', excerpt_sk: '', excerpt_cs: '', updated_at: '2026-12-01T00:00:00Z' }]);
      await settle(list);
      expect((list.nativeElement as HTMLElement).textContent).toContain('Tip');
    });

    it('hides the search when the API fails', async () => {
      const el = await open((req) => req.flush('x', { status: 500, statusText: 'Server Error' }));
      expect(el.querySelector('.search')).toBeNull();
    });

    it('shows the error text when the API fails', async () => {
      const el = await open((req) => req.flush('down', { status: 502, statusText: 'Bad Gateway' }));
      expect(el.querySelector('.state')?.textContent).toContain('Návody sa nepodarilo načítať');
      expect(el.querySelector('.group')).toBeNull();
    });

    it('leads to the tools about commanders, also from their old anchors', async () => {
      const el = await open((req) => req.flush([]));
      const links = Array.from(el.querySelectorAll('.hub-tools a'), (a) => [a.id, a.getAttribute('href'), a.textContent?.trim()]);
      expect(links).toEqual([
        ['pair-finder', '/tools/pair-finder', 'Nájdi pár pre commandera'],
        ['what-can-i-build', '/tools/what-can-i-build', 'Čo môžem postaviť'],
      ]);
    });
  });

  it('puts the hub between home and the category in the breadcrumbs', async () => {
    const fixture = TestBed.createComponent(GuideList);
    fixture.componentRef.setInput('category', 'equipment');
    fixture.detectChanges();
    await settle(fixture);

    const crumbs = (fixture.nativeElement as HTMLElement).querySelectorAll('app-breadcrumbs a');
    expect(Array.from(crumbs, (a) => a.getAttribute('href'))).toEqual(['/', '/guides']);
    expect(breadcrumbs()).toEqual([
      ['Domov', '/'],
      ['Návody', '/guides'],
      ['Výbava', '/guides/equipment'],
    ]);
  });

  it('marks a guide about one commander specialty with its in-game tag', async () => {
    const fixture = TestBed.createComponent(GuideList);
    fixture.componentRef.setInput('category', 'commanders');
    fixture.detectChanges();
    const guide = (slug: string, specialty: string) => ({
      slug,
      specialty,
      specialty_icon: specialty ? `/static/guides/specialties/${specialty}.webp` : null,
      category: 'commanderi',
      title_sk: slug,
      title_cs: '',
      excerpt_sk: '',
      excerpt_cs: '',
      updated_at: '2026-10-08T12:00:00Z',
    });
    TestBed.inject(HttpTestingController)
      .expectOne('/api/guides/')
      .flush([guide('cavalry-pairs', 'cavalry'), guide('rally-pairs', 'conquering'), guide('pary-pre-f2p', '')]);
    await settle(fixture);

    const rows = (fixture.nativeElement as HTMLElement).querySelectorAll('.row');
    const icon = (row: Element) => row.querySelector('img.row__specialty')?.getAttribute('src') ?? null;
    expect(Array.from(rows, icon)).toEqual([
      '/static/guides/specialties/cavalry.webp',
      '/static/guides/specialties/conquering.webp',
      null,
    ]);
    // decorative: the title already names the specialty
    expect(rows[0].querySelector('img.row__specialty')?.getAttribute('alt')).toBe('');
  });

  describe('end of a guide', () => {
    const detail = {
      ...summary('cavalry-pairs', 'commanderi'),
      specialty: 'cavalry',
      title_sk: 'Páry pre jazdu',
      html_sk: '<p>Úvod.</p><img src="/uploads/rally.webp" alt="">',
      html_cs: '',
    };
    const listed = (slug: string, category: string, specialty = '') => ({
      ...summary(slug, category),
      specialty,
      specialty_icon: specialty ? `/static/guides/specialties/${specialty}.webp` : null,
    });

    async function open(list: (req: ReturnType<HttpTestingController['expectOne']>) => void) {
      const fixture = TestBed.createComponent(GuidePage);
      fixture.componentRef.setInput('category', 'commanders');
      fixture.componentRef.setInput('slug', 'cavalry-pairs');
      fixture.detectChanges();
      const http = TestBed.inject(HttpTestingController);
      http.expectOne('/api/guides/cavalry-pairs/').flush(detail);
      list(http.expectOne('/api/guides/'));
      await settle(fixture);
      return fixture;
    }

    it('links up to three related guides, the same specialty first and never the guide itself', async () => {
      const fixture = await open((req) =>
        req.flush([
          listed('how-to-pair-commanders', 'commanderi'),
          listed('cavalry-pairs', 'commanderi', 'cavalry'),
          listed('infantry-pairs', 'commanderi', 'infantry'),
          listed('rally-pairs', 'commanderi', 'conquering'),
          listed('mge', 'eventy'),
          listed('cavalry-equipment', 'vybava', 'cavalry'),
        ]),
      );
      const el = fixture.nativeElement as HTMLElement;
      const related = el.querySelector('.related');
      expect(related?.querySelector('h2')?.textContent).toContain('Súvisiace návody');
      const rows = [...(related?.querySelectorAll('a.row') ?? [])];
      expect(rows.map((a) => a.getAttribute('href'))).toEqual([
        '/guides/equipment/cavalry-equipment',
        '/guides/commanders/how-to-pair-commanders',
        '/guides/commanders/infantry-pairs',
      ]);
      expect(rows[0].querySelector('.row__eyebrow')?.textContent).toContain('Výbava');
      expect(rows[0].querySelector('img.row__specialty')?.getAttribute('src')).toBe(
        '/static/guides/specialties/cavalry.webp',
      );
    });

    it('opens an image in a modal dialog, so the header and the footer stay under it', async () => {
      const fixture = await open((req) => req.flush([]));
      const el = fixture.nativeElement as HTMLElement;
      const view = () => el.querySelector<HTMLDialogElement>('dialog.lightbox');
      const zoom = async () => {
        el.querySelector<HTMLImageElement>('.prose img')!.click();
        await fixture.whenStable();
      };
      expect(view()).toBeNull();
      expect(el.querySelector('.prose img')!.hasAttribute('tabindex')).toBe(false); // narrow: no stop for the keyboard
      await zoom();
      expect(view()!.hasAttribute('open')).toBe(true);
      expect(view()!.querySelector('img')?.getAttribute('src')).toContain('/uploads/rally.webp');
      view()!.querySelector('button')!.click();
      await fixture.whenStable();
      expect(view()).toBeNull();

      // Esc: the browser closes the dialog itself
      await zoom();
      view()!.dispatchEvent(new Event('close'));
      await fixture.whenStable();
      expect(view()).toBeNull();
    });

    it('a picture opens with the keyboard too', async () => {
      const width = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(400);
      const fixture = await open((req) => req.flush([]));
      const el = fixture.nativeElement as HTMLElement;
      const picture = el.querySelector<HTMLImageElement>('.prose img')!;
      expect([picture.tabIndex, picture.getAttribute('role'), picture.getAttribute('aria-label')]).toEqual([0, 'button', 'Páry pre jazdu']);
      picture.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
      await fixture.whenStable();
      expect(el.querySelector('dialog.lightbox')).not.toBeNull();
      width.mockRestore();
    });

    it('still shows the guide without the related block when the list fails', async () => {
      const fixture = await open((req) => req.flush('down', { status: 502, statusText: 'Bad Gateway' }));
      const el = fixture.nativeElement as HTMLElement;
      expect(el.querySelector('.prose')?.textContent).toContain('Úvod.');
      expect(el.querySelector('.related')).toBeNull();
      expect(el.querySelector('.guide-foot .back')).not.toBeNull();
    });

    it('copies the link of the page in its language and announces it', async () => {
      const writeText = vi.fn().mockResolvedValue(undefined);
      vi.stubGlobal('navigator', { clipboard: { writeText } });
      const fixture = await open((req) => req.flush([]));
      const el = fixture.nativeElement as HTMLElement;
      expect(el.querySelector('.related')).toBeNull();

      const button = el.querySelector<HTMLButtonElement>('.guide-actions button')!;
      expect(button.textContent).toContain('Kopírovať odkaz');
      button.click();
      expect(writeText).toHaveBeenCalledWith(`${location.origin}/guides/commanders/cavalry-pairs`);
      await fixture.whenStable();
      expect(el.querySelector('[role="status"]')?.textContent).toContain('Odkaz skopírovaný');
      expect(el.querySelector('.manual-link')).toBeNull();
    });

    it('shows the link to copy by hand without clipboard and share sheet', async () => {
      vi.stubGlobal('navigator', {});
      const fixture = await open((req) => req.flush([]));
      const el = fixture.nativeElement as HTMLElement;

      el.querySelector<HTMLButtonElement>('.guide-actions button')!.click();
      await fixture.whenStable();
      const input = el.querySelector<HTMLInputElement>('.manual-link input');
      expect(input?.value).toBe(`${location.origin}/guides/commanders/cavalry-pairs`);
      expect(input?.readOnly).toBe(true);
      expect(el.querySelector('[role="status"]')?.textContent?.trim()).toBe('');
    });
  });

  describe('next runs of the linked events', () => {
    const guide = (events?: unknown[]) => ({
      slug: 'mge',
      category: 'eventy',
      specialty: '',
      specialty_icon: null,
      title_sk: 'Mightiest Governor (MGE)',
      title_cs: '',
      excerpt_sk: 'Úvod.',
      excerpt_cs: '',
      updated_at: '2026-10-08T12:00:00Z',
      html_sk: '<p>Úvod.</p>',
      html_cs: '',
      ...(events ? { events } : {}),
    });
    const event = (id: number, name: string, start: string | null, end: string | null, irregular = false) => ({
      id,
      name_sk: name,
      name_cs: '',
      icon: null,
      start,
      end,
      irregular,
      repeat_days: irregular ? 0 : 56,
    });

    beforeEach(() => vi.useFakeTimers({ now: new Date('2026-10-30T12:00:00Z'), toFake: ['Date'] }));
    afterEach(() => vi.useRealTimers());

    async function open(body: object) {
      const fixture = TestBed.createComponent(GuidePage);
      fixture.componentRef.setInput('category', 'events');
      fixture.componentRef.setInput('slug', 'mge');
      fixture.detectChanges();
      TestBed.inject(HttpTestingController).expectOne('/api/guides/mge/').flush(body);
      await settle(fixture);
      return fixture.nativeElement as HTMLElement;
    }

    it('shows the running and next runs with a link to their dialog in the calendar', async () => {
      const el = await open(
        guide([
          event(2, 'MGE – Jazda', '2026-10-26T00:00:00Z', '2026-11-01T00:00:00Z'),
          event(9, 'MGE – Pechota', '2026-12-21T00:00:00Z', '2026-12-27T00:00:00Z'),
          event(11, 'Silk Road', '2026-10-31T18:00:00Z', '2026-10-31T19:00:00Z', true),
          event(12, 'Shadow Legion', null, null, true),
        ]),
      );
      const card = el.querySelector('app-guide-events');
      expect(card?.querySelector('h2')?.textContent).toContain('V kalendári');
      // above the article
      expect(card?.nextElementSibling?.classList).toContain('prose');

      const rows = [...el.querySelectorAll('.event')];
      const text = (row: Element, selector: string) =>
        row.querySelector(selector)?.textContent?.replace(/\s+/g, ' ').trim();
      expect(rows.map((row) => text(row, '.event__name'))).toEqual([
        'MGE – Jazda',
        'MGE – Pechota',
        'Silk Road',
        'Shadow Legion',
      ]);
      expect(text(rows[0], '.event__live')).toBe('Prebieha');
      expect(rows[1].querySelector('.event__live')).toBeNull();
      // a game event shows its days, a short irregular one its time in UTC as well
      expect(text(rows[1], '.event__when')).not.toContain('UTC');
      expect(text(rows[2], '.event__when')).toContain('UTC 18:00');
      expect(text(rows[3], '.event__when')).toBe('Ďalší termín oznámime');

      const hrefs = rows.map((row) => row.querySelector('a.event__remind')?.getAttribute('href'));
      expect(hrefs).toEqual([
        '/calendar?event=2&on=2026-10-30',
        '/calendar?event=9&on=2026-12-21',
        '/calendar?event=11&on=2026-10-31',
        '/calendar?event=12',
      ]);
      expect(rows[0].querySelector('a.event__remind')?.getAttribute('aria-label')).toBe('Pripomenúť: MGE – Jazda');
    });

    it('shows no card without linked events', async () => {
      expect((await open(guide([]))).querySelector('app-guide-events')).toBeNull();
    });

    it('shows no card when the API does not send events at all', async () => {
      const el = await open(guide());
      expect(el.querySelector('.prose')?.textContent).toContain('Úvod.');
      expect(el.querySelector('app-guide-events')).toBeNull();
    });
  });
});
