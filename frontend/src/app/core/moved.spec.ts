import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { NotFound } from '../pages/not-found/not-found';
import { movedPage, movedUrl } from './moved';

describe('addresses from before 24. 12. 2026', () => {
  it('knows the new address of every old page, with its language, query and section', () => {
    expect(movedUrl('/o-nas')).toBe('/about');
    expect(movedUrl('/cz/o-nas#migracia')).toBe('/cz/about#migracia');
    expect(movedUrl('/kalendar?event=5&on=2026-10-14')).toBe('/calendar?event=5&on=2026-10-14');
    expect(movedUrl('/navody')).toBe('/guides');
    expect(movedUrl('/navody/vybava')).toBe('/guides/equipment');
    expect(movedUrl('/cz/navody/commanderi/pary-pre-jazdu')).toBe('/cz/guides/commanders/pary-pre-jazdu');
    expect(movedUrl('/navody/tipy/crystal-tech?krok=3')).toBe('/guides/tips/crystal-tech?krok=3');
    expect(movedUrl('/nastroje/akcne-body?ap=500')).toBe('/tools/action-points?ap=500');
    expect(movedUrl('/cz/nastroje/skiny')).toBe('/cz/tools/skins');
    expect(movedUrl('/nastroje/par?commander=attila')).toBe('/tools/pair-finder?commander=attila');
    expect(movedUrl('/nastroje/co-mozem-postavit')).toBe('/tools/what-can-i-build');
    expect(movedUrl('/cz/nastroje/migracia')).toBe('/cz/tools/migration');
    expect(movedUrl('/nastroje/crystal-tech')).toBe('/tools/crystal-tech');
    expect(movedUrl('/sien-slavy?tab=upravit')).toBe('/hall-of-fame?tab=upravit');
    expect(movedUrl('/ochrana-udajov/')).toBe('/privacy');
    expect(movedUrl('/navody/constructor')).toBe('/guides/constructor');
    // the rest of the table, as in frontend/nginx/default.conf.template (map $kd_moved)
    for (const [old, now] of Object.entries({
      podmienky: 'terms',
      ucet: 'account',
      pripomienky: 'reminders',
      slovnik: 'glossary',
      novinky: 'news',
      nastroje: 'tools',
      marche: 'marches',
      vyhodnocovanie: 'evaluation',
      hraci: 'players',
      priestupky: 'violations',
      dizajn: 'design',
      'nastroje/hlavy': 'tools/heads',
      'nastroje/materialy': 'tools/materials',
      'nastroje/armamenty': 'tools/armaments',
      'navody/eventy': 'guides/events',
    })) {
      expect(movedUrl(`/${old}`)).toBe(`/${now}`);
    }
  });

  it('leaves every other address alone', () => {
    for (const url of ['/', '/cz', '/about', '/guides/equipment', '/kvk', '/forum', '/xyz', '/cz/xyz', '/navody-x', '/constructor', '/cz/toString']) {
      expect(movedUrl(url), url).toBeNull();
    }
  });

  it('a click on an old link inside the app lands on the new page, an unknown address stays a 404', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'guides/:category/:slug', children: [] },
          { path: '**', component: NotFound, canActivate: [movedPage] },
        ]),
      ],
    });
    const router = TestBed.inject(Router);

    await router.navigateByUrl('/navody/eventy/zenith-of-power?x=1#top');
    expect(router.url).toBe('/guides/events/zenith-of-power?x=1#top');

    await router.navigateByUrl('/neexistuje');
    expect(router.url).toBe('/neexistuje');
  });
});
