import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { apiRetry } from './api-retry';

describe('apiRetry (a deploy: the web answers before the API)', () => {
  let http: HttpTestingController;
  let client: HttpClient;

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(withInterceptors([apiRetry])), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    client = TestBed.inject(HttpClient);
  });

  afterEach(() => {
    http.verify();
    vi.useRealTimers();
  });

  const down = (url: string, status = 502) => http.expectOne(url).flush('down', { status, statusText: 'x' });

  it('reads again until the API is back', () => {
    let got: unknown;
    client.get('/api/marches/').subscribe((data) => (got = data));
    for (let i = 0; i < 5; i++) {
      down('/api/marches/');
      http.expectNone('/api/marches/');
      vi.advanceTimersByTime(3000);
    }
    http.expectOne('/api/marches/').flush([1]);
    expect(got).toEqual([1]);
  });

  it('gives up after a while', () => {
    let failed = 0;
    client.get('/api/marches/').subscribe({ error: (e) => (failed = e.status) });
    for (let i = 0; i < 12; i++) {
      down('/api/marches/');
      vi.advanceTimersByTime(3000);
    }
    expect(failed).toBe(0);
    down('/api/marches/');
    expect(failed).toBe(502);
  });

  it('a slow server is not asked again and again', () => {
    let failed = 0;
    client.get('/api/marches/').subscribe({ error: (e) => (failed = e.status) });
    vi.advanceTimersByTime(30_000); // gunicorn gave the request up
    down('/api/marches/');
    vi.advanceTimersByTime(3000);
    vi.advanceTimersByTime(30_000);
    down('/api/marches/');
    expect(failed).toBe(502);
  });

  it('a save, another error and another address fail at once', () => {
    const failed: number[] = [];
    const error = (e: { status: number }) => failed.push(e.status);
    client.post('/api/marches/', {}).subscribe({ error });
    down('/api/marches/');
    client.get('/api/marches/').subscribe({ error });
    down('/api/marches/', 500);
    client.get('/uploads/x.json').subscribe({ error });
    down('/uploads/x.json');
    expect(failed).toEqual([502, 500, 502]);
  });

  it('without any answer it tries twice more', () => {
    let failed = false;
    client.get('/api/links/').subscribe({ error: () => (failed = true) });
    for (let i = 0; i < 3; i++) {
      expect(failed).toBe(false);
      http.expectOne('/api/links/').error(new ProgressEvent('error'));
      vi.advanceTimersByTime(3000);
    }
    expect(failed).toBe(true);
  });
});
