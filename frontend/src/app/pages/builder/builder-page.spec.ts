import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { SAVE_DELAY_MS } from '../tools/tool-address';
import { CommanderEntry, IndexedCommander, commanderKey, pairsOf } from '../../core/commander-index';
import { BuilderPage, OWNED_KEY, plan } from './builder-page';
import { Auth } from '../../core/auth';
import { Scroll } from '../../core/scroll';
import { Seo } from '../../core/seo';

const pic = (name: string) => ({ name, icon: `/static/guides/commanders/${commanderKey(name)}.webp` });
const entry = (slug: string, role: CommanderEntry['role'], partners: string[], context = ''): CommanderEntry => ({
  slug,
  category: 'commanderi',
  title_sk: `Návod ${slug}`,
  title_cs: `Návod CZ ${slug}`,
  role,
  partners: partners.map(pic),
  context_sk: context,
  context_cs: context,
});

const INDEX: IndexedCommander[] = [
  { ...pic('Achilles'), entries: [entry('cavalry-pairs', 'secondary', ['Attila'])] },
  {
    ...pic('Attila'),
    entries: [
      entry('cavalry-pairs', 'primary', ['Achilles']),
      entry('rally-pairs', 'primary', ['Achilles'], 'jazda'),
      // alternatives: two pairs
      entry('rally-pairs', 'primary', ['William Marshal', 'Subutai'], 'jazda'),
    ],
  },
  { ...pic('Subutai'), entries: [entry('rally-pairs', 'secondary', ['Attila'], 'jazda')] },
  { ...pic('Sun Tzu'), entries: [entry('f2p-and-beginner-pairs', 'solo', [], 'KvK1')] },
  { ...pic('Sun Tzu Prime'), entries: [entry('infantry-pairs', 'primary', [])] },
  { ...pic('William Marshal'), entries: [entry('rally-pairs', 'secondary', ['Attila'], 'jazda')] },
];

describe('pairs of the guides', () => {
  const pairs = pairsOf(INDEX);

  it('lists each pair once from the primary side, one per alternative, with every guide naming it', () => {
    expect(pairs.map((p) => p.key)).toEqual([
      'attila+achilles',
      'attila+william-marshal',
      'attila+subutai',
      'sun-tzu-prime+',
    ]);
    expect(pairs[0].guides.map((g) => g.slug)).toEqual(['cavalry-pairs', 'rally-pairs']);
  });

  it('needs both commanders; "anyone" only the primary; a solo commander is no pair', () => {
    expect(plan(pairs, new Set(['attila'])).ready).toEqual([]);
    expect(plan(pairs, new Set(['attila', 'achilles'])).ready.map((p) => p.key)).toEqual(['attila+achilles']);
    expect(plan(pairs, new Set(['sun-tzu-prime', 'sun-tzu'])).ready.map((p) => p.key)).toEqual(['sun-tzu-prime+']);
  });

  it('suggests the missing commander that opens the most pairs first', () => {
    const { missing } = plan(pairs, new Set(['achilles', 'william-marshal', 'subutai']));
    expect(missing.map((s) => [s.commander.name, s.pairs.length])).toEqual([['Attila', 3]]);
    const { missing: other } = plan(pairs, new Set(['attila']));
    expect(other.map((s) => s.commander.name)).toEqual(['Achilles', 'Subutai', 'William Marshal']);
  });
});

describe('BuilderPage', () => {
  // the guard of a double tap: the clock stands unless a test moves it, a busy machine changes nothing
  let now = 0;
  const later = () => (now += 1000);
  afterEach(() => vi.restoreAllMocks());

  beforeEach(() => {
    now = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => now);
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), { provide: Scroll, useValue: { scrolled: signal(false), reducedMotion: true } }, { provide: Auth, useValue: { ready: () => true, failed: () => false, user: signal({ approved: true }) } }, { provide: Seo, useValue: { set: () => undefined } }],
    });
  });

  async function render(marches: { primary: string; secondary: string }[] = [], lineups: object[] | null = []) {
    const fixture = TestBed.createComponent(BuilderPage);
    fixture.detectChanges();
    TestBed.inject(HttpTestingController).expectOne('/api/commanders/').flush(INDEX);
    TestBed.inject(HttpTestingController).expectOne('/api/me/marches/').flush({ marches });
    const field = TestBed.inject(HttpTestingController).expectOne('/api/commanders/lineups/');
    if (lineups) field.flush(lineups);
    else field.flush('', { status: 500, statusText: 'Server Error' });
    await fixture.whenStable();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  const tile = (el: HTMLElement, name: string) =>
    Array.from(el.querySelectorAll<HTMLButtonElement>('.tile')).find((b) => b.textContent?.includes(name))!;

  it('adds the commanders of the own marches, never takes away what was ticked by hand', async () => {
    localStorage.setItem(OWNED_KEY, '["subutai"]');
    // Sun Tzu is not offered here (KvK1), the secondary may be missing
    const { fixture, el } = await render([{ primary: 'Attila', secondary: 'Achilles' }, { primary: 'Sun Tzu', secondary: '' }]);
    const own = () => Array.from(el.querySelectorAll<HTMLButtonElement>('.picker__bar button')).find((b) => b.textContent?.includes('Pridať z mojich marchov'));
    own()!.click();
    await fixture.whenStable();
    expect(JSON.parse(localStorage.getItem(OWNED_KEY)!)).toEqual(['achilles', 'attila', 'subutai']);
    expect(own()).toBeUndefined();
    // the second tap of a double tap lands on 'clear', which took its place
    const clear = el.querySelector<HTMLButtonElement>('.picker__bar button')!;
    clear.click();
    await fixture.whenStable();
    expect(JSON.parse(localStorage.getItem(OWNED_KEY)!)).toHaveLength(3);
    later();
    tile(el, 'Attila').click();
    await fixture.whenStable();
    expect(own()).toBeDefined();
  });

  it('offers who the line-ups name even if hidden elsewhere; the numbers set survive clear and undo', async () => {
    localStorage.setItem(OWNED_KEY, '["achilles","attila"]');
    const pair = { primary: [pic('Attila')], secondary: [pic('Achilles')] };
    const hidden = { primary: [pic('Sun Tzu')], secondary: [pic('Subutai')] };
    const guide = { troop: 'cavalry', slug: 'cavalry-pairs', category: 'commanderi', title_sk: 'Jazda', title_cs: 'Jízda', pairs: [pair], lineups: [[pair, hidden]] };
    const { fixture, el } = await render([], [guide]);
    const count = () => el.querySelector('.mix__count')?.textContent;
    const bar = async () => {
      later();
      el.querySelector<HTMLButtonElement>('.picker__bar button')!.click();
      await fixture.whenStable();
    };
    expect(tile(el, 'Sun Tzu')).toBeTruthy();
    expect([count(), el.querySelector('.row__name')?.textContent]).toEqual(['2', 'Attila + Achilles']);
    el.querySelectorAll<HTMLButtonElement>('.mix__btn')[1].click();
    await fixture.whenStable();
    await bar();
    expect(el.querySelector('app-line-up')).toBeNull();
    await bar();
    // the second tap of a double tap on 'undo' lands on 'clear'
    el.querySelector<HTMLButtonElement>('.picker__bar button')!.click();
    await fixture.whenStable();
    expect(count()).toBe('3');
    // the address keeps them for a reload and for the way back from a guide
    await new Promise((done) => setTimeout(done, SAVE_DELAY_MS + 50));
    await vi.waitFor(() => expect(TestBed.inject(Router).url).toContain('m=3.0.0'), { timeout: 4000 });
    fixture.componentRef.setInput('m', '1.0.0');
    await fixture.whenStable();
    expect(count()).toBe('1');
  });

  it('works without the line-ups when their API fails', async () => {
    localStorage.setItem(OWNED_KEY, '["achilles","attila"]');
    const { el } = await render([], null);
    expect(el.querySelector('app-line-up')).toBeNull();
    expect(el.querySelector('.cards')).not.toBeNull();
  });

  it('ticked in another tab meanwhile: a choice here goes on from it', async () => {
    const { fixture, el } = await render();
    localStorage.setItem(OWNED_KEY, '["achilles"]');
    window.dispatchEvent(new StorageEvent('storage', { key: OWNED_KEY }));
    await fixture.whenStable();
    tile(el, 'Attila').click();
    await fixture.whenStable();
    expect(localStorage.getItem(OWNED_KEY)).toBe('["achilles","attila"]');
  });

  it('toggles owned commanders, shows the pairs to field and remembers the choice in this browser', async () => {
    const { fixture, el } = await render();
    expect(el.textContent).toContain('Začni tým');
    // no gatherers and no KvK1 / KvK2 commanders (Sun Tzu) in the grid
    const names = Array.from(el.querySelectorAll('.tile__name'), (n) => n.textContent);
    expect(names).not.toContain('Sun Tzu');
    expect(names).toContain('Sun Tzu Prime');

    tile(el, 'Attila').click();
    tile(el, 'Achilles').click();
    await fixture.whenStable();
    expect(tile(el, 'Attila').getAttribute('aria-pressed')).toBe('true');
    expect(el.textContent).toContain('2 označení commanderi');
    expect(el.querySelector('.cards .card__name')?.textContent?.trim()).toBe('Attila + Achilles');
    // the guide is a link once, over its pairs
    const guide = el.querySelector<HTMLAnchorElement>('.ready__guide a')!;
    expect(el.querySelectorAll('.ready__guide + .cards a[href="' + guide.getAttribute('href') + '"]').length).toBe(0);
    expect(el.textContent).toContain('pridá 1 pár');
    expect(JSON.parse(localStorage.getItem(OWNED_KEY)!)).toEqual(['achilles', 'attila']);

    // a double tap: both clicks come before the button changes
    const clear = el.querySelector<HTMLButtonElement>('.pill-btn')!;
    clear.click();
    clear.click();
    await fixture.whenStable();
    expect(localStorage.getItem(OWNED_KEY)).toBeNull();
    expect(el.textContent).toContain('Začni tým');

    // one wrong tap: the whole choice is back
    const undo = el.querySelector<HTMLButtonElement>('.pill-btn')!;
    expect(undo.textContent).toBe('Vrátiť výber');
    // the second tap of a double tap does not bring it back
    undo.click();
    await fixture.whenStable();
    expect(localStorage.getItem(OWNED_KEY)).toBeNull();
    later();
    undo.click();
    await fixture.whenStable();
    expect(JSON.parse(localStorage.getItem(OWNED_KEY)!)).toEqual(['achilles', 'attila']);
    expect(el.textContent).not.toContain('Vrátiť výber');
  });

  it('restores the saved choice and filters the list without diacritics', async () => {
    localStorage.setItem(OWNED_KEY, JSON.stringify(['sun-tzu-prime']));
    const { fixture, el } = await render();
    expect(el.textContent).toContain('Sun Tzu Prime + ktokoľvek');

    const input = el.querySelector<HTMLInputElement>('#builder-filter')!;
    input.value = 'atti';
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(Array.from(el.querySelectorAll('.tile'), (b) => b.textContent?.trim())).toEqual(['Attila']);
  });
});
