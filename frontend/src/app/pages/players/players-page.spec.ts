import { signal } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { Auth } from '../../core/auth';
import { Scroll } from '../../core/scroll';
import { PlayersPage } from './players-page';

function open(user: object | null, failed = false): HTMLElement {
  const accountLink = () => ({ path: '/account', query: { next: '/players' } });
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      provideHttpClient(),
      provideHttpClientTesting(),
      { provide: Scroll, useValue: { onFrame: () => () => undefined } },
      { provide: Auth, useValue: { ready: signal(true), failed: () => failed, user: signal(user), accountLink } },
    ],
  });
  const fixture = TestBed.createComponent(PlayersPage);
  fixture.detectChanges();
  return fixture.nativeElement;
}

describe("PlayersPage – the link of the bot's message about a new player", () => {
  it('signed out: a way to sign in and come back', () => {
    expect(open(null).querySelector('.state a')?.getAttribute('href')).toBe('/account?next=%2Fplayers');
  });

  it('an outage is not "only the superadmin"', () => {
    expect(open(null, true).querySelector('.state')?.textContent).toContain('nepodarilo');
  });

  it('another player is told whose list it is', () => {
    const state = open({ is_superuser: false }).querySelector('.state')!;
    expect(state.textContent).toContain('iba superadmin');
    expect(state.querySelector('a')).toBeNull();
  });
});
