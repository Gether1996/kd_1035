import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Scroll } from '../../core/scroll';
import { ResultBar } from './result-bar';

describe('ResultBar', () => {
  let seen: (entries: object[]) => void;
  let heading: HTMLElement;

  beforeEach(() => {
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback: (entries: object[]) => void) {
          seen = callback;
        }
        observe() {}
        disconnect() {}
      },
    );
    document.body.insertAdjacentHTML('beforeend', '<section id="s"><h2 id="the-result">Potrebuješ</h2></section>');
    heading = document.getElementById('the-result')!;
    heading.closest('section')!.scrollIntoView = vi.fn();
    TestBed.configureTestingModule({ providers: [{ provide: Scroll, useValue: { scrolled: signal(false), reducedMotion: true } }] });
  });

  afterEach(() => {
    document.getElementById('s')?.remove();
    vi.unstubAllGlobals();
  });

  async function open(value: string | null) {
    const fixture = TestBed.createComponent(ResultBar);
    fixture.componentRef.setInput('for', 'the-result');
    fixture.componentRef.setInput('title', 'Potrebuješ');
    fixture.componentRef.setInput('value', value);
    await fixture.whenStable();
    const at = async (isIntersecting: boolean) => {
      seen([{ isIntersecting: !isIntersecting }, { isIntersecting }]); // the last one is the current state
      await fixture.whenStable();
    };
    return { at, bar: () => (fixture.nativeElement as HTMLElement).querySelector('button') };
  }

  it('says the result only while it is below the screen', async () => {
    const { at, bar } = await open('190 hláv');
    expect(bar()).toBeNull();
    await at(false);
    expect(bar()?.textContent).toContain('190 hláv');
    await at(true);
    expect(bar()).toBeNull();
  });

  it('is not there while there is nothing to count', async () => {
    const { at, bar } = await open(null);
    await at(false);
    expect(bar()).toBeNull();
  });

  it('a tap goes to the result and takes the focus there', async () => {
    const { at, bar } = await open('190 hláv');
    await at(false);
    bar()!.click();
    expect(heading.closest('section')!.scrollIntoView).toHaveBeenCalled();
    expect(document.activeElement).toBe(heading);
  });

  it('with `above` leads up as well', async () => {
    const fixture = TestBed.createComponent(ResultBar);
    fixture.componentRef.setInput('for', 'the-result');
    fixture.componentRef.setInput('title', 'Skin');
    fixture.componentRef.setInput('value', '+6 %');
    fixture.componentRef.setInput('above', true);
    await fixture.whenStable();
    const icon = () => (fixture.nativeElement as HTMLElement).querySelector('button use')?.getAttribute('href');
    seen([{ isIntersecting: false, boundingClientRect: { top: -900 } }]);
    await fixture.whenStable();
    expect(icon()).toContain('chevron-up');
    seen([{ isIntersecting: false, boundingClientRect: { top: 900 } }]);
    await fixture.whenStable();
    expect(icon()).toContain('chevron-down');
  });
});
