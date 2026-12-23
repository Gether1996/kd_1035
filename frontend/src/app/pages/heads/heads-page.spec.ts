import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { Scroll } from '../../core/scroll';
import { Seo } from '../../core/seo';
import { HeadsPage } from './heads-page';

describe('HeadsPage', () => {
  async function render(url: string) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes, withComponentInputBinding()),
        { provide: Scroll, useValue: { scrolled: signal(false), reducedMotion: true } },
        { provide: Seo, useValue: { set: () => undefined } },
      ],
    });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url, HeadsPage);
    const el = harness.routeNativeElement as HTMLElement;
    const settle = async () => {
      harness.detectChanges();
      await harness.fixture.whenStable();
      harness.detectChanges();
    };
    const pick = async (id: string, value: string) => {
      const select = el.querySelector<HTMLSelectElement>(`#${id}`)!;
      select.value = value;
      select.dispatchEvent(new Event('change'));
      await settle();
    };
    await settle();
    return { el, settle, pick, router: TestBed.inject(Router) };
  }
  const text = (el: HTMLElement, css: string) => el.querySelector(css)!.textContent!.replace(/\s+/g, ' ').trim();
  const button = (el: HTMLElement, label: string) =>
    Array.from(el.querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent!.trim() === label)!;

  it('opens with two skills to 5: exactly 190', async () => {
    const { el } = await render('/nastroje/hlavy');
    expect(text(el, '.result__number')).toBe('190 hláv');
    expect(text(el, '.result__text')).toContain('Presne');
    expect(el.querySelectorAll('.steps [data-state="need"]').length).toBe(8);
    expect(el.querySelector<HTMLSelectElement>('#target-2')!.disabled).toBe(true);
  });

  it('shows the best and the worst case and what own heads are missing', async () => {
    const { el } = await render('/nastroje/hlavy?n=1111&t=5511&h=300');
    expect(text(el, '.result__number')).toBe('190 – 690 hláv');
    expect(text(el, '.facts')).toContain('Ak nebudeš mať šťastie, chýba ti až390');
    expect(text(el, '.facts')).toContain('10 vylepšení, ostane 20');
  });

  it('writes the choice into the address and fits the target to the level', async () => {
    const { el, pick, router } = await render('/nastroje/hlavy?n=1100&t=1100');
    expect(text(el, '.result__text')).toBe('Cieľ už máš.');
    await pick('now-1', '4');
    expect(router.url).toBe('/nastroje/hlavy?n=1400&t=1400');
    await pick('target-0', '5');
    expect(router.url).toBe('/nastroje/hlavy?n=1400&t=5400');
    // locking a skill drops its target
    await pick('now-1', '0');
    expect(router.url).toBe('/nastroje/hlavy?n=1000&t=5000');
    expect(text(el, '.result__number')).toBe('50 hláv');
  });

  it('a quick target opens the skills it needs; an epic commander is cheaper', async () => {
    const { el, settle, router } = await render('/nastroje/hlavy');
    button(el, '5555').click();
    await settle();
    expect(router.url).toBe('/nastroje/hlavy?n=1111&t=5555');
    expect(text(el, '.result__number')).toBe('690 hláv');
    button(el, 'Epický').click();
    await settle();
    expect(router.url).toBe('/nastroje/hlavy?n=1111&t=5555&r=epic');
    expect(text(el, '.result__number')).toBe('440 hláv');
  });

  it('ignores nonsense in the address', async () => {
    const { el } = await render('/nastroje/hlavy?n=9999&t=abc&h=-5&r=x');
    expect(text(el, '.result__number')).toBe('190 hláv');
    expect(el.querySelector('.facts')).toBeNull();
  });

  it('a target alone opens the skills it needs', async () => {
    const { el } = await render('/nastroje/hlavy?t=5551');
    expect(el.querySelector<HTMLSelectElement>('#now-2')!.value).toBe('1');
    expect(text(el, '.result__number')).toBe('380 hláv');
  });

  it('a quick target does not leave skills open for the next one', async () => {
    const { el, settle, router } = await render('/nastroje/hlavy');
    button(el, '5551').click();
    await settle();
    button(el, '5511').click();
    await settle();
    expect(router.url).toBe('/nastroje/hlavy?n=1100&t=5500');
    expect(text(el, '.result__number')).toBe('190 hláv');
  });

  it('keeps what was typed before the page came alive and shows only what it counts', async () => {
    const early = document.body.appendChild(document.createElement('input'));
    early.id = 'heads-own';
    early.value = '1 500';
    const { el, settle, router } = await render('/nastroje/hlavy');
    early.remove();
    const own = el.querySelector<HTMLInputElement>('#heads-own')!;
    expect(own.value).toBe('1500');
    own.value = '30a0';
    own.dispatchEvent(new Event('input'));
    await settle();
    expect(own.value).toBe('300');
    expect(router.url).toContain('h=300');
  });
});
