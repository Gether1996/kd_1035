import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { Scroll } from '../../core/scroll';

describe('ToolsPage', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter(routes, withComponentInputBinding()), { provide: Scroll, useValue: { scrolled: signal(false), reducedMotion: true } }],
    });
  });

  it('every tool has its own page under /nastroje (Gether 24. 12. 2026)', async () => {
    const harness = await RouterTestingHarness.create('/nastroje');
    const links = Array.from(harness.routeNativeElement!.querySelectorAll('a.tool'), (a) => a.getAttribute('href')!);
    expect(links.length).toBe(9);
    for (const link of links) {
      expect(link).toMatch(/^\/nastroje\/[a-z-]+$/);
      await harness.navigateByUrl(link);
      expect(TestBed.inject(Router).url).toBe(link);
      expect(harness.routeNativeElement?.querySelector('h1')?.textContent?.trim(), link).toBeTruthy();
      expect(harness.routeNativeElement?.querySelector('app-not-found-links'), link).toBeNull();
    }
  });

  it('a shared address of the finder from before opens it in the tools, in its language', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/navody?commander=attila');
    expect(TestBed.inject(Router).url).toBe('/nastroje/par?commander=attila');
    await harness.navigateByUrl('/cz/navody?commander=attila');
    expect(TestBed.inject(Router).url).toBe('/cz/nastroje/par?commander=attila');
    await harness.navigateByUrl('/navody?q=attila');
    expect(TestBed.inject(Router).url).toBe('/navody?q=attila');
  });
});
