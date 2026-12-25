import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { Auth } from '../../core/auth';
import { Scroll } from '../../core/scroll';
import { Seo } from '../../core/seo';
import { SAVE_DELAY_MS } from '../tools/tool-address';
import { LevelPage } from './level-page';

describe('LevelPage', () => {
  async function render(url: string) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes, withComponentInputBinding()),
        { provide: Scroll, useValue: { scrolled: signal(false), reducedMotion: true } },
        { provide: Seo, useValue: { set: () => undefined } },
        { provide: Auth, useValue: { ready: () => true, failed: () => false, user: signal({ approved: true }) } },
      ],
    });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url, LevelPage);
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
    };
    await settle();
    return { el, settle, type, router: TestBed.inject(Router) };
  }
  const text = (el: HTMLElement, css: string) => el.querySelector(css)?.textContent!.replace(/\s+/g, ' ').trim();
  const facts = (el: HTMLElement) => Array.from(el.querySelectorAll('.facts > div'), (div) => Array.from(div.children, (part) => part.textContent!.replace(/\s+/g, ' ').trim()).join(' '));
  const targets = (el: HTMLElement) => Array.from(el.querySelectorAll('[aria-labelledby=lvl-target] button'), (b) => b.textContent!.trim());

  it('shows the XP at once, without tomes', async () => {
    const { el } = await render('/tools/commander-level');
    expect(text(el, '#lvl-result')).toBe('Treba na level 50');
    expect(text(el, '.result__number')).toBe('17 040 000 XP');
    expect(text(el, '.result__text')).toBe('Na level 50 musí mať commander 5 hviezd.');
    expect(facts(el)).toEqual([]);
  });

  it('with tomes says how far they go and what is missing; the address keeps it', async () => {
    const { el, type, router } = await render('/tools/commander-level');
    await type('lvl-tome-50000', '20', 'input', 'change');
    // 40 → 41 takes 960 000
    expect(facts(el)).toEqual(['Máš v tomoch 1 000 000 XP', 'Stačí najmenej na level 41', 'Chýba najviac 16 040 000 XP']);
    await type('lvl-now', '49', 'change');
    await type('lvl-tome-50000', '60', 'input', 'change');
    expect(facts(el)).toEqual(['Máš v tomoch 3 000 000 XP', 'Stačí najmenej na level 50', 'Zostane najmenej 180 000 XP']);
    expect(router.url).toBe('/tools/commander-level?l=49&b=......60');
  });

  it('offers only targets over the level and moves on when the level passes the target', async () => {
    const { el, type } = await render('/tools/commander-level?l=37&t=40&r=epic');
    expect(targets(el)).toEqual(['40', '50', '60']);
    expect(text(el, '.result__number')).toBe('1 395 000 XP');
    expect(text(el, '.result__text')).toContain('4 hviezdy');
    await type('lvl-now', '50', 'change');
    expect(targets(el)).toEqual(['60']);
    expect(text(el, '#lvl-result')).toBe('Treba na level 60');
    await type('lvl-now', '60', 'change');
    expect(text(el, '[role=status] .result__text')).toBe('Level 60 je najvyšší, viac netreba.');
    expect(el.querySelector('.tomes')).toBeNull();
  });

  it('takes nonsense in the address as nothing', async () => {
    const { el } = await render('/tools/commander-level?l=99&t=45&r=x&b=abc');
    expect(text(el, '.result__number')).toBe('17 040 000 XP');
  });
});
