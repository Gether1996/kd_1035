import { signal } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Scroll } from '../../../core/scroll';
import { KingdomApi } from '../../../core/api';
import { Hero } from './hero';

describe('Hero – the main button', () => {
  /** where it leads after /api/links/ answered */
  const target = async (links: object[] | null) => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: Scroll, useValue: { scrolled: signal(false), reducedMotion: true, onFrame: () => () => {} } },
      ],
    });
    const fixture = TestBed.createComponent(Hero);
    TestBed.inject(KingdomApi);
    fixture.detectChanges();
    const request = TestBed.inject(HttpTestingController).expectOne('/api/links/');
    if (links) request.flush(links);
    else request.flush('down', { status: 502, statusText: 'Bad Gateway' });
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
    return (fixture.nativeElement as HTMLElement).querySelector('.btn--gold')!.getAttribute('href');
  };

  it('leads to the links', async () => expect(await target([{ platform: 'discord', url: 'https://discord.gg/x' }])).toBe('/#community'));
  it('a kingdom without links: to its leadership', async () => expect(await target([])).toBe('/#alliance'));
  it('the API is down: to the section that is there without it', async () => expect(await target(null)).toBe('/#community'));
});
