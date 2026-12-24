import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it, vi } from 'vitest';
import { PlayersAdmin } from './players-admin';

const settle = async (fixture: { detectChanges(): void }) => {
  await new Promise((resolve) => setTimeout(resolve));
  fixture.detectChanges();
};

describe('PlayersAdmin – the power lock and players without Discord', () => {
  const row = {
    ...{ id: 5, name: 'Bobo', ingame_name: 'Bobo', avatar_url: '', local: true, approved: false, superuser: false, reviewer: false },
    ...{ evaluation_settings: false, inactive: false, created_at: '2026-10-01T12:00:00Z', last_login: null, marches: 0, issues: 0, kvk: [] },
  };
  async function open() {
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(PlayersAdmin);
    fixture.detectChanges();
    http.expectOne('/api/kvk/reviewers/').flush({ players: [row], auto_approve: false, power_locked: false });
    await settle(fixture);
    return { http, fixture, el: fixture.nativeElement as HTMLElement };
  }

  it('locks the power for everyone; a failed switch goes back and says so', async () => {
    const { http, fixture, el } = await open();
    const lock = el.querySelector<HTMLInputElement>('[aria-labelledby="power-lock-label"]')!;
    lock.click();
    const put = http.expectOne((r) => r.method === 'PUT' && r.url === '/api/kvk/reviewers/power-lock/');
    expect(put.request.body).toEqual({ power_locked: true });
    put.flush({ power_locked: true });
    await settle(fixture);
    expect(lock.checked).toBe(true);
    lock.click();
    http.expectOne((r) => r.method === 'PUT').flush(null, { status: 500, statusText: 'Server Error' });
    await settle(fixture);
    expect(lock.checked).toBe(true);
    expect(el.querySelector('.is-error')).not.toBeNull();
  });

  it('says when the number of the waiting players changed, not for the other switches', async () => {
    const { http, fixture, el } = await open();
    let changed = 0;
    fixture.componentInstance.waitingChanged.subscribe(() => changed++);
    const flip = async (n: number) => {
      el.querySelectorAll<HTMLInputElement>('.reviewer .switch')[n].click();
      http.expectOne((r) => r.method !== 'GET').flush({});
      await settle(fixture);
    };
    await flip(1); // R4
    expect(changed).toBe(0);
    await flip(0); // approved
    expect(changed).toBe(1);
  });

  it('a list asked for by the click that came back to the window does not switch a save back', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const { fixture, http, el } = await open();
    vi.setSystemTime(Date.now() + 60_000);
    document.dispatchEvent(new Event('visibilitychange'));
    TestBed.tick();
    const old = http.expectOne('/api/kvk/reviewers/');
    const box = el.querySelector<HTMLInputElement>('[aria-labelledby="power-lock-label"]')!;
    box.click();
    expect(old.cancelled).toBe(true);
    http.expectOne((r) => r.method === 'PUT').flush({ power_locked: true });
    await settle(fixture);
    expect(box.checked).toBe(true);
    vi.useRealTimers();
  });

  it('gives a code for a new password and deletes a waiting player on the second click', async () => {
    const { http, fixture, el } = await open();
    el.querySelector<HTMLButtonElement>('.reviewer__local .pill-btn')!.click();
    http.expectOne((r) => r.method === 'POST' && r.url.includes('/5/')).flush({ code: '7KQF-2MPX', until: '2026-12-24T12:00:00Z' });
    await settle(fixture);
    expect(el.querySelector('.reviewer__code strong')?.textContent).toBe('7KQF-2MPX');
    const remove = () => el.querySelector<HTMLButtonElement>('.reviewer__local .danger')!;
    remove().click();
    await settle(fixture);
    http.expectNone((r) => r.method === 'DELETE');
    remove().click();
    http.expectOne((r) => r.method === 'DELETE' && r.url.includes('/5/')).flush(null);
    await settle(fixture);
    expect(el.querySelector('.reviewer')).toBeNull();
  });
});
