import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { Auth } from '../../core/auth';
import { MarchesApi } from '../../core/marches-api';
import { Scroll } from '../../core/scroll';
import { Seo } from '../../core/seo';
import { MAX_MARCHES } from './model';
import { SkinsPage } from './skins-page';

describe('SkinsPage', () => {
  /** `marches` = the own marches of a signed-in player */
  async function render(url = '/tools/skins', marches: object[] | null = null, loaded = signal(true)) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes, withComponentInputBinding()),
        { provide: Scroll, useValue: { scrolled: signal(false), reducedMotion: true } },
        { provide: Seo, useValue: { set: () => undefined } },
        { provide: Auth, useValue: { ready: () => true, failed: () => false, user: signal({ approved: true }) } },
        { provide: MarchesApi, useValue: { list: () => ({ hasValue: () => !!marches && loaded(), value: () => ({ marches }) }) } },
      ],
    });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url, SkinsPage);
    const el = harness.routeNativeElement as HTMLElement;
    const settle = async () => {
      harness.detectChanges();
      await harness.fixture.whenStable();
      harness.detectChanges();
    };
    const pick = async (select: HTMLSelectElement, value: string) => {
      select.value = value;
      select.dispatchEvent(new Event('change'));
      await settle();
    };
    await settle();
    return { el, settle, pick, router: TestBed.inject(Router) };
  }
  const total = (el: HTMLElement) => el.querySelector('.result__number')!.textContent!.replace(/\s/g, ' ');
  const text = (el: HTMLElement, css: string) => el.querySelector(css)?.textContent!.replace(/\s+/g, ' ').trim();
  const gains = (el: HTMLElement) => Array.from(el.querySelectorAll('.march__gain strong'), (e) => e.textContent!.replace(/\s/g, ' '));

  it('says when a skin comes, until the day of its Zenith is over', async () => {
    vi.useFakeTimers({ now: new Date('2026-12-27T23:59:00Z'), toFake: ['Date'] });
    try {
      const { el } = await render();
      const noted = (page: HTMLElement) => Array.from(page.querySelectorAll('option')).some((o) => /Zenith 27/.test(o.textContent!));
      expect(noted(el)).toBe(true);
      vi.setSystemTime(new Date('2026-12-28T00:00:00Z'));
      TestBed.resetTestingModule();
      expect(noted((await render()).el)).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('opens with the usual lineup and the skin of the coming Zenith', async () => {
    const { el } = await render();
    expect(el.querySelector('.own')).toBeNull();
    expect(gains(el)).toEqual(['+8,4 %', '+10,5 %', '−5,7 %', '−6,5 %', '−6,6 %', '−7,5 %']);
    expect(total(el)).toMatch(/^\+0,[1-3] %$/);
    expect(el.querySelector('.result__text')!.textContent).toBe('V súčte to vyjde skoro rovnako, jednotlivé marche sa však zmenia. Marche: silnejšie 2, slabšie 4.');
  });

  it('counts the marches by what the change does to them, not by the troops of the skin', async () => {
    const { el, pick } = await render('/tools/skins?a=ca20&b=cd10');
    expect(el.querySelector('.result__text')!.textContent).toBe('Nový skin je citeľne horší. Marche: slabšie 2, skoro rovnaké 4.');
    await pick(el.querySelector('#skin-a')!, 'cd10');
    expect(el.querySelector('.result__text')!.textContent!.trim()).toBe('Vybral si dvakrát to isté.');
  });

  it('takes the choice from the address, drops what it does not know, and writes changes back', async () => {
    const { el, pick, router } = await render('/tools/skins?a=a12&b=xx&m=qin-yiss.nobody.arthur-ivan');
    expect(el.querySelector<HTMLSelectElement>('#skin-a')!.value).toBe('a12');
    expect(el.querySelector<HTMLSelectElement>('#skin-b')!.value).toBe('ch20');
    expect(gains(el)).toEqual(['−9,9 %', '+5,7 %']);
    await pick(el.querySelector('#skin-b')!, 'd16');
    expect(router.url).toBe('/tools/skins?a=a12&b=d16&m=qin-yiss.arthur-ivan');
    expect(gains(el)).toEqual(['+2,7 %', '+2,6 %']);
  });

  it('swaps the skins and compares with no skin at all', async () => {
    const { el, settle } = await render('/tools/skins?a=none&b=a16&m=arthur-ivan');
    expect(gains(el)).toEqual(['+11,1 %']);
    el.querySelector<HTMLButtonElement>('.versus__swap')!.click();
    await settle();
    expect(gains(el)).toEqual(['−10,0 %']);
  });

  it('adds marches up to the limit and keeps the last one', async () => {
    const { el, settle } = await render('/tools/skins?m=arthur-ivan');
    expect(el.querySelector<HTMLButtonElement>('.march__remove')!.disabled).toBe(true);
    const add = () => Array.from(el.querySelectorAll('button')).find((b) => b.textContent!.includes('Pridať march'));
    for (let i = 1; i < MAX_MARCHES; i++) {
      add()!.click();
      await settle();
    }
    expect(el.querySelectorAll('.march').length).toBe(MAX_MARCHES);
    expect(add()).toBeUndefined();
    el.querySelectorAll<HTMLButtonElement>('.march__remove')[0].click();
    await settle();
    expect(el.querySelectorAll('.march').length).toBe(MAX_MARCHES - 1);
  });

  it('ranks the skins for the lineup; a click compares that one', async () => {
    const { el, settle } = await render('/tools/skins?a=d8&b=d12&m=arthur-ivan.achilles-gang');
    const first = el.querySelector<HTMLButtonElement>('.rank')!;
    expect(first.textContent).toContain('zdravie jazdy');
    first.click();
    await settle();
    expect(el.querySelector<HTMLSelectElement>('#skin-b')!.value).toBe('ch20');
    expect(first.getAttribute('aria-pressed')).toBe('true');
  });

  it('names the best skin next to the result, never one that is not in the game', async () => {
    const { el, settle } = await render('/tools/skins?a=d8&b=d12&m=arthur-ivan');
    const best = el.querySelector<HTMLButtonElement>('button.result__best')!;
    expect(best.textContent).toContain('zdravie jazdy');
    best.click();
    await settle();
    expect(el.querySelector<HTMLSelectElement>('#skin-b')!.value).toBe('ch20');
    expect(text(el, '.result__best')).toBe('Pre tieto marche je to najlepší skin.');
    expect(document.activeElement?.id).toBe('skin-b');
    TestBed.resetTestingModule();
    expect(text((await render('/tools/skins?a=ch20&b=d12&m=arthur-ivan')).el, '.result__best')).toContain('Lepší skin ako tvoj');
    TestBed.resetTestingModule();
    const all = await render('/tools/skins');
    all.el.querySelectorAll<HTMLButtonElement>('button[aria-expanded]').forEach((b) => b.click());
    await all.settle();
    const future = Array.from(all.el.querySelectorAll('.rank'), (r) => r.textContent!.includes('ešte nie je v hre'));
    expect(future.lastIndexOf(false)).toBeLessThan(future.indexOf(true));
  });

  it('ranks against the skin the player has, takes ten marches of a long address and says a clear gain is clear', async () => {
    const { el, settle } = await render(`/tools/skins?a=d8&b=d12&m=${Array(MAX_MARCHES + 1).fill('arthur-ivan').join('.')}`);
    expect(el.querySelectorAll('.march').length).toBe(MAX_MARCHES);
    expect(el.querySelector('.result__text')!.textContent).toContain('Nový skin je citeľne lepší.');
    Array.from(el.querySelectorAll<HTMLButtonElement>('button[aria-expanded]')).at(-1)!.click();
    await settle();
    const own = Array.from(el.querySelectorAll('.rank'), (row) => row.querySelector('strong')!.textContent!.replace(/\s/g, ' '));
    // 8 % defense is the weakest: its own row says no difference, none is below what it would be without any skin
    expect(own).toContain('0,0 %');
  });

  it('fills in the own marches of a signed-in player', async () => {
    const { el, settle } = await render('/tools/skins', [
      { id: 1, position: 0, kind: 'cavalry', primary: 'Ivan IV', secondary: 'Arthur Pendragon' },
      { id: 2, position: 1, kind: 'engineering', primary: 'Gajah Mada', secondary: '' },
      { id: 3, position: 2, kind: 'archer', primary: 'Artemisia I', secondary: '' },
    ]);
    // without marches in the address the own ones are there at once, no button needed
    expect(text(el, '.result__title')).toBe('Celá zostava');
    expect(el.querySelector('.own')).toBeNull();
    expect(Array.from(el.querySelectorAll<HTMLSelectElement>('.march__pair'), (s) => s.value)).toEqual(['arthur-ivan', 'engineering--gajah-mada', 'archer--artemisia-i']);
    // the usual ones and back
    el.querySelector<HTMLButtonElement>('.panel__head .pill-btn')!.click();
    await settle();
    expect(text(el, '.result__title')).toBe('Ukážková zostava');
    el.querySelector<HTMLButtonElement>('.own')!.click();
    await settle();
    expect(el.querySelectorAll('.march').length).toBe(3);
  });

  it('a skin picked before the own marches are here does not keep the sample', async () => {
    const loaded = signal(false);
    const { el, settle, pick, router } = await render('/tools/skins', [{ id: 1, position: 0, kind: 'cavalry', primary: 'Ivan IV', secondary: 'Arthur Pendragon' }], loaded);
    expect(text(el, '.result__title')).toBe('Ukážková zostava');
    await pick(el.querySelector<HTMLSelectElement>('#skin-a')!, 'none');
    expect(router.url).toContain('a=none');
    expect(router.url).not.toContain('m=');
    loaded.set(true);
    await settle();
    expect(text(el, '.result__title')).toBe('Celá zostava');
    expect(el.querySelectorAll('.march').length).toBe(1);
  });

  it('fills in every march, whatever its type', async () => {
    const kinds = ['cavalry', 'leadership', 'garrison', 'conquering', 'engineering', 'infantry', '', 'archer'];
    const { el } = await render(
      '/tools/skins',
      kinds.map((kind, i) => ({ id: i, position: i, kind, primary: i === 5 ? '' : 'Hector', secondary: i > 5 ? 'Brand New' : '' })),
    );
    expect(el.querySelectorAll('.march').length).toBe(kinds.length);
    expect(Array.from(el.querySelectorAll<HTMLSelectElement>('.march__pair'), (s) => s.value)).not.toContain('');
  });

  it('shows own marches with Caesar and rare pairs by name, a mixed one by its commanders', async () => {
    const { el, pick, router } = await render('/tools/skins', [
      { id: 1, position: 0, kind: 'cavalry', primary: 'William Marshal', secondary: 'Julius Caesar Prime' },
      { id: 2, position: 1, kind: 'leadership', primary: 'Selim I', secondary: 'Julius Caesar Prime' },
    ]);
    const shown = () => Array.from(el.querySelectorAll<HTMLSelectElement>('.march__pair'), (s) => s.selectedOptions[0].textContent);
    expect(shown()).toEqual(['Marshal / Caesar Prime ≈', 'Selim I / Caesar Prime ≈']);
    expect(el.querySelectorAll('.march__faces img').length).toBe(4);
    await pick(el.querySelectorAll<HTMLSelectElement>('.march__pair')[0], 'arthur-ivan');
    expect(router.url).toContain('m=arthur-ivan.infantry--selim-i--julius-caesar-prime');
    expect(shown()).toEqual(['Arthur / Ivan IV', 'Selim I / Caesar Prime ≈']);
  });
});
