import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { Auth } from '../../core/auth';
import { Scroll } from '../../core/scroll';
import { Seo } from '../../core/seo';
import { SAVE_DELAY_MS } from '../tools/tool-address';
import { HealingPage } from './healing-page';

describe('HealingPage', () => {
  afterEach(() => localStorage.clear());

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
    await harness.navigateByUrl(url, HealingPage);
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

  it('says the batch, the time the hospital may show and the resources; the address keeps it', async () => {
    const { el, type, settle, router } = await render('/tools/healing');
    // without a bonus it says so
    expect(text(el, '.result__number')).toBe('1 350 T5');
    expect(text(el, '.no-speed')).toContain('bez bonusu');
    await type('heal-speed', '100', 'input', 'change');
    expect(text(el, '.result__number')).toBe('2 700 T5');
    expect(text(el, '[aria-labelledby=heal-result] .result__text')).toBe('S Together We Rise 5 môže nemocnica ukázať najviac 1 h 30 min.');
    expect(el.querySelector('.no-speed')).toBeNull();
    expect(Array.from(el.querySelectorAll('.facts dt'), (dt) => dt.textContent)).toEqual(['Jedlo', 'Drevo', 'Zlato']);
    el.querySelectorAll<HTMLButtonElement>('[aria-labelledby=heal-tier] button')[1].click();
    await type('heal-kind', 'cavalry', 'change');
    el.querySelectorAll<HTMLButtonElement>('[aria-labelledby=heal-level] button')[1].click();
    await settle();
    expect(text(el, '#heal-level-hint')).toContain('1 min 15 s');
    expect(router.url).toBe('/tools/healing?t=4&s=100&r=1&u=cavalry');
  });

  it('remembers the own numbers in this browser, a shared link wins', async () => {
    const first = await render('/tools/healing');
    await first.type('heal-speed', '95', 'input'); // not left yet
    TestBed.resetTestingModule();
    expect(text((await render('/tools/healing')).el, '.result__number')).toBe('2 632 T5');
    TestBed.resetTestingModule();
    expect(text((await render('/tools/healing?t=4')).el, '.no-speed')).toContain('bez bonusu');
  });

  it('a remembered level opens its fold', async () => {
    const first = await render('/tools/healing?r=3');
    await first.type('heal-speed', '95', 'input', 'change');
    TestBed.resetTestingModule();
    expect((await render('/tools/healing')).el.querySelector<HTMLDetailsElement>('.fold')!.open).toBe(true);
  });

  it('opens a shared batch with its fold', async () => {
    const { el } = await render('/tools/healing?t=4&s=82.5&h=10&r=0');
    expect(el.querySelector<HTMLInputElement>('#heal-speed')!.value).toBe('82,5');
    expect(el.querySelector<HTMLDetailsElement>('.fold')!.open).toBe(true);
    // 10 minutes × 1.825 / 3 s
    expect(text(el, '.result__number')).toBe('365 T4');
  });

  it('gives no batch without helps or with a number it cannot read', async () => {
    const { el, type, router } = await render('/tools/healing?s=100&h=x&r=9&u=nobody');
    expect(text(el, '[aria-labelledby=heal-result] .result__text')).toBe('Zadaj, koľko pomocí dostaneš.');
    await type('heal-helps', '300', 'input', 'change', 'blur');
    expect(text(el, '[aria-labelledby=heal-result] .result__text')).toBe('Najprv oprav označené číslo.');
    expect(text(el, '#count-note')).toContain('najviac 100');
    // a reload or a shared link must not turn it into the default 30
    expect(router.url).toContain('h=0');
    await type('heal-helps', '', 'input', 'change', 'blur');
    expect(router.url).toContain('h=0');
    expect(text(el, '[aria-labelledby=heal-result] .result__text')).toBe('Zadaj, koľko pomocí dostaneš.');
    await type('heal-helps', '20', 'input', 'change', 'blur');
    expect(text(el, '.result__number')).toBe('1 800 T5');
  });
});
