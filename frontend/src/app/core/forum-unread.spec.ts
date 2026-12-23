import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Auth } from './auth';
import { ForumUnreadCount } from './forum-unread';

describe('ForumUnreadCount', () => {
  const user = signal<object | null>(null);

  it('asks for signed-in players only, once per opened page', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([{ path: '**', children: [] }]),
        { provide: Auth, useValue: { user } },
      ],
    });
    TestBed.inject(ForumUnreadCount);
    const http = TestBed.inject(HttpTestingController);
    TestBed.tick();
    await TestBed.inject(Router).navigateByUrl('/kalendar');
    http.expectNone((r) => r.url === '/api/forum/');

    user.set({});
    TestBed.tick();
    await TestBed.inject(Router).navigateByUrl('/navody');
    http.expectOne((r) => r.url === '/api/forum/').flush({ threads: [] });
  });
});
