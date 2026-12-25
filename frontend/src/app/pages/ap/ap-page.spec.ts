import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { Auth } from '../../core/auth';
import { Scroll } from '../../core/scroll';
import { Seo } from '../../core/seo';
import { SAVE_DELAY_MS } from '../tools/tool-address';
import { ApPage } from './ap-page';

describe('ApPage', () => {
  async function render(url: string) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes, withComponentInputBinding()),
        { provide: Scroll, useValue: { scrolled: signal(false), reducedMotion: true } },
        { provide: Seo, useValue: { set: () => undefined } },
        // the tools are for approved players (tool-gate.ts)
        { provide: Auth, useValue: { ready: () => true, failed: () => false, user: signal({ approved: true }) } },
      ],
    });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url, ApPage);
    const el = harness.routeNativeElement as HTMLElement;
    const settle = async () => {
      harness.detectChanges();
      await new Promise((done) => setTimeout(done, SAVE_DELAY_MS + 20));
      harness.detectChanges();
      await harness.fixture.whenStable();
      harness.detectChanges();
    };
    const type = async (id: string, value: string, ...events: string[]) => {
      const field = el.querySelector<HTMLInputElement>(`#${id}`)!;
      field.value = value;
      events.forEach((event) => field.dispatchEvent(new Event(event)));
      await settle();
      return field;
    };
    await settle();
    return { el, settle, type, router: TestBed.inject(Router) };
  }
  const text = (el: HTMLElement, css: string) => el.querySelector(css)?.textContent!.replace(/\s+/g, ' ').trim();

  it('adds up what the player has and keeps it in the address', async () => {
    const { el, type, settle, router } = await render('/tools/action-points');
    expect(text(el, '.result__text')).toBe('Zadaj svoje AP a hneď uvidíš výsledok.');
    expect((await type('ap-now', '1 000', 'input', 'change')).value).toBe('1000');
    expect(text(el, '.result__number')).toBe('6 fortov');
    await type('ap-p1', '2', 'input', 'change');
    await type('ap-days', '2,', 'input');
    expect(el.querySelector<HTMLInputElement>('#ap-days')!.value).toBe('2,');
    await type('ap-days', '2,5', 'input', 'change');
    // 1000 + 200 + 2,5 × 1920 = 6000
    expect(text(el, '.result__number')).toBe('40 fortov');
    expect(text(el, '.result__text')).toBe('To je asi 16 denne.');
    expect(router.url).toBe('/tools/action-points?n=1000&p=.2&d=2.5');
    Array.from(el.querySelectorAll('button')).find((b) => b.textContent!.trim() === 'Level 11+: 300')!.click();
    await settle();
    expect(text(el, '.result__number')).toBe('20 fortov');
    expect(router.url).toBe('/tools/action-points?n=1000&p=.2&d=2.5&f=300');
  });

  it('gives no result without a number it cannot read', async () => {
    const { el, type } = await render('/tools/action-points?p=.12');
    expect(el.querySelector('.result__number')).not.toBeNull();
    await type('ap-now', '1,5M', 'input', 'change', 'blur');
    expect(el.querySelector('.result__number')).toBeNull();
    expect(text(el, '[aria-labelledby=ap-result] .result__text')).toBe('Najprv oprav označené číslo.');
    expect(text(el, '#own-note')).toContain('najviac 999');
    await type('ap-now', '1500', 'input', 'change', 'blur');
    expect([!!el.querySelector('.result__number'), text(el, '#own-note')]).toEqual([true, '']);
  });

  it('says how much it is a day only for more days', async () => {
    const { el, type } = await render('/tools/action-points?n=1000&d=1');
    expect(el.textContent).not.toContain('denne.');
    await type('ap-days', '2', 'input', 'change');
    expect(el.textContent).toContain('denne.');
  });

  it('answers a target alone: all of its AP is missing', async () => {
    const { el } = await render('/tools/action-points?t=40&f=300');
    expect(text(el, '.result__number')).toBe('0 fortov');
    expect(text(el, '.verdict')).toBe('Na cieľ ti chýba 12 000 AP. To je 120 flašiek po 100 AP.');
  });

  it('opens a shared plan and says what the target still needs', async () => {
    const { el, type } = await render('/tools/action-points?n=500&p=...1&f=290&t=14&d=0.5');
    expect(text(el, '.result__number')).toBe('8 fortov');
    // 14 × 290 − 500 − 1000 − 960
    expect(text(el, '.verdict')).toBe('Na cieľ ti chýba 1 600 AP. To je 16 flašiek po 100 AP.');
    expect(el.querySelector<HTMLInputElement>('#ap-p3')!.value).toBe('1');
    expect(el.querySelector<HTMLInputElement>('#ap-days')!.value).toBe('0,5');
    expect(el.querySelector('[aria-pressed=true]')).toBeNull();
    await type('ap-fort', '', 'input', 'change');
    expect(text(el, '.result__text')).toBe('Zadaj, koľko AP stojí jeden fort.');
  });
});
