import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PAGE_PRICE, PASSPORTS, PassportsPage, passportsFor } from './passports-page';
import { Auth } from '../../core/auth';
import { Scroll } from '../../core/scroll';

describe('passports', () => {
  it('gives the pages of the bracket; a limit belongs to the lower row; troops in the hospital do not count', () => {
    expect(passportsFor(9_000_000).pages).toBe(1);
    expect(passportsFor(10_000_000).pages).toBe(1);
    expect(passportsFor(10_000_001).pages).toBe(2);
    expect(passportsFor(42_500_000)).toEqual({ power: 42_500_000, pages: 15, credits: 15 * PAGE_PRICE, kvkPages: 5, row: 7 });
    expect(passportsFor(250_000_000).pages).toBe(75);
    // 42.5 M − 400 000 T4 × 4 − 100 000 T5 × 10 = 39.9 M → 12 pages
    expect(passportsFor(42_500_000, { t4: 400_000, t5: 100_000 }).pages).toBe(12);
  });

  it('at the end of a KvK the pages are fewer – the rows seen in the game’s own table in three videos', () => {
    // every row as the sources above the table give it: a typo in one costs a player pages
    expect(PASSPORTS.map(([, pages]) => pages)).toEqual([1, 2, 3, 4, 6, 9, 12, 15, 20, 25, 30, 35, 40, 45, 50, 55, 60, 65, 70, 75]);
    expect(PASSPORTS.map(([, , kvk]) => kvk)).toEqual([1, 1, 1, 1, 1, 2, 3, 5, 8, 12, 15, 20, 25, 32, 40, 47, 54, 61, 67, 73]);
    expect(PASSPORTS.slice(0, -1).map(([limit]) => limit)).toEqual(Array.from({ length: 19 }, (_, i) => 10 + i * 5));
    expect(passportsFor(51_000_000)).toMatchObject({ pages: 25, kvkPages: 12 });
    expect(passportsFor(70_000_000)).toMatchObject({ pages: 40, kvkPages: 25 });
    expect(passportsFor(84_000_000)).toMatchObject({ pages: 55, kvkPages: 47 });
    expect(passportsFor(120_000_000)).toMatchObject({ pages: 75, kvkPages: 73 });
    PASSPORTS.forEach(([, pages, kvk], i) => {
      expect(kvk).toBeLessThanOrEqual(pages);
      if (i) expect(kvk).toBeGreaterThanOrEqual(PASSPORTS[i - 1][2]);
    });
  });

  it('leads a visitor past the locked list of tools, an approved player through it', async () => {
    const user = signal<object | null>(null);
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: Scroll, useValue: { scrolled: signal(false), reducedMotion: true } },
        { provide: Auth, useValue: { user, ready: signal(true) } },
      ],
    });
    const fixture = TestBed.createComponent(PassportsPage);
    const links = async () => {
      await fixture.whenStable();
      return [...(fixture.nativeElement as HTMLElement).querySelectorAll('app-page-head a, nav a')].map((a) => a.getAttribute('href'));
    };
    expect(await links()).not.toContain('/tools');
    expect(await links()).toContain('/');
    user.set({ approved: true });
    expect(await links()).toContain('/tools');
  });

  it('shows the window of our KvK until it closes', async () => {
    vi.useFakeTimers({ now: new Date('2027-01-10T23:59:00Z'), toFake: ['Date'] });
    try {
      TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: Scroll, useValue: { scrolled: signal(false), reducedMotion: true } }] });
      const text = async () => {
        const fixture = TestBed.createComponent(PassportsPage);
        await fixture.whenStable();
        return (fixture.nativeElement as HTMLElement).querySelector('.window')?.textContent;
      };
      expect(await text()).toBe('V našom KvK: od 9. 1. 2027 (00:00 UTC) do konca sezóny 11. 1. 2027 (00:00 UTC).');
      vi.setSystemTime(new Date('2027-01-11T00:00:00Z'));
      expect(await text()).toBeUndefined();
    } finally {
      vi.useRealTimers();
    }
  });

  it('more troops than the power allows is a typo, not one page', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: Scroll, useValue: { scrolled: signal(false), reducedMotion: true } }] });
    const fixture = TestBed.createComponent(PassportsPage);
    const el = fixture.nativeElement as HTMLElement;
    await fixture.whenStable();
    const type = async (id: string, value: string) => {
      const field = el.querySelector<HTMLInputElement>('#passports-' + id)!;
      field.value = value;
      field.dispatchEvent(new Event('input'));
      await fixture.whenStable();
    };
    await type('power', '72,4');
    await type('t5', '20M');
    expect(el.querySelector('.is-error')?.textContent).toContain('aspoň toľko sily ako celý účet');
    expect(el.querySelector('#passports-t5')!.getAttribute('aria-invalid')).toBe('true');
    await type('t5', '100K');
    expect(el.querySelector('.is-error')).toBeNull();
    expect(el.querySelector('.result__number')).not.toBeNull();
    await type('power', '');
    await type('t5', '');
  });

  it('keeps the power typed before the prerendered page came alive', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: Scroll, useValue: { scrolled: signal(false), reducedMotion: true } }] });
    const early = Object.assign(document.createElement('input'), { id: 'passports-power', value: '42,5' });
    document.body.prepend(early);
    try {
      const fixture = TestBed.createComponent(PassportsPage);
      fixture.detectChanges();
      expect((fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('#passports-power')!.value).toBe('42,5');
    } finally {
      early.remove();
    }
  });

  it('keeps the troops typed before the prerendered page came alive and leaves their part open', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: Scroll, useValue: { scrolled: signal(false), reducedMotion: true } }] });
    const early = Object.assign(document.createElement('details'), { id: 'passports-hospital', open: true });
    early.innerHTML = '<input id="passports-t4" value="400 000"><input id="passports-t5">';
    document.body.prepend(early);
    try {
      const fixture = TestBed.createComponent(PassportsPage);
      fixture.detectChanges();
      const el = fixture.nativeElement as HTMLElement;
      expect(el.querySelector<HTMLInputElement>('#passports-t4')!.value).toBe('400 000');
      expect(el.querySelector<HTMLDetailsElement>('#passports-hospital')!.open).toBe(true);
    } finally {
      early.remove();
    }
  });

  it('takes the troops as the game writes them, says when it cannot, and keeps all of it for the other language', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: Scroll, useValue: { scrolled: signal(false), reducedMotion: true } }] });
    const fixture = TestBed.createComponent(PassportsPage);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const type = async (id: string, value: string) => {
      const input = el.querySelector<HTMLInputElement>(id)!;
      input.value = value;
      input.dispatchEvent(new Event('input'));
      await fixture.whenStable();
      return el.querySelector('.result')!.textContent!.trim();
    };
    await type('#passports-power', '42,5');
    // 42.5 M − 300 000 T5 × 10 = 39.5 M
    for (const t5 of ['300k', '0,3 mil', '300 000', '300.000']) expect(await type('#passports-t5', t5), t5).toContain('12 pasov');
    for (const t5 of ['1.5', 'veľa', '-5']) expect(await type('#passports-t5', t5), t5).toContain('Zadaj počet jednotiek');
    expect(el.querySelector('#passports-t5')!.getAttribute('aria-invalid')).toBe('true');
    expect(await type('#passports-t5', '')).toContain('15 pasov');
    await type('#passports-t5', '300k');

    const other = TestBed.createComponent(PassportsPage);
    other.detectChanges();
    const page = other.nativeElement as HTMLElement;
    expect(page.querySelector<HTMLInputElement>('#passports-power')!.value).toBe('42,5');
    expect(page.querySelector<HTMLInputElement>('#passports-t5')!.value).toBe('300k');
    expect(page.querySelector('.fold')!.hasAttribute('open')).toBe(true);
    expect(page.querySelector('.result__number')!.textContent).toContain('12 pasov');
  });

  it('shows the pages, the credits and what a little less power would cost', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: Scroll, useValue: { scrolled: signal(false), reducedMotion: true } }] });
    const fixture = TestBed.createComponent(PassportsPage);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('tbody tr').length).toBe(20);

    const input = el.querySelector<HTMLInputElement>('#passports-power')!;
    input.value = '42,5';
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    const result = el.querySelector('.result')!.textContent!.replace(/\s+/g, ' ');
    expect(result).toContain('15 pasov');
    expect(result).toMatch(/9\s000\s000 aliančných kreditov/);
    expect(result).toContain('Pri sile do 40 mil. potrebuješ len 12 pasov.');
    expect(result).toMatch(/Na konci KvK ?5 pasov ?3\s000\s000 aliančných kreditov – ušetríš 10 pasov/);
    expect(el.querySelector('.is-current td')?.textContent).toContain('40');
  });
});
