import { ApplicationRef } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Auth, Me } from './auth';

const PLAYER: Me = {
  login_enabled: true,
  user: {
    discord_id: '80351110224678912',
    name: 'Nelly',
    avatar_url: 'https://cdn.discordapp.com/x.png',
    ingame_name: '',
    approved: true,
    terms_accepted: true,
    is_staff: false,
    is_superuser: false,
  },
};

describe('Auth', () => {
  let auth: Auth;
  let http: HttpTestingController;

  const answer = async (me: Me) => {
    TestBed.tick();
    http.expectOne('/api/auth/me/').flush(me);
    await TestBed.inject(ApplicationRef).whenStable();
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([{ path: '**', children: [] }])],
    });
    auth = TestBed.inject(Auth);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('a visitor learns that the sign-up is full', async () => {
    await answer({ login_enabled: true, signup_open: true, user: null });
    auth.reload();
    http.expectOne('/api/auth/me/').flush({ login_enabled: true, signup_open: false, user: null });
    TestBed.tick();
    expect([auth.signupOpen(), auth.signedOut()]).toEqual([false, false]);
  });

  it('an open tab of a visitor learns that the sign-up has a free place again', async () => {
    await answer({ login_enabled: true, signup_open: false, user: null });
    auth['ask']();
    http.expectOne('/api/auth/me/').flush({ login_enabled: true, signup_open: true, user: null });
    expect([auth.signupOpen(), auth.signedOut()]).toEqual([true, false]);
  });

  it('signing out is not undone by an older answer still on its way', async () => {
    await answer(PLAYER);
    auth.reload();
    const old = http.expectOne('/api/auth/me/');
    const out = auth.logout();
    http.expectOne('/api/auth/logout/').flush(null);
    await out;
    expect(old.cancelled).toBe(true);
    await answer({ login_enabled: true, user: null });
    expect(auth.user()).toBeNull();
  });

  it('asking again keeps the player when no answer comes; the last question wins', async () => {
    await answer(PLAYER);
    auth.reload();
    http.expectOne('/api/auth/me/').error(new ProgressEvent('offline'));
    TestBed.tick();
    expect(auth.user()?.name).toBe('Nelly');
    expect(auth.failed()).toBe(false);
    auth.reload();
    const first = http.expectOne('/api/auth/me/');
    auth.reload();
    expect(first.cancelled).toBe(true);
    http.expectOne('/api/auth/me/').flush({ ...PLAYER, user: { ...PLAYER.user!, pending_players: 1 } });
    TestBed.tick();
    expect(auth.user()?.pending_players).toBe(1);
    // signed out in another tab: said, the page stays
    auth.reload();
    http.expectOne('/api/auth/me/').flush({ ...PLAYER, user: null });
    TestBed.tick();
    expect([auth.user()?.name, auth.signedOut()]).toEqual(['Nelly', true]);
  });

  it('knows nothing until the API answers', async () => {
    expect(auth.ready()).toBe(false);
    expect(auth.enabled()).toBe(false);
    await answer({ login_enabled: false, user: null });
    expect(auth.ready()).toBe(true);
    expect(auth.enabled()).toBe(false);
    expect(auth.user()).toBeNull();
  });

  it('exposes the signed-in player', async () => {
    await answer(PLAYER);
    expect(auth.enabled()).toBe(true);
    expect(auth.user()?.name).toBe('Nelly');
  });

  it('a failed request hides login instead of waiting forever', async () => {
    TestBed.tick();
    http.expectOne('/api/auth/me/').flush('down', { status: 502, statusText: 'Bad Gateway' });
    await TestBed.inject(ApplicationRef).whenStable();
    expect(auth.ready()).toBe(true);
    expect(auth.failed()).toBe(true);
    expect(auth.enabled()).toBe(false);
  });

  it('login URL returns to the current page in the current language', async () => {
    await TestBed.inject(Router).navigateByUrl('/cz/guides/equipment?x=1#top');
    expect(auth.loginUrl()).toBe('/api/auth/discord/login/?next=%2Fcz%2Fguides%2Fequipment');
    expect(auth.loginUrl('/account')).toBe('/api/auth/discord/login/?next=%2Faccount');
  });

  it('logout and delete call the API and reload the player', async () => {
    await answer(PLAYER);

    const logout = auth.logout();
    const post = http.expectOne('/api/auth/logout/');
    expect(post.request.method).toBe('POST');
    post.flush(null, { status: 204, statusText: 'No Content' });
    await logout;
    TestBed.tick();
    http.expectOne('/api/auth/me/').flush({ login_enabled: true, user: null });
    await TestBed.inject(ApplicationRef).whenStable();
    expect(auth.user()).toBeNull();

    const remove = auth.deleteAccount();
    const del = http.expectOne('/api/auth/me/');
    expect(del.request.method).toBe('DELETE');
    del.flush(null, { status: 204, statusText: 'No Content' });
    await remove;
    TestBed.tick();
    http.expectOne('/api/auth/me/').flush({ login_enabled: true, user: null });
  });

  it('saves the profile without another request', async () => {
    await answer(PLAYER);
    const save = auth.saveProfile({ ingame_name: 'GetheR' });
    const patch = http.expectOne('/api/auth/me/');
    expect(patch.request.method).toBe('PATCH');
    expect(patch.request.body).toEqual({ ingame_name: 'GetheR' });
    patch.flush({ ...PLAYER, user: { ...PLAYER.user!, ingame_name: 'GetheR' } });
    await save;
    expect(auth.user()?.ingame_name).toBe('GetheR');
  });

  describe('the language switch', () => {
    const player = (lang: 'sk' | 'cs'): Me => ({ ...PLAYER, user: { ...PLAYER.user!, lang } });
    // no whenStable(): the PATCH stays pending until the test answers it
    const settle = async () => {
      for (let round = 0; round < 2; round++) {
        TestBed.tick();
        await new Promise((resolve) => setTimeout(resolve));
      }
    };

    it('a language picked before the player is known wins over the profile and is saved to it', async () => {
      auth.followLang('cs');
      TestBed.tick();
      http.expectOne('/api/auth/me/').flush(player('sk'));
      await settle();
      // App reads this once and would load the page again in the old language
      expect(auth.user()?.lang).toBe('cs');
      const patch = http.expectOne('/api/auth/me/');
      expect(patch.request.method).toBe('PATCH');
      expect(patch.request.body).toEqual({ lang: 'cs' });
      patch.flush(player('cs'));
      await settle();
      expect(auth.user()?.lang).toBe('cs');
    });

    it('nothing is saved for a visitor or the same language', async () => {
      auth.followLang('cs');
      await answer({ login_enabled: true, user: null });
      await settle();
      expect(auth.user()).toBeNull();
      auth.reload();
      TestBed.tick();
      http.expectOne('/api/auth/me/').flush(player('sk'));
      await settle();
      expect(auth.user()?.lang).toBe('sk');
      auth.followLang('sk');
    });
  });

  it('a refused action rejects', async () => {
    await answer(PLAYER);
    const remove = auth.deleteAccount();
    http.expectOne('/api/auth/me/').flush({ detail: 'no' }, { status: 403, statusText: 'Forbidden' });
    await expect(remove).rejects.toBeTruthy();
  });
});
