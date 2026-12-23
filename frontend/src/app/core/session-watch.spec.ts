import { ApplicationRef } from '@angular/core';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Auth, Me } from './auth';
import { sessionWatch } from './session-watch';

const PLAYER = { login_enabled: true, user: { discord_id: '1', name: 'Nelly' } } as Me;
const NOBODY: Me = { login_enabled: true, user: null };

describe('sessionWatch', () => {
  it('a refused save asks whether the session still lives; the player stays on the page until signed in again', async () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(withInterceptors([sessionWatch])), provideHttpClientTesting(), provideRouter([])],
    });
    const auth = TestBed.inject(Auth);
    const http = TestBed.inject(HttpTestingController);
    TestBed.tick();
    http.expectOne('/api/auth/me/').flush(PLAYER);
    await TestBed.inject(ApplicationRef).whenStable();
    const save = (status: number) => {
      let failed = 0;
      TestBed.inject(HttpClient).patch('/api/marches/1/', {}).subscribe({ error: (e) => (failed = e.status) });
      http.expectOne('/api/marches/1/').flush({}, { status, statusText: 'x' });
      expect(failed).toBe(status); // the form still says it was not saved
    };

    save(500);
    http.expectNone('/api/auth/me/');
    save(403); // refused for another reason: still signed in
    http.expectOne('/api/auth/me/').flush(PLAYER);
    expect(auth.signedOut()).toBe(false);
    const same = auth.user();

    save(403); // the approval taken back meanwhile: the page learns it
    http.expectOne('/api/auth/me/').flush({ ...PLAYER, user: { ...PLAYER.user, approved: false } });
    expect(same).not.toBe(auth.user());
    expect(auth.user()?.approved).toBe(false);

    save(403);
    http.expectOne('/api/auth/me/').flush(NOBODY);
    expect(auth.signedOut()).toBe(true);
    expect(auth.user()?.name).toBe('Nelly');

    // signed in again in another tab
    document.dispatchEvent(new Event('visibilitychange'));
    http.expectOne('/api/auth/me/').flush(PLAYER);
    expect(auth.signedOut()).toBe(false);
    http.verify();
  });

  it('signed out and in again in the same tab: the bar does not come back', async () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(withInterceptors([sessionWatch])), provideHttpClientTesting(), provideRouter([])],
    });
    const auth = TestBed.inject(Auth);
    const http = TestBed.inject(HttpTestingController);
    TestBed.tick();
    http.expectOne('/api/auth/me/').flush(PLAYER);
    await TestBed.inject(ApplicationRef).whenStable();
    auth.checkSession();
    http.expectOne('/api/auth/me/').flush(NOBODY);
    expect(auth.signedOut()).toBe(true);

    const out = auth.logout();
    http.expectOne('/api/auth/logout/').flush(null);
    await out;
    TestBed.tick();
    http.expectOne('/api/auth/me/').flush(NOBODY);
    await TestBed.inject(ApplicationRef).whenStable();
    expect(auth.user()).toBeNull();
    const signIn = auth.signIn('Nelly', 'x');
    http.expectOne('/api/auth/local/login/').flush({ ...PLAYER });
    await signIn;
    expect(auth.user()?.name).toBe('Nelly');
    expect(auth.signedOut()).toBe(false);
  });
});
