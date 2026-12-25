import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { describe, expect, it } from 'vitest';
import { CountField, CountFields, CountNote, countText } from './count-field';

@Component({
  imports: [CountField, CountNote],
  providers: [CountFields],
  template: `<input appCount [count]="value()" [max]="99999999" (counted)="value.set($event)" /><app-count-note /><input appCount note="other" aria-describedby="hint" [count]="''" [max]="9" /><app-count-note name="other" />`,
})
class Page {
  readonly value = signal('5');
}

describe('CountField – a count typed as the game writes it', () => {
  async function render() {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(Page);
    await fixture.whenStable();
    const field = fixture.nativeElement.querySelector('input') as HTMLInputElement;
    const type = async (text: string, leave = true) => {
      field.value = text;
      field.dispatchEvent(new Event('input'));
      await fixture.whenStable();
      if (leave) field.dispatchEvent(new Event('change'));
      await fixture.whenStable();
      return [fixture.componentInstance.value(), field.value];
    };
    const note = () => (fixture.nativeElement.querySelector('.field__error') as HTMLElement).textContent;
    return { fixture, field, type, note };
  }

  it('reads units and thousands, shows the digits on leaving', async () => {
    const { field, type, note } = await render();
    expect(field.value).toBe('5');
    for (const [text, digits] of [['1,5M', '1500000'], ['1.5 m', '1500000'], ['20K', '20000'], ['20 tis.', '20000'], ['12 500', '12500'], ['12,500', '12500'], ['1\u00a0234\u00a0567', '1234567'], ['', '']]) {
      expect(await type(text), text).toEqual([digits, digits]);
    }
    expect(note()).toBe('');
  });

  it('what is no count stays in the field, marked, and counts as nothing – never as another number', async () => {
    const { fixture, field, type, note } = await render();
    expect(await type('1,5', false)).toEqual(['', '1,5']);
    // still being typed
    expect([field.getAttribute('aria-invalid'), note()]).toEqual([null, '']);
    expect(await type('1,5')).toEqual(['', '1,5']);
    expect(field.getAttribute('aria-invalid')).toBe('true');
    expect(note()).toContain('12500, na počítači aj 20K alebo 1,5M');
    expect(field.getAttribute('aria-describedby')).toBe('count-note');
    // only the sentence next to it
    expect(Array.from(fixture.nativeElement.querySelectorAll('.field__error'), (p) => !!(p as HTMLElement).textContent)).toEqual([true, false]);
    expect(fixture.nativeElement.querySelectorAll('input')[1].getAttribute('aria-describedby')).toBe('hint');
    // the same text typed again: the browser sends no change, only blur
    await type('1,5', false);
    field.dispatchEvent(new Event('blur'));
    await fixture.whenStable();
    expect(field.getAttribute('aria-invalid')).toBe('true');
    expect(await type('9999M')).toEqual(['', '9999M']);
    expect(note()).toContain('priveľké, najviac 99');
    // a button of the page writes its own number
    fixture.componentInstance.value.set('300');
    await fixture.whenStable();
    expect([field.value, field.getAttribute('aria-invalid'), note()]).toEqual(['300', null, '']);
    // nothing is cut out of a text to make a number of the rest
    for (const text of ['-5', 'abc', '50 gemov', '1e5', '10-20', '2x500', '.5M']) {
      expect(await type(text), text).toEqual(['', text]);
      expect(note(), text).not.toBe('');
    }
    // emptied by the page, which counts it as empty already
    fixture.debugElement.injector.get(CountFields).clear();
    await fixture.whenStable();
    expect([field.value, note()]).toEqual(['', '']);
  });

  it('a text from an address or typed early', () => {
    expect(['12500000', '20K', '1,', '1,5', 'x', undefined, '999999999'].map((text) => countText(text, 99_999_999))).toEqual(['12500000', '20000', '1', '', '', '', '99999999']);
  });
});
