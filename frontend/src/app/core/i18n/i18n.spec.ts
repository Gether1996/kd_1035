import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { cs } from './cs';
import { en } from './en';
import { I18n, loadDict, parseUrl, withOverrides } from './i18n';
import { texts as csOf1035 } from './pack/cs';
import { texts as skOf1035 } from './pack/sk';
import { pick } from './pick';
import { sk } from './sk';

describe('parseUrl', () => {
  it('maps addresses to language, page and language-free path', () => {
    expect(parseUrl('/')).toEqual({ lang: 'sk', page: 'home', rest: '' });
    expect(parseUrl('/#guides')).toEqual({ lang: 'sk', page: 'home', rest: '' });
    expect(parseUrl('/o-nas')).toEqual({ lang: 'sk', page: 'about', rest: '/o-nas' });
    expect(parseUrl('/cz')).toEqual({ lang: 'cs', page: 'home', rest: '' });
    expect(parseUrl('/cz/')).toEqual({ lang: 'cs', page: 'home', rest: '' });
    expect(parseUrl('/cz/o-nas?ref=fb')).toEqual({ lang: 'cs', page: 'about', rest: '/o-nas' });
    expect(parseUrl('/podmienky')).toEqual({ lang: 'sk', page: 'terms', rest: '/podmienky' });
    expect(parseUrl('/cz/podmienky/')).toEqual({ lang: 'cs', page: 'terms', rest: '/podmienky' });
    expect(parseUrl('/ochrana-udajov')).toEqual({ lang: 'sk', page: 'privacy', rest: '/ochrana-udajov' });
    expect(parseUrl('/cz/ochrana-udajov')).toEqual({ lang: 'cs', page: 'privacy', rest: '/ochrana-udajov' });
    expect(parseUrl('/navody')).toEqual({ lang: 'sk', page: 'guideHub', rest: '/navody' });
    expect(parseUrl('/cz/navody/')).toEqual({ lang: 'cs', page: 'guideHub', rest: '/navody' });
    expect(parseUrl('/navody/vybava')).toEqual({ lang: 'sk', page: 'guides', rest: '/navody/vybava' });
    expect(parseUrl('/cz/navody/eventy/mge')).toEqual({ lang: 'cs', page: 'guide', rest: '/navody/eventy/mge' });
    expect(parseUrl('/czech')).toEqual({ lang: 'sk', page: 'home', rest: '/czech' });
    expect(parseUrl('/ucet?login=error')).toEqual({ lang: 'sk', page: 'account', rest: '/ucet' });
    expect(parseUrl('/cz/ucet')).toEqual({ lang: 'cs', page: 'account', rest: '/ucet' });
    expect(parseUrl('/kalendar')).toEqual({ lang: 'sk', page: 'calendar', rest: '/kalendar' });
    expect(parseUrl('/cz/kalendar/?event=4')).toEqual({ lang: 'cs', page: 'calendar', rest: '/kalendar' });
    expect(parseUrl('/kalendar/2026')).toEqual({ lang: 'sk', page: 'home', rest: '/kalendar/2026' });
  });
});

describe('I18n.path', () => {
  it('builds the address of a fixed page in either language', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const i18n = TestBed.inject(I18n);
    expect(i18n.path('calendar')).toBe('/kalendar');
    expect(i18n.path('calendar', 'cs')).toBe('/cz/kalendar');
    expect(i18n.path('home', 'cs')).toBe('/cz');
    expect(i18n.path('home')).toBe('/');
  });
});

describe('dictionaries', () => {
  // same keys and the same number of list items in both languages
  const shape = (value: unknown): unknown =>
    typeof value === 'object' && value !== null
      ? Object.fromEntries(Object.entries(value).map(([k, v]) => [k, shape(v)]))
      : typeof value;

  it('SK, CZ and EN have identical structure', () => {
    expect(shape(cs)).toEqual(shape(sk));
    expect(shape(en)).toEqual(shape(sk));
  });

  it('are true of any kingdom: nothing about Slovaks and Czechs, KD 1035 or its people', () => {
    // such a sentence belongs to the pack: instances/kd1035/texts.json (then node scripts/instance.mjs ../instances/kd1035)
    // the languages by name are fine (the switch, the event's "Názov (CZ)", the data protection offices)
    const claims = /CZ\/SK|CS35|Slovák|Slovac|Čech[^a-z]|Češi|Czechs?\b|slovensk\S*[ -](a |či |alebo )?česk|česk\S*[ -](a |nebo )?slovensk|překladač|prekladač|1035|R4 kráľovstva \{kd\}|R4 království \{kd\}/;
    const found = (value: unknown): string[] =>
      typeof value === 'string'
        ? claims.test(value) ? [value] : []
        : value && typeof value === 'object' ? Object.values(value).flatMap(found) : [];
    for (const lang of ['sk', 'cs', 'en'] as const) expect(found({ sk, cs, en }[lang]), lang).toEqual([]);
  });

  it('KD 1035 says its own over them (instances/kd1035/texts.json)', async () => {
    expect(shape(withOverrides(sk, skOf1035))).toEqual(shape(sk));
    expect(shape(withOverrides(cs, csOf1035))).toEqual(shape(sk));
    const [slovak, czech] = [await loadDict('sk'), await loadDict('cs')];
    expect(slovak.hero.tagline).toBe('Jediné čisto slovensko-české kráľovstvo v hre.');
    expect(czech.intro.title).toBe('Jedno království. Dva národy.');
    expect(JSON.stringify(slovak.aboutPage.sections)).toContain('[CS35] CZ/SK Legends');
    // one item of a list by its index, the rest of the list stays
    expect(slovak.privacyPage.sections[0].text).toContain('Gether, R4 kráľovstva 1035');
    expect(slovak.privacyPage.sections.length).toBe(sk.privacyPage.sections.length);
    expect(czech.privacyPage.sections[1].text).toBe(cs.privacyPage.sections[1].text);
    expect(JSON.stringify(slovak.privacyPage)).toContain('kd1035.lang');
    expect(JSON.stringify(czech)).not.toMatch(/\{(kd|id)\}/);
  });

  it('have no empty texts', () => {
    const texts = (value: unknown): string[] =>
      typeof value === 'string' ? [value] : Object.values(value as object).flatMap(texts);
    for (const dict of [sk, cs]) {
      expect(texts(dict).filter((t) => !t.trim())).toEqual([]);
    }
    // English has no koruna hint next to the € amounts of the KvK survey
    const { czk, ...survey } = en.kvk.survey;
    expect(Object.values(czk).every((t) => t === '')).toBe(true);
    expect(texts({ ...en, kvk: { ...en.kvk, survey } }).filter((t) => !t.trim())).toEqual([]);
  });

  it('English names the kingdom only through {kd}', () => {
    expect(JSON.stringify(en)).not.toContain('1035');
    expect(JSON.stringify(en)).toContain('{kd}');
  });

  it('the {kd} of a loaded dictionary is the number of this kingdom', async () => {
    const dict = await loadDict('en');
    expect(dict.footer.fanSite).toContain('1035');
    expect(JSON.stringify(dict)).not.toContain('{kd}');
  });
});

describe('pick', () => {
  it('takes the text in the language, else the default language, else any filled in', () => {
    const item = { name_sk: 'Ruiny', name_cs: 'Ruiny CZ', name_en: '' };
    expect(pick(item, 'name', 'cs')).toBe('Ruiny CZ');
    expect(pick(item, 'name', 'sk')).toBe('Ruiny');
    expect(pick(item, 'name', 'en')).toBe('Ruiny');
    expect(pick({ name_sk: '', name_cs: 'Jen CZ' }, 'name', 'sk')).toBe('Jen CZ');
    expect(pick(null, 'name', 'sk')).toBe('');
  });
});
