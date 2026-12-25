import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { FinderPage } from './finder-page';
import { CommanderEntry, IndexedCommander, commanderKey } from '../../core/commander-index';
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
      entry('cavalry-pairs', 'primary', ['William Marshal'], 'Tri armády'),
      entry('rally-pairs', 'primary', ['William Marshal'], 'jazda'),
      entry('rally-pairs', 'secondary', ['Subutai'], 'jazda'),
    ],
  },
  { ...pic('Sun Quan'), entries: [entry('f2p-and-beginner-pairs', 'solo', [], 'KvK1')] },
  // epic and KvK1 – never offered (core/hidden-commanders.ts)
  { ...pic('Sun Tzu'), entries: [entry('f2p-and-beginner-pairs', 'solo', [], 'KvK1')] },
  { ...pic('Sun Tzu Prime'), entries: [entry('infantry-pairs', 'primary', [])] },
];

describe('FinderPage', () => {
  beforeEach(() => {
    // jsdom has no layout: the highlighted option is scrolled into the list's view
    Element.prototype.scrollIntoView = vi.fn();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), { provide: Scroll, useValue: { scrolled: signal(false), reducedMotion: true } }, { provide: Auth, useValue: { ready: () => true, failed: () => false, user: signal({ approved: true }) } }, { provide: Seo, useValue: { set: () => undefined } }],
    });
  });

  async function render(commander?: string, fail = false) {
    const fixture = TestBed.createComponent(FinderPage);
    if (commander) fixture.componentRef.setInput('commander', commander);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fixture.detectChanges();
    const req = TestBed.inject(HttpTestingController).expectOne('/api/commanders/');
    if (fail) req.flush('down', { status: 500, statusText: 'Server Error' });
    else req.flush(INDEX);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const input = el.querySelector<HTMLInputElement>('input[role="combobox"]');
    return { fixture, el, input, navigate };
  }

  const options = (el: HTMLElement) => Array.from(el.querySelectorAll('[role="option"]'), (o) => o.textContent?.trim());
  const press = (input: HTMLInputElement, key: string) =>
    input.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));

  it('leaving the field: the pairs shown always belong to the name in it', async () => {
    const { fixture, input, navigate } = await render('attila');
    const leave = async (value: string) => {
      input!.value = value;
      input!.dispatchEvent(new Event('input'));
      await fixture.whenStable();
      input!.dispatchEvent(new Event('blur'));
      await fixture.whenStable();
      return input!.value;
    };
    // hidden from the picker: back to the chosen one, never Attila's pairs under another name
    expect(await leave('Sun Tzu')).toBe('Attila');
    expect(navigate).not.toHaveBeenCalled();
    // a whole name typed is a choice
    expect(await leave('sun quan')).toBe('Sun Quan');
    expect(navigate.mock.lastCall?.[1]?.queryParams).toEqual({ commander: 'sun-quan' });
    await leave('');
    expect(navigate.mock.lastCall?.[1]?.queryParams).toEqual({ commander: null });
  });

  it('offers matching commanders as a keyboard-operable listbox and keeps the choice in ?commander=', async () => {
    const { fixture, el, input, navigate } = await render();
    expect(input!.getAttribute('aria-expanded')).toBe('false');
    expect(input!.getAttribute('aria-controls')).toBe('finder-options');
    expect(el.querySelector('#finder-options')?.getAttribute('role')).toBe('listbox');

    input!.value = 'SUN';
    input!.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(input!.getAttribute('aria-expanded')).toBe('true');
    // Sun Tzu (epic, KvK1) is not offered – only the meta commanders (core/hidden-commanders.ts)
    expect(options(el)).toEqual(['Sun Quan', 'Sun Tzu Prime']);
    expect(input!.getAttribute('aria-activedescendant')).toBe('finder-option-0');

    press(input!, 'ArrowDown');
    await fixture.whenStable();
    expect(input!.getAttribute('aria-activedescendant')).toBe('finder-option-1');
    expect(el.querySelector('#finder-option-1')?.getAttribute('aria-selected')).toBe('true');

    press(input!, 'Enter');
    await fixture.whenStable();
    expect(input!.getAttribute('aria-expanded')).toBe('false');
    expect(input!.value).toBe('Sun Tzu Prime');
    expect(navigate).toHaveBeenCalledWith([], {
      queryParams: { commander: 'sun-tzu-prime' },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
  });

  it('Enter keeps the chosen commander: the opened list starts at it, not at the first name', async () => {
    const { fixture, input, navigate } = await render('sun-tzu-prime');
    expect(input!.value).toBe('Sun Tzu Prime');
    input!.click();
    await fixture.whenStable();
    expect(input!.getAttribute('aria-activedescendant')).not.toBe('finder-option-0');
    press(input!, 'Enter');
    await fixture.whenStable();
    expect(input!.value).toBe('Sun Tzu Prime');
    expect(navigate).toHaveBeenLastCalledWith([], expect.objectContaining({ queryParams: { commander: 'sun-tzu-prime' } }));
  });

  it('Enter takes the first match of what was typed, also with a commander chosen', async () => {
    const { fixture, el, input, navigate } = await render('sun-tzu-prime');
    input!.value = 'sun';
    input!.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(options(el)).toEqual(['Sun Quan', 'Sun Tzu Prime']);
    press(input!, 'Enter');
    await fixture.whenStable();
    expect(navigate).toHaveBeenLastCalledWith([], expect.objectContaining({ queryParams: { commander: 'sun-quan' } }));
  });

  it('finds a name without diacritics or from its middle; Escape closes the list, then empties the field', async () => {
    const { fixture, el, input } = await render();
    input!.value = 'til';
    input!.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(options(el)).toEqual(['Attila']);

    input!.value = 'xyz';
    input!.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(el.querySelector('.finder__empty')?.textContent).toContain('Takého commandera tu nemáme');
    // the pairs of another commander are no answer to it
    expect(el.querySelector('.result')).toBeNull();
    input!.dispatchEvent(new Event('blur'));
    await fixture.whenStable();
    expect(input!.value).toBe('xyz');
    input!.dispatchEvent(new Event('input'));
    await fixture.whenStable();

    press(input!, 'Escape');
    await fixture.whenStable();
    expect(input!.getAttribute('aria-expanded')).toBe('false');
    press(input!, 'Escape');
    await fixture.whenStable();
    expect(input!.value).toBe('');
  });

  it('says that a commander is left out on purpose; the choice before it leaves the address, the name stays', async () => {
    const { fixture, el, input } = await render('attila');
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    // left while the page is still being opened: waits for it
    let opening = true;
    vi.spyOn(TestBed.inject(Router), 'currentNavigation').mockImplementation((() => (opening ? {} : null)) as never);
    input!.value = 'cao cao';
    input!.dispatchEvent(new Event('input'));
    input!.dispatchEvent(new Event('blur'));
    await new Promise((done) => setTimeout(done, 350));
    expect(navigate).not.toHaveBeenCalled();
    opening = false;
    await new Promise((done) => setTimeout(done, 350));
    expect(navigate).toHaveBeenLastCalledWith([], expect.objectContaining({ queryParams: { commander: null } }));
    fixture.componentRef.setInput('commander', undefined);
    await fixture.whenStable();
    expect(input!.value).toBe('cao cao');
    expect(el.querySelector('.finder__empty')?.textContent).toContain('Cao Cao nepatrí medzi meta commanderov');
  });

  it('says so when a link brings a commander who is not here', async () => {
    const { el, input } = await render('nobody-here');
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    expect(el.querySelector('.finder__empty')?.textContent).toContain('Takého commandera tu nemáme');
    // the empty field left: the link is forgotten
    input!.dispatchEvent(new Event('blur'));
    expect(navigate).toHaveBeenLastCalledWith([], expect.objectContaining({ queryParams: { commander: null } }));
  });

  it('finds a name with one letter wrong, missing or extra', async () => {
    const { fixture, el, input } = await render();
    for (const typed of ['atil', 'atilla', 'atrila']) {
      input!.value = typed;
      input!.dispatchEvent(new Event('input'));
      await fixture.whenStable();
      expect(options(el), typed).toEqual(['Attila']);
    }
    input!.value = 'dragon';
    input!.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(options(el)).toEqual([]);
    expect(el.querySelector('.finder__empty')?.textContent).toContain('Takého commandera tu nemáme');
  });

  it('keeps the link when the field is left before the commanders arrive', async () => {
    const fixture = TestBed.createComponent(FinderPage);
    fixture.componentRef.setInput('commander', 'attila');
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fixture.detectChanges();
    const input = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('input[role="combobox"]')!;
    input.dispatchEvent(new Event('blur'));
    TestBed.inject(HttpTestingController).expectOne('/api/commanders/').flush(INDEX);
    await fixture.whenStable();
    expect(navigate).not.toHaveBeenCalled();
    expect(input.value).toBe('Attila');
  });

  it('lists the pairs of the chosen commander by role, one card per pair with a link to each guide', async () => {
    const { el, input } = await render('attila');
    expect(input!.value).toBe('Attila');
    expect(Array.from(el.querySelectorAll('.result__role'), (h) => h.textContent?.trim())).toEqual([
      'Attila ako primárny',
      'Attila ako sekundárny',
    ]);
    const cards = Array.from(el.querySelectorAll('.card'));
    expect(cards.map((c) => c.querySelector('.card__name')?.textContent?.trim())).toEqual([
      'Achilles',
      'William Marshal',
      'Subutai',
    ]);
    const marshal = Array.from(cards[1].querySelectorAll('.card__guide'), (g) => [
      g.querySelector('a')?.getAttribute('href'),
      g.querySelector('a')?.textContent?.trim(),
      g.querySelector('.card__context')?.textContent?.trim(),
    ]);
    expect(marshal).toEqual([
      ['/guides/commanders/cavalry-pairs', 'Návod cavalry-pairs', '· Tri armády'],
      ['/guides/commanders/rally-pairs', 'Návod rally-pairs', '· jazda'],
    ]);
    expect(cards[1].querySelector('img')?.getAttribute('src')).toBe('/static/guides/commanders/william-marshal.webp');
    expect(el.querySelector('[role="status"]')?.textContent).toContain('Attila: 3 odporúčania');
  });

  it('a pair with anyone and a commander to focus on alone', async () => {
    const prime = await render('sun-tzu-prime');
    expect(prime.el.querySelector('.card__name')?.textContent?.trim()).toBe('ktokoľvek');
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), { provide: Scroll, useValue: { scrolled: signal(false), reducedMotion: true } }, { provide: Auth, useValue: { ready: () => true, failed: () => false, user: signal({ approved: true }) } }, { provide: Seo, useValue: { set: () => undefined } }],
    });
    const { el } = await render('sun-quan');
    expect(el.querySelector('.result__role')?.textContent).toContain('Na koho sa sústrediť');
    expect(el.querySelector('.card__guide')?.textContent).toContain('KvK1');
  });

  it('says so when the API fails', async () => {
    const { el } = await render(undefined, true);
    expect(el.querySelector('.finder')).toBeNull();
    expect(el.querySelector('.state')?.textContent).toContain('Commanderov sa nepodarilo načítať');
  });

  it('keeps what was typed before the prerendered page came alive', async () => {
    const early = Object.assign(document.createElement('input'), { id: 'finder-input', value: 'att' });
    document.body.prepend(early);
    try {
      const { input } = await render();
      expect(input!.value).toBe('att');
    } finally {
      early.remove();
    }
  });
});
