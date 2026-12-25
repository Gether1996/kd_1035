import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { Auth } from '../../core/auth';
import { MarchesApi } from '../../core/marches-api';
import { Scroll } from '../../core/scroll';
import { Seo } from '../../core/seo';
import { SAVE_DELAY_MS } from '../tools/tool-address';
import { MaterialsPage } from './materials-page';

describe('MaterialsPage', () => {
  afterEach(() => localStorage.clear());

  async function render(url: string, marches: object[] = []) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes, withComponentInputBinding()),
        { provide: Scroll, useValue: { scrolled: signal(false), reducedMotion: true } },
        { provide: Seo, useValue: { set: () => undefined } },
        { provide: MarchesApi, useValue: { list: () => ({ hasValue: () => true, value: () => ({ marches }) }) } },
        // the tools are for approved players (tool-gate.ts)
        { provide: Auth, useValue: { ready: () => true, failed: () => false, user: signal({ approved: true }) } },
      ],
    });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url, MaterialsPage);
    const el = harness.routeNativeElement as HTMLElement;
    const settle = async () => {
      harness.detectChanges();
      await new Promise((done) => setTimeout(done, SAVE_DELAY_MS + 20));
      harness.detectChanges();
      await harness.fixture.whenStable();
      harness.detectChanges();
    };
    const type = async (id: string, value: string, event = 'input') => {
      const field = el.querySelector<HTMLInputElement | HTMLSelectElement>(`#${id}`)!;
      field.value = value;
      field.dispatchEvent(new Event(event));
      if (event === 'input') field.dispatchEvent(new Event('change'));
      await settle();
    };
    await settle();
    return { el, settle, type, router: TestBed.inject(Router) };
  }
  const text = (el: HTMLElement, css: string) => el.querySelector(css)?.textContent!.replace(/\s+/g, ' ').trim();

  it('counts the bag of the address, chests filling up what is left', async () => {
    const { el } = await render('/tools/materials?l=857.40.23.2.23&i=99.40.18.4.34&e=122.34.20.7.25&c=300.405.153.67.27');
    expect(text(el, '.result__number')).toBe('155 zlatých materiálov');
    expect(text(el, '.result__text')).toContain('Z toho 1 navyše');
    expect(el.querySelector<HTMLInputElement>('#mat-leather-0')!.value).toBe('857');
  });

  it('Clear empties every count, also the one it could not read, and goes to the first field', async () => {
    const { el, settle, type } = await render('/tools/materials');
    await type('mat-leather-3', '40');
    await type('mat-leather-2', '1,5');
    const field = (id: string) => el.querySelector<HTMLInputElement>(`#${id}`)!;
    expect([field('mat-leather-2').value, field('mat-leather-2').getAttribute('aria-invalid')]).toEqual(['1,5', 'true']);
    document.body.appendChild(el);
    el.querySelector<HTMLButtonElement>('.panel__head .pill-btn')!.click();
    await settle();
    expect(['mat-leather-3', 'mat-leather-2'].map((id) => field(id).value)).toEqual(['', '']);
    expect(document.activeElement?.id).toBe('mat-leather-0');
  });

  it('says next to the total only about a marked number that belongs to it', async () => {
    const { el, type } = await render('/tools/materials?l=...12');
    const unread = 'Označené číslo v tom nie je, oprav ho.';
    const own = el.querySelector<HTMLInputElement>('#cost-leather')!;
    await type(own.id, '1,5');
    expect(own.getAttribute('aria-invalid')).toBe('true');
    expect(text(el, '.result__text') ?? '').not.toBe(unread);
    await type('mat-leather-2', '1,5');
    expect(text(el, '.result__text')).toBe(unread);
  });

  it('typing counts right away and lands in the address', async () => {
    const { el, type, router } = await render('/tools/materials');
    expect(text(el, '.result__text')).toBe('Zadaj počty a hneď uvidíš výsledok.');
    expect(el.querySelector('.goal__result')).toBeNull();
    await type('mat-leather-3', '1 2');
    expect(text(el, '.result__number')).toBe('3 zlaté materiály');
    expect(router.url).toBe('/tools/materials?l=...12');
  });

  it('adds pieces up and says what is missing, with the chests counted in', async () => {
    const { el, type, settle, router } = await render('/tools/materials?l=....8&i=....40&e=....10');
    await type('mat-item', 'hope-cloak', 'change');
    // arrows on a closed select fire `change` as well – only the button adds
    expect(el.querySelector('.picked')).toBeNull();
    el.querySelector<HTMLButtonElement>('.pick button')!.click();
    await settle();
    expect(el.querySelector<HTMLSelectElement>('#mat-item')!.value).toBe('');
    expect(text(el, '.verdict')).toBe('Chýbajú ti ešte 2 zlaté materiály.');
    expect(text(el, '.goal .facts')).toContain('8 / 10');
    await type('mat-chest-4', '2');
    expect(text(el, '.verdict')).toBe('Máš dosť, ak chýbajúce doplníš z truhiel na výber.');
    expect(router.url).toContain('g=hope-cloak');
    el.querySelector<HTMLButtonElement>('[aria-label="Odobrať Hope Cloak"]')!.click();
    await settle();
    expect(el.querySelector('.goal__result')).toBeNull();
    // a piece that is not on the list: its cost by hand
    await type('cost-iron', '70');
    expect(text(el, '.verdict')).toBe('Chýba ti ešte 28 zlatých materiálov.');
    expect(router.url).toContain('x=.70');
  });

  it('adds a piece at once when it was tapped, not chosen by the keyboard', async () => {
    const { el, type } = await render('/tools/materials');
    await type('mat-item', '', 'pointerdown');
    await type('mat-item', 'hope-cloak', 'change');
    expect(el.querySelectorAll('.picked li').length).toBe(1);
    expect(el.querySelector<HTMLSelectElement>('#mat-item')!.value).toBe('');
    expect(text(el, '.goal__form > [role=status]')).toBe('Pridané: Hope Cloak');
    await type('mat-item', '', 'keydown');
    await type('mat-item', 'horn-of-fury', 'change');
    expect(el.querySelectorAll('.picked li').length).toBe(1);
  });

  it('leaves the keys of the select to the browser (they were all prevented, Tab too)', async () => {
    const { el } = await render('/tools/materials');
    for (const key of ['Tab', 'ArrowDown', ' ']) {
      const event = new KeyboardEvent('keydown', { key, cancelable: true, bubbles: true });
      el.querySelector('#mat-item')!.dispatchEvent(event);
      expect(event.defaultPrevented).toBe(false);
    }
  });

  it('keeps what is typed while the address of the previous field is being written', async () => {
    const { el, settle, router } = await render('/tools/materials');
    const fill = (id: string, value: string, ...events: string[]) => {
      const field = el.querySelector<HTMLInputElement>(`#${id}`)!;
      field.value = value;
      events.forEach((event) => field.dispatchEvent(new Event(event)));
    };
    fill('mat-leather-3', '40', 'input', 'change');
    await new Promise((done) => setTimeout(done, SAVE_DELAY_MS));
    fill('mat-chest-4', '2', 'input');
    await settle();
    expect(text(el, '.result__number')).toBe('12 zlatých materiálov');
    fill('mat-chest-4', '2', 'change');
    await settle();
    expect(router.url).toBe('/tools/materials?l=...40&c=....2');
    // a foreign address still changes the page
    await router.navigateByUrl('/tools/materials?l=....5');
    await settle();
    expect(text(el, '.result__number')).toBe('5 zlatých materiálov');
  });

  it('counts Iconic tiers and the blueprints they take', async () => {
    const { el, settle, router } = await render('/tools/materials?g=hope-cloak');
    const step = el.querySelector<HTMLSelectElement>('.picked select')!;
    expect(step.value).toBe('craft');
    expect(text(el, '.goal__result')).toContain('Výroba stojí aj 15 mil. zlata.');
    step.value = '15';
    step.dispatchEvent(new Event('change'));
    await settle();
    expect(router.url).toBe('/tools/materials?g=hope-cloak~15');
    // iron 15 + 10 + 25 + 40, leather and ebony 5 + 5 + 10
    expect(text(el, '.verdict')).toBe('Chýba ti ešte 130 zlatých materiálov.');
    expect(text(el, '.goal__result')).toContain('Blueprinty: 4 × Hope Cloak');
    expect(text(el, '.goal__result')).not.toContain('mil. zlata');
  });

  it('says the chests are counted in even when they make no gold on their own', async () => {
    const { el } = await render('/tools/materials?i=...1&c=...3&x=.2');
    expect(text(el, '.verdict')).toBe('Chýba ti ešte 1 zlatý materiál.');
    expect(text(el, '.goal__note')).toContain('Truhly na výber sú už započítané.');
  });

  it('takes a repeated parameter as a list', async () => {
    const { el } = await render('/tools/materials?g=hope-cloak&g=horn-of-fury');
    expect(el.querySelectorAll('.picked li').length).toBe(2);
  });

  it('adds the blueprints of the same piece up and keeps the bones apart in the address', async () => {
    const { el, type, router } = await render('/tools/materials?b=1.2&g=hope-cloak&g=hope-cloak');
    expect(text(el, '.goal__result')).toContain('Blueprinty: 2 × Hope Cloak');
    await type('mat-leather-3', '12');
    expect(router.url).toBe('/tools/materials?l=...12&b=1.2&g=hope-cloak.hope-cloak');
  });

  it('says when no more pieces fit', async () => {
    const url = (n: number) => '/tools/materials?g=' + Array(n).fill('horn-of-fury').join('.');
    const { el } = await render(url(16));
    expect(el.querySelectorAll('.picked li').length).toBe(16);
    expect(text(el, '.goal__form > [role=status]')).toBe('Naraz sa dá spočítať najviac 16 kusov.');
    // the piece chosen now stays chosen
    const select = el.querySelector<HTMLSelectElement>('#mat-item')!;
    select.value = 'hope-cloak';
    el.querySelector<HTMLButtonElement>('.pick button')!.click();
    expect([select.value, el.querySelectorAll('.picked li').length]).toEqual(['hope-cloak', 16]);
  });

  it('offers the next Iconic tier of the own equipment once and adds it to the goal', async () => {
    const march = { primary: 'Attila', gear: { chest: { item: 'hope-cloak', crit: false, iconic: 1 } } };
    const bagless = await render('/tools/materials', [march]);
    expect(text(bagless.el, '[aria-labelledby=mat-gear]')).toContain('Zadaj materiály z batohu');
    expect(bagless.el.querySelector('.gear')).toBeNull();
    TestBed.resetTestingModule();
    const { el, settle, router } = await render('/tools/materials?i=....15', [march]);
    expect(Array.from(el.querySelector('.gear__body')!.children, (c) => c.textContent!.trim())).toEqual(['Hope Cloak', 'Iconic I → II · dosť', 'Attila']);
    const add = el.querySelector<HTMLButtonElement>('.gear button')!;
    add.click();
    add.click();
    await settle();
    expect(router.url).toContain('g=hope-cloak~12');
    expect(el.querySelectorAll('.picked li').length).toBe(1);
    expect(text(el, '.gear button')).toBe('Pridané');
    expect(text(el, '.gear__goal strong')).toBe(text(el, '.verdict'));
    const step = el.querySelector<HTMLSelectElement>('.picked select')!;
    step.value = '13';
    step.dispatchEvent(new Event('change'));
    await settle();
    expect(text(el, '.gear button')).toBe('Pridané');
  });

  it('remembers the bag, also for a link to one piece; a bag in the address wins, Clear forgets it', async () => {
    const again = async (url: string) => {
      TestBed.resetTestingModule();
      return render(url);
    };
    const count = (el: HTMLElement) => el.querySelector<HTMLInputElement>('#mat-leather-4')!.value;
    const first = await render('/tools/materials');
    await first.type('mat-leather-4', '7');
    expect(count((await again('/tools/materials')).el)).toBe('7');
    expect(count((await again('/tools/materials?g=hope-cloak~12')).el)).toBe('7');
    const theirs = await again('/tools/materials?i=1');
    expect(count(theirs.el)).toBe('');
    // playing with a bag of a shared link leaves the own one saved
    await theirs.type('mat-leather-4', '3');
    expect(count((await again('/tools/materials')).el)).toBe('7');
    const last = await again('/tools/materials');
    last.el.querySelector<HTMLButtonElement>('.panel__head .pill-btn')!.click();
    await last.settle();
    expect(count((await again('/tools/materials')).el)).toBe('');
  });

  it('ignores nonsense in the address', async () => {
    const { el } = await render('/tools/materials?l=abc&i=-5&c=1e9&g=nothing.hope-cloak&x=a');
    expect(text(el, '.result__number')).toContain('0');
    expect(el.querySelectorAll('.picked li').length).toBe(1);
  });
});
