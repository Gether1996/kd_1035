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
import { ArmamentsPage } from './armaments-page';

describe('ArmamentsPage', () => {
  async function render(url: string, marches: object[] = []) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes, withComponentInputBinding()),
        { provide: Scroll, useValue: { scrolled: signal(false), reducedMotion: true } },
        { provide: Seo, useValue: { set: () => undefined } },
        // the tools are for approved players (tool-gate.ts)
        { provide: MarchesApi, useValue: { list: () => ({ hasValue: () => true, value: () => ({ marches }) }) } },
        { provide: Auth, useValue: { ready: () => true, failed: () => false, user: signal({ approved: true }) } },
      ],
    });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url, ArmamentsPage);
    const el = harness.routeNativeElement as HTMLElement;
    const settle = async () => {
      harness.detectChanges();
      await new Promise((done) => setTimeout(done, SAVE_DELAY_MS + 20));
      harness.detectChanges();
      await harness.fixture.whenStable();
      harness.detectChanges();
    };
    const type = async (id: string, value: string, ...events: string[]) => {
      const field = el.querySelector<HTMLInputElement | HTMLSelectElement>(`#${id}`)!;
      field.value = value;
      events.forEach((event) => field.dispatchEvent(new Event(event)));
      await settle();
      return field;
    };
    await settle();
    return { el, settle, type, router: TestBed.inject(Router) };
  }
  const text = (el: HTMLElement, css: string) => el.querySelector(css)?.textContent!.replace(/\s+/g, ' ').trim();

  it('offers the pairs of the own marches first, whoever leads, each once', async () => {
    const { el } = await render('/tools/armaments?p=bai-qi-liu-che', [
      { primary: 'Liu Che', secondary: 'Bai Qi' },
      { primary: 'Hector', secondary: '' },
      { primary: 'Arthur Pendragon', secondary: 'Ivan IV' },
    ]);
    const first = el.querySelector('#arm-pair optgroup')!;
    expect(first.getAttribute('label')).toBe('Z tvojich marchov');
    expect(Array.from(first.children, (o) => o.textContent)).toEqual(['Bai Qi + Liu Che', 'Arthur + Ivan']);
    expect(Array.from(el.querySelectorAll('#arm-pair option')).filter((o) => o.textContent === 'Bai Qi + Liu Che').length).toBe(1);
    expect(el.querySelector<HTMLSelectElement>('#arm-pair')!.value).toBe('bai-qi-liu-che');
  });

  it('keeps a number it cannot read, marks it and says so', async () => {
    const { el, type } = await render('/tools/armaments?p=yi-to-bai-qi&b=2');
    for (const wrong of ['99', '1.2.3']) {
      const field = await type('arm-a-attack', wrong, 'focus', 'input', 'change', 'blur');
      expect([field.value, field.getAttribute('aria-invalid')]).toEqual([wrong, 'true']);
      expect(text(el, '#arm-unread')).toContain('od 0 do 30');
    }
    const field = await type('arm-a-attack', '2,5', 'focus', 'input', 'change', 'blur');
    expect([field.value, field.getAttribute('aria-invalid'), text(el, '#arm-unread')]).toEqual(['2,5', null, '']);
  });

  it('marks it on Enter too, with the cursor still in the field', async () => {
    const { type } = await render('/tools/armaments?p=yi-to-bai-qi&b=2');
    expect((await type('arm-a-attack', '99', 'focus', 'input', 'change')).getAttribute('aria-invalid')).toBe('true');
  });

  it('says the difference of the numbers it shows', async () => {
    const { el } = await render('/tools/armaments?p=yi-to-bai-qi&a=2.5___1.8&b=_2.75_3.2');
    expect(Array.from(el.querySelectorAll('.facts dd'), (d) => d.textContent!.trim()).slice(0, 2).join(' ')).toMatch(/8 %.*7,2 %/);
    expect(text(el, '.result__text')).toContain('0,8');
  });

  it('has no choice of equipment for a pair with one set of weights', async () => {
    const { el } = await render('/tools/armaments?p=yi-to-liu-che&a=_1&b=__1');
    expect(el.querySelector('.segmented')).toBeNull();
    expect(el.textContent).toContain('len jedny váhy');
    // 1% health is worth more than 1% defense there
    expect(text(el, '.result__number')).toBe('Armament B');
  });

  it('asks for a pair and both armaments before it says anything', async () => {
    const { el, type } = await render('/tools/armaments');
    expect(text(el, '.result__text')).toBe('Vyber pár a zadaj bonusy oboch armamentov.');
    await type('arm-pair', 'achilles-gang-gamchan', 'change');
    expect(text(el, '.result__text')).toContain('Zadaj bonusy oboch armamentov.');
    expect(text(el, '.facts')).toContain('All damage2,47 % útoku');
  });

  it('compares and writes the choice into the address', async () => {
    const { el, type, settle, router } = await render('/tools/armaments?p=achilles-gang-gamchan&a=3.5');
    const field = await type('arm-b-damage', '1,5', 'input', 'change', 'blur');
    expect(field.value).toBe('1,5');
    expect(text(el, '.result__number')).toBe('Armament B');
    expect(text(el, '.result__text')).toBe('Lepší o toľko, čo 0,2 % útoku.');
    expect(router.url).toBe('/tools/armaments?p=achilles-gang-gamchan&a=3.5&b=___1.5');
    // cheap equipment changes the ratios: now attack wins by a hair too small to call
    Array.from(el.querySelectorAll('button')).find((b) => b.textContent!.trim() === 'Lacná')!.click();
    await settle();
    expect(text(el, '.result__number')).toBe('Narovnako');
    expect(router.url).toContain('s=budget');
  });

  it('leaves half-typed numbers alone and cleans the field afterwards', async () => {
    const { type } = await render('/tools/armaments');
    expect((await type('arm-a-attack', '2,', 'input')).value).toBe('2,');
    await type('arm-a-attack', '2,5', 'input');
    expect((await type('arm-a-attack', '2,', 'input')).value).toBe('2,'); // a digit deleted
    expect((await type('arm-a-attack', '2,50', 'input', 'change', 'blur')).value).toBe('2,5');
  });

  it('ignores nonsense in the address', async () => {
    const { el } = await render('/tools/armaments?p=nobody&a=x&b=1_2_3_4_5&s=zz');
    expect(el.querySelector('.facts')).toBeNull();
    expect(el.querySelector<HTMLSelectElement>('#arm-pair')!.value).toBe('');
  });
});
