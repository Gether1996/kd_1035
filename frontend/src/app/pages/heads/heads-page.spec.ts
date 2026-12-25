import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { Auth } from '../../core/auth';
import { MarchesApi, marchCommandersUrl } from '../../core/marches-api';
import { Scroll } from '../../core/scroll';
import { Seo } from '../../core/seo';
import { ResultBar } from '../tools/result-bar';
import { SAVE_DELAY_MS } from '../tools/tool-address';
import { HeadsPage } from './heads-page';

describe('HeadsPage', () => {
  async function render(url: string, marches: object[] | null = [], failing = false, approved = true) {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes, withComponentInputBinding()),
        { provide: Scroll, useValue: { scrolled: signal(false), reducedMotion: true } },
        { provide: Seo, useValue: { set: () => undefined } },
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: MarchesApi, useValue: { list: (when: () => boolean) => ({ hasValue: () => !!marches && when(), value: () => ({ marches }) }) } },
        // the tools are for approved players (tool-gate.ts)
        { provide: Auth, useValue: { ready: () => true, failed: () => false, reload: () => undefined, user: signal({ approved }) } },
      ],
    });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url, HeadsPage);
    const el = harness.routeNativeElement as HTMLElement;
    harness.detectChanges();
    const http = TestBed.inject(HttpTestingController);
    if (!approved) http.expectNone(marchCommandersUrl);
    else if (failing) http.expectOne(marchCommandersUrl).flush('down', { status: 500, statusText: 'Server Error' });
    else http.expectOne(marchCommandersUrl).flush(['Edward', 'Attila'].map((name) => ({ name, icon: '', pick: true })));
    const settle = async () => {
      harness.detectChanges();
      await new Promise((done) => setTimeout(done, SAVE_DELAY_MS + 20));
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
    const bar = () => harness.fixture.debugElement.query(By.directive(ResultBar)).componentInstance as ResultBar;
    return { el, settle, pick, bar, router: TestBed.inject(Router) };
  }
  const text = (el: HTMLElement, css: string) => el.querySelector(css)!.textContent!.replace(/\s+/g, ' ').trim();
  const button = (el: HTMLElement, label: string) =>
    Array.from(el.querySelectorAll<HTMLButtonElement>('button')).find((b) => b.textContent!.trim() === label)!;

  it('takes the skills over from the own marches, heads stay', async () => {
    const { el, settle, router } = await render('/tools/heads?n=5110&t=5110&h=300&r=epic', [
      { primary: 'Edward', primary_skills: '5511', secondary: 'Attila', secondary_skills: '5555' },
    ]);
    // the address wins until a tap
    expect(router.url).toBe('/tools/heads?n=5110&t=5110&h=300&r=epic');
    const items = el.querySelectorAll<HTMLButtonElement>('.mine__item');
    expect(Array.from(items, (b) => b.textContent!.replace(/\s+/g, ' ').trim())).toEqual(['Edward 5511']);
    expect(text(el, '#heads-mine')).toBe('Skilly podľa tvojich marchov');
    items[0].click();
    await settle();
    expect(router.url).toBe('/tools/heads?n=5511&t=5551&h=300');
    expect(items[0].getAttribute('aria-pressed')).toBe('true');
    expect(text(el, '.mine .field__hint')).toContain('zamknuté skilly');
    button(el, '5555').click();
    await settle();
    expect(items[0].getAttribute('aria-pressed')).toBe('true');
  });

  it('every commander gets the targets of the player, not what the one before raised', async () => {
    const { el, settle, router } = await render('/tools/heads', [
      { primary: 'Edward', primary_skills: '5111', secondary: 'Attila', secondary_skills: '5511' },
    ]);
    const [edward, attila] = el.querySelectorAll<HTMLButtonElement>('.mine__item');
    const tap = async (item: HTMLButtonElement) => {
      item.click();
      await settle();
      return router.url;
    };
    expect(await tap(edward)).toBe('/tools/heads?n=5111&t=5511');
    expect(await tap(attila)).toBe('/tools/heads?n=5511&t=5551');
    expect(await tap(edward)).toBe('/tools/heads?n=5111&t=5511');
    // a target the player chooses stays for the next ones
    button(el, '5555').click();
    await settle();
    expect(await tap(attila)).toBe('/tools/heads?n=5511&t=5555');
    expect(await tap(edward)).toBe('/tools/heads?n=5111&t=5555');
  });

  it('reads no marches for who may not open the tool', async () => {
    const { el } = await render('/tools/heads', [{ primary: 'Edward', primary_skills: '5111' }], false, false);
    expect(el.querySelector('app-tool-gate')).not.toBeNull();
    expect(el.querySelector('.mine')).toBeNull();
  });

  it('has no row of the marches when they do not load or the commanders fail', async () => {
    const { el } = await render('/tools/heads', null);
    expect(el.querySelector('.mine')).toBeNull();
    TestBed.resetTestingModule();
    const failed = await render('/tools/heads', [{ primary: 'Edward', primary_skills: '5511' }], true);
    expect(failed.el.querySelector('.mine')).toBeNull();
    expect(failed.el.querySelector('.result__number')).not.toBeNull();
  });

  it('says when the gold heads will be enough', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 24, 12) });
    try {
      const { el, settle, router } = await render('/tools/heads?h=100');
      expect(text(el, '.when__result')).toBe('Vyber VIP level alebo napíš, koľko zlatých hláv získaš.');
      button(el, '14+').click();
      await settle();
      // 90 missing, 3 a day
      expect(text(el, '.when__result')).toBe('Za 4 týždne získaš asi 84. Cieľ dosiahneš okolo 23. 1. 2027.');
      button(el, '7\u00a0000').click();
      await settle();
      expect(text(el, '.when__result')).toContain('asi 94');
      expect(router.url).toBe('/tools/heads?n=1100&t=5500&h=100&v=3&m=7');
      button(el, 'Epický').click();
      await settle();
      expect(el.querySelector('.when')).toBeNull();
    } finally {
      vi.useRealTimers();
    }
  });

  it('gives a range of days when luck decides, and gives up after 5 years', async () => {
    const { el } = await render('/tools/heads?n=1111&t=5151&o=50');
    expect(text(el, '.when__result')).toMatch(/^Za 4 týždne získaš asi 50\. Cieľ dosiahneš medzi \d+\. \d+\. 20\d\d a \d+\. \d+\. 20\d\d, podľa šťastia\.$/);
  });

  it('heads between the best and the worst case are not enough for sure', async () => {
    const { el } = await render('/tools/heads?n=1111&t=5151&h=300&v=3');
    expect(text(el, '.when__result')).toContain('Cieľ dosiahneš');
    TestBed.resetTestingModule();
    const { el: rich } = await render('/tools/heads?n=1111&t=5151&h=380&v=3');
    expect(text(rich, '.when__result')).not.toContain('Cieľ dosiahneš');
  });

  it('opens with two skills to 5: exactly 190', async () => {
    const { el } = await render('/tools/heads');
    expect(text(el, '.result__number')).toBe('190 hláv');
    expect(text(el, '.result__text')).toContain('Presne');
    expect(el.querySelectorAll('.steps [data-state="need"]').length).toBe(8);
    expect(el.querySelector<HTMLSelectElement>('#target-2')!.disabled).toBe(true);
  });

  it('shows the best and the worst case and what own heads are missing', async () => {
    const { el } = await render('/tools/heads?n=1111&t=5151&h=300');
    expect(text(el, '.result__number')).toBe('190 – 380 hláv');
    expect(text(el, '.result__text')).toContain('Podľa šťastia');
    expect(text(el, '.result__text')).toContain('Bez zámku to môže byť až 690.');
    expect(text(el, '.facts')).toContain('Ak nebudeš mať šťastie, chýba ti až80');
    expect(text(el, '.facts')).toContain('10 vylepšení, ostane 20');
  });

  it('the bar on phones says what is missing with own heads', async () => {
    const brief = async (url: string) => {
      TestBed.resetTestingModule();
      const { bar } = await render(url);
      return `${bar().title()}: ${bar().value()}`;
    };
    expect(await brief('/tools/heads')).toBe('Potrebuješ: 190 hláv');
    expect(await brief('/tools/heads?h=100')).toBe('Chýba ti: 90 hláv');
    expect(await brief('/tools/heads?h=189')).toBe('Chýba ti: 1 hlava');
    expect(await brief('/tools/heads?h=300')).toBe('Potrebuješ 190 hláv: Máš dosť');
  });

  it('says that the price holds with the skill lock', async () => {
    const { el } = await render('/tools/heads?n=1111&t=5511');
    expect(text(el, '.result__number')).toBe('190 hláv');
    expect(text(el, '.result__text')).toBe('Presne, ak v hre použiješ zámok skillov. Bez zámku to môže byť až 690.');
  });

  it('writes the choice into the address and fits the target to the level', async () => {
    const { el, pick, router } = await render('/tools/heads?n=1100&t=1100');
    expect(text(el, '.result__text')).toBe('Cieľ už máš.');
    await pick('now-1', '4');
    expect(router.url).toBe('/tools/heads?n=1400&t=1400');
    await pick('target-0', '5');
    expect(router.url).toBe('/tools/heads?n=1400&t=5400');
    // locking a skill drops its target
    await pick('now-1', '0');
    expect(router.url).toBe('/tools/heads?n=1000&t=5000');
    expect(text(el, '.result__number')).toBe('50 hláv');
  });

  it('a quick target opens the skills it needs; an epic commander is cheaper', async () => {
    const { el, settle, router } = await render('/tools/heads');
    button(el, '5555').click();
    await settle();
    expect(router.url).toBe('/tools/heads?n=1111&t=5555');
    expect(text(el, '.result__number')).toBe('690 hláv');
    button(el, 'Epický').click();
    await settle();
    expect(router.url).toBe('/tools/heads?n=1111&t=5555&r=epic');
    expect(text(el, '.result__number')).toBe('440 hláv');
  });

  it('ignores nonsense in the address', async () => {
    const { el } = await render('/tools/heads?n=9999&t=abc&h=-5&r=x');
    expect(text(el, '.result__number')).toBe('190 hláv');
    expect(el.querySelector('.facts')).toBeNull();
  });

  it('a target alone opens the skills it needs', async () => {
    const { el } = await render('/tools/heads?t=5551');
    expect(el.querySelector<HTMLSelectElement>('#now-2')!.value).toBe('1');
    expect(text(el, '.result__number')).toBe('380 hláv');
  });

  it('a quick target does not leave skills open for the next one', async () => {
    const { el, settle, router } = await render('/tools/heads');
    button(el, '5551').click();
    await settle();
    button(el, '5511').click();
    await settle();
    expect(router.url).toBe('/tools/heads?n=1100&t=5500');
    expect(text(el, '.result__number')).toBe('190 hláv');
  });

  it('keeps what was typed before the page came alive and shows only what it counts', async () => {
    const early = document.body.appendChild(document.createElement('input'));
    early.id = 'heads-own';
    early.value = '1 500';
    const { el, settle, router } = await render('/tools/heads');
    early.remove();
    const own = el.querySelector<HTMLInputElement>('#heads-own')!;
    expect(own.value).toBe('1500');
    own.value = '1 200';
    own.dispatchEvent(new Event('input'));
    own.dispatchEvent(new Event('change'));
    await settle();
    expect(own.value).toBe('1200');
    expect(router.url).toContain('h=1200');
  });

  it('keeps the levels chosen before the page came alive, the untouched ones come from the address', async () => {
    const early = Object.entries({ 'now-0': '3', 'now-1': '1', 'now-2': '0', 'now-3': '0', 'target-0': '5', 'target-1': '1' }).map(([id, value]) => {
      const field = document.body.appendChild(document.createElement('input'));
      return Object.assign(field, { id, value });
    });
    const { el } = await render('/tools/heads?n=1111&t=5511');
    early.forEach((field) => field.remove());
    const values = ['now-0', 'now-1', 'now-2', 'target-0', 'target-1'].map((id) => el.querySelector<HTMLSelectElement>(`#${id}`)!.value);
    expect(values).toEqual(['3', '1', '1', '5', '1']);
  });
});
