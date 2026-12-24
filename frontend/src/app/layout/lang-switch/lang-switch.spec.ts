import { ApplicationRef } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Auth, Me, Player } from '../../core/auth';
import { LangSwitch } from './lang-switch';

const PLAYER: Player = {
  discord_id: '80351110224678912',
  name: 'Nelly',
  avatar_url: '',
  ingame_name: 'Nelly',
  lang: 'sk',
  approved: true,
  terms_accepted: true,
  is_staff: false,
  is_superuser: false,
};

describe('LangSwitch', () => {
  let fixture: ComponentFixture<LangSwitch>;
  let http: HttpTestingController;

  const link = (lang: string) =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLAnchorElement>(`a[hreflang="${lang}"]`);
  const href = (lang: string) => link(lang)?.getAttribute('href');

  /** the answer of GET /api/auth/me/ – the switch asks for the player and whenStable() waits for the answer */
  const signedIn = async (user: Player | null) => {
    TestBed.tick();
    http.expectOne('/api/auth/me/').flush({ login_enabled: true, user } satisfies Me);
    await TestBed.inject(ApplicationRef).whenStable();
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([{ path: '**', children: [] }])],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(LangSwitch);
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  it('keeps the query and the section of a shared link after a navigation', async () => {
    await signedIn(null);
    await TestBed.inject(Router).navigateByUrl('/calendar?event=5&on=2026-10-14#top');
    await fixture.whenStable();
    expect(href('cs')).toBe('/cz/calendar?event=5&on=2026-10-14#top');
    expect(href('sk')).toBe('/calendar?event=5&on=2026-10-14#top');

    await TestBed.inject(Router).navigateByUrl('/cz/guides?commander=attila');
    await fixture.whenStable();
    expect(href('sk')).toBe('/guides?commander=attila');
    expect(href('cs')).toBe('/cz/guides?commander=attila');
  });

  it('links the plain page when there is no query', async () => {
    await signedIn(null);
    await TestBed.inject(Router).navigateByUrl('/about');
    await fixture.whenStable();
    expect(href('cs')).toBe('/cz/about');
  });

  it("a signed-in player's switch saves the profile language too", async () => {
    await signedIn(PLAYER);
    await fixture.whenStable();
    link('cs')!.click();
    const patch = http.expectOne('/api/auth/me/');
    expect(patch.request.method).toBe('PATCH');
    expect(patch.request.body).toEqual({ lang: 'cs' });
    patch.flush({ login_enabled: true, user: { ...PLAYER, lang: 'cs' } } satisfies Me);
    expect(TestBed.inject(Auth).user()?.lang).toBe('cs');

    // the profile already has it – nothing more
    link('cs')!.click();
    http.expectNone('/api/auth/me/');
  });

  it('switched back before the first save is through: the last one picked is saved', async () => {
    await signedIn(PLAYER);
    await fixture.whenStable();
    const auth = TestBed.inject(Auth);
    auth.followLang('cs');
    const first = http.expectOne('/api/auth/me/');
    auth.followLang('sk');
    http.expectNone('/api/auth/me/');
    first.flush({ login_enabled: true, user: { ...PLAYER, lang: 'cs' } } satisfies Me);
    TestBed.tick();
    const second = http.expectOne('/api/auth/me/');
    expect(second.request.body).toEqual({ lang: 'sk' });
    second.flush({ login_enabled: true, user: PLAYER } satisfies Me);
    TestBed.tick();
    expect(auth.user()?.lang).toBe('sk');
  });

  it('"Discard the changes?" – Cancel: nothing remembers the other language', async () => {
    const router = TestBed.inject(Router);
    await signedIn(null);
    await router.navigateByUrl('/kvk');
    router.resetConfig([{ path: '**', children: [], canActivate: [() => false] }]);
    await fixture.whenStable();
    link('cs')!.click();
    await new Promise((resolve) => setTimeout(resolve));
    await fixture.whenStable();
    expect(router.url).toBe('/kvk');
    expect(localStorage.getItem('kd1035.lang')).toBe('sk');
  });

  it('a failed save keeps the switch and the old profile language', async () => {
    await signedIn(PLAYER);
    await fixture.whenStable();
    link('cs')!.click();
    http.expectOne('/api/auth/me/').flush('down', { status: 500, statusText: 'Server Error' });
    expect(localStorage.getItem('kd1035.lang')).toBe('cs');
    expect(TestBed.inject(Auth).user()?.lang).toBe('sk');
  });

  it('sends nothing for a visitor, the same language or an account without a player language', async () => {
    await signedIn(null);
    await fixture.whenStable();
    link('cs')!.click();
    http.expectNone('/api/auth/me/');

    TestBed.inject(Auth).reload();
    TestBed.tick();
    http.expectOne('/api/auth/me/').flush({ login_enabled: true, user: PLAYER } satisfies Me);
    await TestBed.inject(ApplicationRef).whenStable();
    link('sk')!.click();
    http.expectNone('/api/auth/me/');

    TestBed.inject(Auth).reload();
    TestBed.tick();
    http.expectOne('/api/auth/me/').flush({ login_enabled: true, user: { ...PLAYER, lang: undefined } } satisfies Me);
    await TestBed.inject(ApplicationRef).whenStable();
    link('cs')!.click();
    http.expectNone('/api/auth/me/');
  });
});
