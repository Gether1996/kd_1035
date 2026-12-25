import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { Auth } from '../../core/auth';
import { Scroll } from '../../core/scroll';
import { Seo } from '../../core/seo';
import { SAVE_DELAY_MS } from '../tools/tool-address';
import { CrystalPage } from './crystal-page';

describe('CrystalPage', () => {
  const scrolled = vi.fn();

  beforeEach(() => {
    scrolled.mockClear();
    Element.prototype.scrollIntoView = scrolled;
    Element.prototype.scrollTo = vi.fn() as never;
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {}, removeEventListener() {} }));
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
  });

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
    await harness.navigateByUrl(url, CrystalPage);
    const el = harness.routeNativeElement as HTMLElement;
    const settle = async () => {
      harness.detectChanges();
      await new Promise((done) => setTimeout(done, SAVE_DELAY_MS + 20));
      harness.detectChanges();
      await harness.fixture.whenStable();
    };
    const press = async (selector: string) => {
      el.querySelector<HTMLButtonElement>(selector)!.click();
      await settle();
    };
    await settle();
    return { el, press, router: TestBed.inject(Router) };
  }

  const step = (el: HTMLElement) => el.querySelector('[aria-current=step] .ct__step-n')?.textContent;

  it('keeps the troops and the step in the address', async () => {
    const { el, press, router } = await render('/tools/crystal-tech');
    expect(step(el)).toBe('1');
    await press('.ct__troops button:nth-child(2)');
    await press('.ct__nav button:last-child');
    expect(step(el)).toBe('2');
    expect(router.url).toBe('/tools/crystal-tech?t=archer&s=2');
  });

  it('comes back to the last step in this browser, a shared one wins and does not replace it', async () => {
    const first = await render('/tools/crystal-tech');
    await first.press('.ct__troops button:nth-child(2)');
    await first.press('.ct__nav button:last-child');
    TestBed.resetTestingModule();
    const again = await render('/tools/crystal-tech');
    expect(step(again.el)).toBe('2');
    expect(again.el.querySelector<HTMLSelectElement>('.ct__jump')!.selectedIndex).toBe(1);
    TestBed.resetTestingModule();
    expect(step((await render('/tools/crystal-tech?s=4')).el)).toBe('4');
    TestBed.resetTestingModule();
    expect(step((await render('/tools/crystal-tech')).el)).toBe('2');
  });

  it('opens the shared step, a nonsense one is the first', async () => {
    const { el } = await render('/tools/crystal-tech?t=cavalry&s=7');
    expect(step(el)).toBe('7');
    expect(el.querySelector('.ct__troops [aria-pressed=true]')?.textContent).toContain('Jazda');
    TestBed.resetTestingModule();
    expect(step((await render('/tools/crystal-tech?t=dragons&s=99')).el)).toBe('1');
  });

  it('brings the detail into sight and gives the focus back to the technology it was opened from', async () => {
    const { el, press } = await render('/tools/crystal-tech?s=4');
    await press('.ct__change');
    expect(el.querySelector('.ct__detail')).not.toBeNull();
    expect(scrolled.mock.contexts.some((node) => (node as Element).classList.contains('ct__detail-slot'))).toBe(true);
    document.body.append(el);
    // tapped again while the detail is off the screen: it stays and comes into sight
    const slot = el.querySelector('.ct__detail-slot')!;
    const off = vi.spyOn(slot, 'getBoundingClientRect').mockReturnValue({ top: 5000, bottom: 5300 } as DOMRect);
    await press('.ct__change');
    expect(el.querySelector('.ct__detail')).not.toBeNull();
    off.mockRestore();
    await press('.ct__close');
    expect(el.querySelector('.ct__detail')).toBeNull();
    expect(document.activeElement?.classList.contains('ct__change')).toBe(true);
    // from the keyboard: the focus goes to the detail, Esc closes it
    await press('.ct__change');
    expect(document.activeElement?.classList.contains('ct__detail-title')).toBe(true);
    document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(document.activeElement?.classList.contains('ct__change')).toBe(true);
    // the technology is not in the next step: the focus goes to it in the tree
    await press('.ct__change');
    await press('.ct__nav button:last-child');
    await press('.ct__close');
    expect(document.activeElement?.classList.contains('ct__node')).toBe(true);
  });
});
