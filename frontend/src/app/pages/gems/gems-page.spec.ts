import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { Auth } from '../../core/auth';
import { Scroll } from '../../core/scroll';
import { Seo } from '../../core/seo';
import { ResultBar } from '../tools/result-bar';
import { SAVE_DELAY_MS } from '../tools/tool-address';
import { GemsPage } from './gems-page';

describe('GemsPage', () => {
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
    await harness.navigateByUrl(url, GemsPage);
    const el = harness.routeNativeElement as HTMLElement;
    const settle = async () => {
      harness.detectChanges();
      await new Promise((done) => setTimeout(done, SAVE_DELAY_MS + 20));
      harness.detectChanges();
      await harness.fixture.whenStable();
      harness.detectChanges();
    };
    const type = async (id: string, value: string) => {
      const field = el.querySelector<HTMLInputElement>(`#${id}`)!;
      field.value = value;
      ['input', 'change'].forEach((event) => field.dispatchEvent(new Event(event)));
      await settle();
    };
    const press = async (label: string, group = '') => {
      Array.from(el.querySelectorAll<HTMLButtonElement>(`${group} button`)).find((b) => b.textContent!.replace(/\s/g, ' ').trim() === label)!.click();
      await settle();
    };
    await settle();
    const bar = () => harness.fixture.debugElement.query(By.directive(ResultBar)).componentInstance as ResultBar;
    return { el, settle, type, press, bar, router: TestBed.inject(Router) };
  }
  const text = (node: Element | null | undefined) => node?.textContent!.replace(/\s+/g, ' ').trim();
  const plan = (el: HTMLElement) => Array.from(el.querySelectorAll('.plan li'), (li) => Array.from(li.children, text).join(' | '));

  it('gives no plan while a number is marked', async () => {
    const { el, type } = await render('/tools/gems?g=50000&d=1400');
    const field = Array.from(el.querySelectorAll<HTMLInputElement>('input')).find((i) => i.value.replace(/\s/g, '') === '50000')!;
    expect(el.querySelector('.result__number')).not.toBeNull();
    await type(field.id, '1,5');
    expect(el.querySelector('.result__number')).toBeNull();
    expect(text(el.querySelector('.result__text'))).toBe('Najprv oprav označené číslo.');
    await type(field.id, '50000');
    expect(el.querySelector('.result__number')).not.toBeNull();
  });

  it('plans the gems of 8 weeks and keeps them in the address', async () => {
    const { el, press, type, router } = await render('/tools/gems');
    expect(text(el.querySelector('.result__text'))).toBe('Zadaj, koľko gemov máš alebo získaš za deň.');
    expect(el.querySelectorAll('.event li').length).toBe(14);
    await press('300');
    expect(text(el.querySelector('.result__number'))).toBe('16 800 gemov');
    expect(plan(el)).toEqual([
      'Holy Knight’s Treasure | ≈ 7 200 | 2× 10 točení',
      'Wheel of Fortune | ≈ 4 400 | 10 točení',
      'Dhalruk’s Puzzle Box | ≈ 2 300 | 1 poschodie',
      'Zostane | ≈ 2 900 | Zvyšok nechaj na ďalšie týždne alebo na VIP obchod.',
    ]);
    expect(text(el.querySelector('.sum:not(.sum--plan)'))).toBe('V priemere z toho máš: hlavy 9,7 · zlaté materiály 4 · kúsky blueprintov 14 · speedupy 10 d');
    expect(el.querySelectorAll('.is-planned').length).toBe(3);
    await type('gems-now', '40 000');
    await press('0', '[aria-labelledby=gems-wheels]');
    expect(router.url).toBe('/tools/gems?g=40000&d=300&w=0');
    expect(plan(el)[0]).toBe('Holy Knight’s Treasure | ≈ 50 400 | 100 točení + 10 točení');
  });

  it('sets the gems of the other events aside first', async () => {
    const { el, press, router, settle } = await render('/tools/gems?d=1400&w=0');
    await press('7 000', '[aria-labelledby=gems-tier]');
    el.querySelector<HTMLInputElement>('#gems-reveal')!.click();
    await settle();
    expect(router.url).toBe('/tools/gems?d=1400&w=0&t=7&r=1');
    const rows = plan(el);
    expect(rows).toContain('More Than Gems | 28 000 | 4× 7 000 gemov');
    expect(rows).toContain('Armament, Reveal Thyself | 8 000 | 2× 80 lístkov');
    expect(text(el.querySelector('.sum:not(.sum--plan)'))).toContain('legendárne armamenty 2 · zlaté hlavy 20');
    // the gems set aside are not left over: every row together is the whole budget
    const amounts = rows.map((row) => Number(row.split(' | ')[1].replace(/\D/g, '')));
    expect(amounts.reduce((sum, n) => sum + n, 0)).toBe(78_400);
    await press('25 000', '[aria-labelledby=gems-tier]');
    // 78 400 − 100 000 − 8 000
    expect(text(el.querySelector('.result__text'))).toBe('Na More Than Gems a Reveal Thyself ti chýba 29 600 gemov.');
    expect(plan(el)).toEqual([]);
  });

  it('counts with what the player values', async () => {
    const { el, type, router } = await render('/tools/gems?g=20000&f=0&m=0');
    expect(el.querySelector<HTMLInputElement>('#gems-fragments')!.value).toBe('0');
    expect(plan(el).map((row) => row.split(' | ')[0])).toEqual(['Wheel of Fortune', 'Zostane']);
    await type('gems-heads', '');
    expect(router.url).toBe('/tools/gems?g=20000&h=0&m=0&f=0');
    expect(text(el.querySelector('.result__text'))).toContain('Na žiadnu zastávku');
  });

  it('keeps the values folded, says when they are changed and never opens them by itself', async () => {
    const { el, type, router } = await render('/tools/gems?g=20000');
    const fold = el.querySelector<HTMLDetailsElement>('details.fold')!;
    expect(fold.open).toBe(false);
    expect(fold.querySelector('summary small')).toBeNull();
    await type('gems-heads', '500');
    expect(router.url).toBe('/tools/gems?g=20000&h=500');
    expect(fold.open).toBe(false);
    expect(text(fold.querySelector('summary small'))).toBe('upravené');
  });

  it('says in the bar what the plan costs', async () => {
    const { el, bar, press } = await render('/tools/gems?g=50000&d=1400');
    const costs = plan(el)
      .filter((row) => !row.startsWith('Zostane'))
      .map((row) => Number(row.split(' | ')[1].replace(/\D/g, '')));
    expect(bar().title()).toBe('Holy Knight’s Treasure a ďalšie (2)');
    expect(Number(bar().value()!.replace(/\D/g, ''))).toBe(costs.reduce((sum, n) => sum + n, 0));
    await press('25 000', '[aria-labelledby=gems-tier]');
    // the tier belongs to the plan and its price
    const [first] = plan(el)[0].split(' | ');
    expect(bar().title().startsWith(first)).toBe(true);
    expect(Number(bar().value()!.replace(/\D/g, ''))).toBeGreaterThanOrEqual(100_000);
  });

  it('opens the values a shared address brings', async () => {
    const { el } = await render('/tools/gems?g=20000&h=500');
    expect(el.querySelector<HTMLDetailsElement>('details.fold')!.open).toBe(true);
  });

  it('survives a nonsense address', async () => {
    const { el } = await render('/tools/gems?g=abc&d=-5&w=9&t=3&r=x&h=');
    expect(text(el.querySelector('.result__number'))).toBe('280 gemov');
    expect(el.querySelector('[aria-labelledby=gems-wheels] [aria-pressed=true]')?.textContent).toBe('1');
  });
});
