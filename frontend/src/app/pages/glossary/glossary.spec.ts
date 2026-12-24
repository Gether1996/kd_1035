import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { Scroll } from '../../core/scroll';
import { Glossary } from './glossary';
import { TERMS } from './terms';

describe('Glossary', () => {
  it('has every term in both languages, with unique anchors', () => {
    const ids = TERMS.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const term of TERMS) {
      expect(term.sk.trim(), term.id).not.toBe('');
      expect(term.cs.trim(), term.id).not.toBe('');
      expect(term.en.trim(), term.id).not.toBe('');
      expect(term.id).toMatch(/^[a-z0-9-]+$/);
    }
  });

  async function render(url: string) {
    TestBed.configureTestingModule({ providers: [
        provideRouter(routes),
        { provide: Scroll, useValue: { scrolled: signal(false), reducedMotion: true } },
      ], });
    await TestBed.inject(Router).navigateByUrl(url);
    const fixture = TestBed.createComponent(Glossary);
    fixture.detectChanges();
    await fixture.whenStable();
    return { fixture, el: fixture.nativeElement as HTMLElement };
  }

  it('keeps what was typed into the prerendered field before the page came alive', async () => {
    const early = Object.assign(document.createElement('input'), { id: 'glossary-search', value: 'tazko' });
    document.body.prepend(early);
    try {
      const { el } = await render('/glossary');
      expect(el.querySelector<HTMLInputElement>('#glossary-search')!.value).toBe('tazko');
      expect(Array.from(el.querySelectorAll('.term'), (t) => t.id)).toEqual(['deads']);
    } finally {
      early.remove();
    }
  });

  it('the filter is in the address: it comes with the language switch and goes with a link to a term', async () => {
    const { fixture, el } = await render('/glossary');
    const router = TestBed.inject(Router);
    const input = el.querySelector<HTMLInputElement>('#glossary-search')!;
    input.value = 'teleport';
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(router.url).toBe('/glossary?q=teleport');
    expect(el.querySelector('#kvk')).toBeNull();
    fixture.componentRef.setInput('q', 'deads');
    await fixture.whenStable();
    expect(el.querySelector('#deads')).not.toBeNull();
    fixture.componentRef.setInput('q', undefined);
    await fixture.whenStable();
    expect(el.querySelector('#kvk')).not.toBeNull();
  });

  it('lists the terms by group and filters them without diacritics', async () => {
    const { fixture, el } = await render('/glossary');
    expect(el.querySelectorAll('.term').length).toBe(TERMS.length);
    expect(el.querySelector('#kvk dt')?.textContent).toContain('Kingdom versus Kingdom');

    const input = el.querySelector<HTMLInputElement>('#glossary-search')!;
    input.value = 'TAZKO'; // case and diacritics do not matter
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(Array.from(el.querySelectorAll('.term'), (t) => t.id)).toEqual(['deads']);

    input.value = 'tezce'; // the Czech text does not count on the Slovak page
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(el.querySelector('.empty')).not.toBeNull();
  });

  it('a link to a term the filter hides shows every term again', async () => {
    const harness = await (async () => {
      TestBed.configureTestingModule({
        providers: [provideRouter(routes), { provide: Scroll, useValue: { scrolled: signal(false), reducedMotion: true } }],
      });
      return RouterTestingHarness.create('/glossary');
    })();
    const el = harness.routeNativeElement as HTMLElement;
    const input = el.querySelector<HTMLInputElement>('#glossary-search')!;
    const filter = async (value: string) => {
      input.value = value;
      input.dispatchEvent(new Event('input'));
      await harness.fixture.whenStable();
    };
    await filter('tazko');
    expect(el.querySelector('#mge')).toBeNull();
    await harness.navigateByUrl('/glossary#mge');
    await harness.fixture.whenStable();
    expect(el.querySelector('#mge')).not.toBeNull();
    expect(input.value).toBe('');
    // a term the filter shows leaves it alone
    await filter('tazko');
    await harness.navigateByUrl('/glossary#deads');
    await harness.fixture.whenStable();
    expect(input.value).toBe('tazko');
  });

  it('speaks Czech under /cz', async () => {
    const { fixture, el } = await render('/cz/glossary');
    const input = el.querySelector<HTMLInputElement>('#glossary-search')!;
    input.value = 'těžce';
    input.dispatchEvent(new Event('input'));
    await fixture.whenStable();
    expect(Array.from(el.querySelectorAll('.term'), (t) => t.id)).toEqual(['deads']);
    expect(el.textContent).toContain('Slovník pojmů');
    expect(el.textContent).not.toContain('Migrácia');
  });
});
