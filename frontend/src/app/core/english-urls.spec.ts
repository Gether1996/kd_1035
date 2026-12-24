import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, UrlSerializer, provideRouter } from '@angular/router';
import { EnglishUrlSerializer, englishUrl } from './english-urls';

@Component({ template: '' })
class Page {}

describe('englishUrl', () => {
  it.each([
    ['/marches?tab=hraci', '/marches?tab=players'],
    ['/cz/marches?cmd=Attila&hrac=5', '/cz/marches?cmd=Attila&player=5'],
    ['/kvk?tab=prihlasky&online=a%3Db&hrac=12', '/kvk?tab=signups&online=a%3Db&player=12'],
    ['/evaluation?tab=premenne', '/evaluation?tab=settings'],
    ['/evaluation?tab=vybava&hrac=2', '/evaluation?tab=equipment&player=2'],
    ['/hall-of-fame?tab=upravit', '/hall-of-fame?tab=edit'],
    ['/violations?tab=sprava', '/violations?tab=manage'],
    ['/guides?q=x&typ=garrison', '/guides?q=x&type=garrison'],
    ['/glossary#migracia', '/glossary#migration'],
    ['/forum?vlakno=3', '/forum?thread=3'],
    ['/reminders#budiky', '/reminders#alarms'],
    ['/cz/about#migracia', '/cz/about#migration'],
    ['/guides#najdi-par', '/guides#pair-finder'],
    ['/account?next=%2Fkvk#meno', '/account?next=%2Fkvk#game-name'],
  ])('%s → %s', (from, to) => {
    expect(englishUrl(from)).toBe(to);
    expect(englishUrl(to)).toBe(to);
  });

  it.each(['/', '/kvk#migracia', '/calendar?event=5&on=2026-10-14', '/x?tab=constructor#constructor', '/marches?tab', '/a?b=1&b=2#'])(
    'leaves %s alone',
    (url) => expect(englishUrl(url)).toBe(url),
  );

  it('the router reads an old link as the new address', async () => {
    TestBed.configureTestingModule({
      providers: [provideRouter([{ path: 'marches', component: Page }]), { provide: UrlSerializer, useClass: EnglishUrlSerializer }],
    });
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/marches?tab=hraci&hrac=5');
    expect(router.url).toBe('/marches?tab=players&player=5');
  });
});
