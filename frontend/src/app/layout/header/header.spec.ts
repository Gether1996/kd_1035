import { signal } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Location } from '@angular/common';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { Me } from '../../core/auth';
import { Scroll } from '../../core/scroll';
import { Header } from './header';

describe('Header account slot', () => {
  let fixture: ComponentFixture<Header>;
  let http: HttpTestingController;

  const el = () => fixture.nativeElement as HTMLElement;
  // the sign-in goes to /account – Discord or the in-game name and a password (Gether 17. 10. 2026)
  const loginLinks = () => el().querySelectorAll<HTMLAnchorElement>('a.account__login, a.drawer__login');

  const answer = async (me: Me) => {
    http.expectOne('/api/auth/me/').flush(me);
    await fixture.whenStable();
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: Scroll, useValue: { scrolled: signal(false) } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(Header);
    fixture.detectChanges(); // whenStable() would wait for the pending /api/auth/me/
  });

  it('links the calendar in the bar and in the mobile menu', () => {
    const links = [...el().querySelectorAll<HTMLAnchorElement>('a[href="/calendar"]')];
    expect(links.map((a) => a.className.split(' ')[0])).toEqual(['nav__link', 'drawer__link']);
    expect(links[0].textContent?.trim()).toBe('Kalendár');
  });

  it('the open mobile menu shuts the page behind it; Escape closes it and focuses its button', () => {
    const main = document.body.appendChild(document.createElement('main'));
    try {
      const burger = el().querySelector<HTMLButtonElement>('.burger')!;
      document.body.appendChild(el());
      burger.click();
      fixture.detectChanges();
      TestBed.tick();
      expect(main.hasAttribute('inert')).toBe(true);
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      fixture.detectChanges();
      TestBed.tick();
      expect(main.hasAttribute('inert')).toBe(false);
      expect(burger.getAttribute('aria-expanded')).toBe('false');
      expect(document.activeElement).toBe(burger);
    } finally {
      main.remove();
      el().remove();
    }
  });

  it('back under the open mobile menu closes it', async () => {
    const router = TestBed.inject(Router);
    router.resetConfig([{ path: '**', children: [] }]);
    router.initialNavigation();
    await router.navigateByUrl('/a');
    await router.navigateByUrl('/b');
    const burger = el().querySelector<HTMLButtonElement>('.burger')!;
    burger.click();
    fixture.detectChanges();
    expect(burger.getAttribute('aria-expanded')).toBe('true');
    TestBed.inject(Location).back();
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
    expect(router.url).toBe('/a');
    expect(burger.getAttribute('aria-expanded')).toBe('false');
  });

  it('Escape closes the account menu and leaves the focus on the name', async () => {
    await answer({ login_enabled: true, user: { discord_id: '1', name: 'Nelly', ingame_name: 'Nelly', avatar_url: '/a.png', terms_accepted: true, approved: true, is_staff: false, is_superuser: false } });
    const menu = el().querySelector<HTMLElement>('.account__menu')!;
    const item = menu.querySelector<HTMLElement>('.account__dropdown a')!;
    // jsdom does not focus what the phone width hides: the browser's focusout by hand
    const focus = vi.spyOn(menu.querySelector<HTMLElement>('.account__link')!, 'focus');
    focus.mockImplementation(() => item.dispatchEvent(new FocusEvent('focusout', { bubbles: true })));
    item.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
    expect(focus).toHaveBeenCalledTimes(1);
    expect(menu.classList.contains('is-closed')).toBe(true);
  });

  it('keeps an empty slot while the API has not answered', () => {
    const slot = el().querySelector('.account');
    expect(slot).not.toBeNull();
    expect(slot?.children.length).toBe(0);
    expect(loginLinks().length).toBe(0);
  });

  it('keeps the empty slot when login is switched off, so the bar does not move', async () => {
    await answer({ login_enabled: false, user: null });
    const slot = el().querySelector('.account');
    expect(slot).not.toBeNull();
    expect(slot?.children.length).toBe(0);
    expect(el().querySelector('.drawer__account')).toBeNull();
    expect(loginLinks().length).toBe(0);
  });

  it('keeps the empty slot when the API fails', async () => {
    http.expectOne('/api/auth/me/').flush('down', { status: 502, statusText: 'Bad Gateway' });
    await fixture.whenStable();
    expect(el().querySelector('.account')?.children.length).toBe(0);
    expect(loginLinks().length).toBe(0);
  });

  it('offers the sign-in in the bar and in the drawer, back to the page afterwards', async () => {
    await answer({ login_enabled: true, user: null });
    const links = loginLinks();
    expect(links.length).toBe(2);
    expect(links[0].getAttribute('href')).toBe('/account?next=%2F');
    expect(links[0].textContent).toContain('Prihlásiť');
  });

  it('on the sign-in page itself it keeps the page to come back to', async () => {
    const router = TestBed.inject(Router);
    router.resetConfig([{ path: '**', children: [] }]);
    await answer({ login_enabled: true, user: null });
    await router.navigateByUrl('/account?next=%2Fkvk');
    await fixture.whenStable();
    for (const link of loginLinks()) expect(link.getAttribute('href')).toBe('/account?next=%2Fkvk');
  });

  it('from a tool the sign-in comes back with the numbers of the shared link, from other pages without the query', async () => {
    const router = TestBed.inject(Router);
    router.resetConfig([{ path: '**', children: [] }]);
    await answer({ login_enabled: true, user: null });
    for (const [url, next] of [['/tools/action-points?n=800', '/tools/action-points?n=800'], ['/calendar?event=5', '/calendar']]) {
      await router.navigateByUrl(url);
      await fixture.whenStable();
      for (const link of loginLinks()) expect(new URL(link.href).searchParams.get('next')).toBe(next);
    }
  });

  it('has no bell any more – a visitor sees only the sign-in', async () => {
    await answer({ login_enabled: true, user: null });
    expect(el().querySelector('[href="/reminders"]')).toBeNull();
    expect(el().querySelector('.account__dropdown')).toBeNull();
    expect(loginLinks().length).toBeGreaterThan(0);
  });

  it('shows the signed-in player linking to the account page', async () => {
    await answer({
      login_enabled: true,
      user: {
        discord_id: '1',
        name: 'Nelly',
        avatar_url: 'https://cdn.discordapp.com/a.png',
        ingame_name: '',
        power: 95,
        approved: true,
        terms_accepted: true,
        is_staff: false,
        is_superuser: false,
      },
    });
    expect(loginLinks().length).toBe(0);
    const link = el().querySelector<HTMLAnchorElement>('.account__link');
    expect(link?.getAttribute('href')).toBe('/account');
    expect(link?.textContent).toContain('Nelly');
    expect(link?.querySelector('img')?.getAttribute('alt')).toBe('');
    // the player's pages: in the menu of the pill (hover / focus) and in the mobile menu
    const menu = Array.from(el().querySelectorAll<HTMLAnchorElement>('.account__dropdown a'), (a) => [
      a.getAttribute('href'),
      a.textContent?.trim(),
    ]);
    // no in-game name yet: a red "!" on the pill and the burger, and the menu leads to the name field first
    expect(menu).toEqual([
      ['/account#game-name', '!Doplň meno v hre'],
      ['/account', 'Môj účet'],
      ['/marches', 'Marche'],
      ['/reminders', 'Pripomienky eventov'],
      ['/kvk', 'KvK rally / garrison'],
      ['/forum', 'Fórum'],
      // the strikes board every approved player sees (Gether 18. 11. 2026)
      ['/violations', 'Priestupky'],
    ]);
    expect(link?.querySelector('.alert-badge')).not.toBeNull();
    expect(link?.textContent).toContain('Chýba ti meno v hre');
    expect(el().querySelector('.burger .alert-badge')).not.toBeNull();
    expect(el().querySelector('.burger')?.getAttribute('aria-label')).toContain('Chýba ti meno v hre');
    expect(el().querySelector('.drawer__user')?.textContent).toContain('Nelly');
    expect(Array.from(el().querySelectorAll('.drawer__page'), (a) => a.getAttribute('href'))).toEqual([
      '/account#game-name',
      '/marches',
      '/reminders',
      '/kvk',
      '/forum',
      '/violations',
    ]);
  });

  it('the mobile menu keeps the player pages in a navigation of their own, next to the main one (Gether 23. 12. 2026)', async () => {
    expect(el().querySelector('.drawer')?.classList.contains('has-player')).toBe(false);
    await answer({
      login_enabled: true,
      user: { discord_id: '1', name: 'Nelly', avatar_url: '', ingame_name: '', power: null, approved: true, terms_accepted: true, is_staff: false, is_superuser: false },
    });
    expect(el().querySelector('.drawer')?.classList.contains('has-player')).toBe(true);
    const navs = Array.from(el().querySelectorAll('.drawer nav'), (nav) => nav.getAttribute('aria-label'));
    expect(navs).toEqual(['Hlavná navigácia', 'Stránky hráča']);
    const account = el().querySelector('.drawer nav.drawer__account')!;
    expect(account.querySelector('.drawer__user')?.getAttribute('href')).toBe('/account');
    // what is missing comes before the pages
    const lists = Array.from(account.querySelectorAll('ul'), (ul) => Array.from(ul.querySelectorAll('a'), (a) => a.getAttribute('href')));
    expect(lists).toEqual([
      ['/account#game-name', '/account#power'],
      ['/marches', '/reminders', '/kvk', '/forum', '/violations'],
    ]);
  });

  it('a page of the player in the mobile menu closes it', async () => {
    TestBed.inject(Router).resetConfig([{ path: '**', children: [] }]);
    await answer({
      login_enabled: true,
      user: { discord_id: '1', name: 'Nelly', avatar_url: '', ingame_name: 'Nelly', power: 90, approved: true, terms_accepted: true, is_staff: false, is_superuser: false },
    });
    const burger = el().querySelector<HTMLButtonElement>('.burger')!;
    burger.click();
    fixture.detectChanges();
    expect(burger.getAttribute('aria-expanded')).toBe('true');
    const link = el().querySelector<HTMLAnchorElement>('.drawer__page[href="/kvk"]')!;
    link.click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(burger.getAttribute('aria-expanded')).toBe('false');
    expect(link.getAttribute('aria-current')).toBe('page');
  });

  it('has no "!" once the player has an in-game name and the power', async () => {
    await answer({
      login_enabled: true,
      user: { discord_id: '1', name: 'Nelly', avatar_url: '', ingame_name: 'Nelly', power: 101.5, approved: true, terms_accepted: true, is_staff: false, is_superuser: false },
    });
    expect(el().querySelector('.alert-badge')).toBeNull();
    expect(el().querySelector('.is-alert')).toBeNull();
  });

  it('has no Marche page for a player the superadmin has not approved (Gether 14. 10. 2026)', async () => {
    await answer({
      login_enabled: true,
      user: { discord_id: '1', name: 'Nelly', avatar_url: '', ingame_name: 'Nelly', power: 90, approved: false, terms_accepted: true, is_staff: false, is_superuser: false },
    });
    const hrefs = (selector: string) => Array.from(el().querySelectorAll(selector), (a) => a.getAttribute('href'));
    expect(hrefs('.account__dropdown a')).toEqual(['/account', '/reminders', '/kvk', '/forum']);
    expect(hrefs('.drawer__page')).toEqual(['/reminders', '/kvk', '/forum']);
  });

  it('asks for the current power like for the name (Gether 14. 10. 2026)', async () => {
    await answer({
      login_enabled: true,
      user: { discord_id: '1', name: 'Nelly', avatar_url: '', ingame_name: 'Nelly', power: null, approved: true, terms_accepted: true, is_staff: false, is_superuser: false },
    });
    const link = el().querySelector<HTMLAnchorElement>('.account__link');
    expect(link?.querySelector('.alert-badge')).not.toBeNull();
    expect(link?.textContent).toContain('Chýba ti aktuálna power');
    expect(el().querySelector('.burger')?.getAttribute('aria-label')).toContain('Chýba ti aktuálna power');
    const alerts = (selector: string) => Array.from(el().querySelectorAll(selector), (a) => [a.getAttribute('href'), a.textContent?.trim()]);
    expect(alerts('.account__dropdown .is-alert')).toEqual([['/account#power', '!Doplň aktuálnu power']]);
    expect(alerts('.drawer__page.is-alert').map(([href]) => href)).toEqual(['/account#power']);
  });

  it('asks for the survey of a KvK sign-up from before it, leading to /kvk (Gether 20. 10. 2026)', async () => {
    await answer({
      login_enabled: true,
      user: { discord_id: '1', name: 'Nelly', avatar_url: '', ingame_name: 'Nelly', power: 90, approved: true, terms_accepted: true, is_staff: false, is_superuser: false, kvk_survey_missing: true },
    });
    const link = el().querySelector<HTMLAnchorElement>('.account__link');
    expect(link?.querySelector('.alert-badge')).not.toBeNull();
    expect(link?.textContent).toContain('Chýba ti dotazník ku KvK rally / garrison');
    const alerts = (selector: string) => Array.from(el().querySelectorAll(selector), (a) => [a.getAttribute('href'), a.textContent?.trim()]);
    expect(alerts('.account__dropdown .is-alert')).toEqual([['/kvk', '!Doplň dotazník ku KvK']]);
    expect(alerts('.drawer__page.is-alert').map(([href]) => href)).toEqual(['/kvk']);
  });

  it('counts the players waiting for the approval next to "Hráči", for the superadmin', async () => {
    await answer({
      login_enabled: true,
      user: { discord_id: '1', name: 'Gether', avatar_url: '', ingame_name: 'Gether', power: 90, approved: true, terms_accepted: true, is_staff: true, is_superuser: true, pending_players: 2 },
    });
    for (const item of ['.account__dropdown a[href="/players"]', '.drawer__page[href="/players"]'].map((s) => el().querySelector(s))) {
      expect(item?.querySelector('.count-badge')?.textContent).toBe('2');
      expect(item?.querySelector('.sr-only')?.textContent).toBe('(čakajú na schválenie: 2)');
    }
  });

  it('sends the superadmin to the admin when the operations need a look (3. 11. 2026)', async () => {
    const ops = { worker_stale: true, backup_stale: false, failed: 0 };
    await answer({
      login_enabled: true,
      user: { discord_id: '1', name: 'Gether', avatar_url: '', ingame_name: 'Gether', power: 90, approved: true, terms_accepted: true, is_staff: true, is_superuser: true, ops },
    });
    const link = el().querySelector<HTMLAnchorElement>('.account__link');
    expect(link?.querySelector('.alert-badge')).not.toBeNull();
    expect(link?.textContent).toContain('Prevádzka webu má problém');
    const alerts = (selector: string) => Array.from(el().querySelectorAll(selector), (a) => [a.getAttribute('href'), a.textContent?.trim()]);
    expect(alerts('.account__dropdown .is-alert')).toEqual([['/admin/', '!Prevádzka: skontroluj admin']]);
    expect(alerts('.drawer__page.is-alert').map(([href]) => href)).toEqual(['/admin/']);
  });
});

describe('Header active item', () => {
  beforeEach(() => {
    // the pages behind the routes use the page header parallax and the scroll reveal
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
        provideRouter(routes, withComponentInputBinding()),
        { provide: Scroll, useValue: { scrolled: signal(false) } },
      ],
    });
  });

  afterEach(() => vi.unstubAllGlobals());

  async function activeAt(url: string): Promise<string[]> {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    const fixture = TestBed.createComponent(Header);
    fixture.detectChanges();
    // RouterLinkActive sets its class in a microtask; whenStable() would wait for the pending API calls
    await new Promise((resolve) => setTimeout(resolve));
    const el = fixture.nativeElement as HTMLElement;
    return Array.from(el.querySelectorAll('.nav__link.is-active, .drawer__link.is-active'), (a) =>
      [a.className.split(' ')[0], a.getAttribute('href'), a.textContent?.trim(), a.getAttribute('aria-current')].join(
        ' ',
      ),
    );
  }

  // a section link marks the current section (aria-current="true"), never claims to be the exact page
  const guides = ['nav__link /guides Návody true', 'drawer__link /guides Návody true'];
  const cases: [string, string[]][] = [
    ['/guides', guides],
    ['/guides/commanders', guides],
    ['/guides/commanders/cavalry-pairs', guides],
    ['/cz/guides/events', ['nav__link /cz/guides Návody true', 'drawer__link /cz/guides Návody true']],
    ['/about', ['nav__link /about O nás page', 'drawer__link /about O nás page']],
    ['/about?from=bot#migration', ['nav__link /about O nás page', 'drawer__link /about O nás page']],
    ['/calendar', ['nav__link /calendar Kalendár page', 'drawer__link /calendar Kalendár page']],
    ['/', []],
  ];
  for (const [url, active] of cases) {
    it(`highlights only the right item on ${url}`, async () => {
      expect(await activeAt(url)).toEqual(active);
    });
  }
});
