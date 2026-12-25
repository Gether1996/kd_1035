import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Scroll } from '../../core/scroll';
import { LineUp } from './line-up';
import { FieldGuide } from './solve';

const c = (name: string) => [{ name, icon: `/${name}.webp` }];
const GUIDE: FieldGuide = {
  troop: 'cavalry', slug: 'cavalry-pairs', category: 'commanderi', title_sk: 'Páry pre jazdu', title_cs: 'Páry pro jízdu',
  pairs: [{ primary: c('Attila'), secondary: c('Achilles') }, { primary: c('Ivan'), secondary: c('Hector') }], lineups: [],
};

it('shows the marches, what is missing and the own march; the buttons stop at the limits', async () => {
  TestBed.configureTestingModule({ providers: [provideRouter([]), { provide: Scroll, useValue: { scrolled: signal(false), reducedMotion: true } }] });
  const fixture = TestBed.createComponent(LineUp);
  fixture.componentRef.setInput('guides', [GUIDE]);
  fixture.componentRef.setInput('owned', new Set(['attila', 'achilles', 'ivan']));
  fixture.componentRef.setInput('marches', [{ kind: 'cavalry', primary: 'Attila', secondary: 'Achilles' }]);
  await fixture.whenStable();
  const el: HTMLElement = fixture.nativeElement;
  expect(el.querySelector('h2')!.textContent).toContain('Zostava · 1 / 2');
  const rows = Array.from(el.querySelectorAll('.row')).map((r) => r.textContent!.replace(/\s+/g, ' '));
  expect(rows[0]).toContain('Attila + Achilles');
  expect(rows[0]).toContain('tvoj march');
  expect(rows[1]).toContain('1 voľné miesto');
  expect(rows[1]).toContain('Hector');
  const [less, more] = Array.from(el.querySelectorAll<HTMLButtonElement>('.mix__btn'));
  for (let i = 0; i < 4; i++) more.click();
  await fixture.whenStable();
  expect(el.querySelector('.mix__count')!.textContent).toBe('3');
  expect(more.getAttribute('aria-disabled')).toBe('true');
  for (let i = 0; i < 5; i++) less.click();
  await fixture.whenStable();
  expect(el.querySelector('.mix__count')!.textContent).toBe('1');
});
