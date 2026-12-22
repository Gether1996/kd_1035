import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { KeepFocus } from './keep-focus';

@Component({
  imports: [KeepFocus],
  template: `<p>
      <button id="other">other</button>
      @if (asking()) {
        <span appKeepFocus="button:last-of-type" [focusBack]="['#bin', '#other']">
          <button id="yes">yes</button><button id="no" (click)="asking.set(false)">no</button>
        </span>
      } @else if (bin()) {
        <button id="bin" (click)="asking.set(true)">bin</button>
      }
    </p>
    <input id="elsewhere" />`,
})
class Page {
  readonly asking = signal(false);
  readonly bin = signal(true);
}

@Component({
  imports: [KeepFocus],
  template: `@for (row of ['a', 'b']; track row) {
    <p>
      @if (asked() === row) {
        <span appKeepFocus="button"><button [id]="'no-' + row" (click)="asked.set('')">no</button></span>
      } @else {
        <button [id]="'bin-' + row" (click)="asked.set(row)">bin</button>
      }
    </p>
  }`,
})
class Rows {
  readonly asked = signal('');
}

describe('KeepFocus', () => {
  it('a question that closes another one keeps the focus', async () => {
    const fixture = TestBed.createComponent(Rows);
    document.body.append(fixture.nativeElement);
    await fixture.whenStable();
    const press = async (id: string) => {
      const button = document.getElementById(id)!;
      button.focus();
      button.click();
      await fixture.whenStable();
      return document.activeElement?.id;
    };
    for (const [from, to] of [['bin-a', 'no-a'], ['bin-b', 'no-b'], ['bin-a', 'no-a'], ['no-a', 'bin-a']]) {
      expect(await press(from)).toBe(to);
    }
    fixture.nativeElement.remove();
  });

  const setup = async () => {
    const fixture = TestBed.createComponent(Page);
    document.body.append(fixture.nativeElement);
    await fixture.whenStable();
    const press = async (id: string) => {
      const button = fixture.nativeElement.querySelector(id) as HTMLElement;
      button.focus();
      button.click();
      await fixture.whenStable();
    };
    return { fixture, press, focused: () => document.activeElement?.id };
  };

  it('goes to the harmless answer and back to the button', async () => {
    const { press, focused } = await setup();
    await press('#bin');
    expect(focused()).toBe('no');
    await press('#no');
    expect(focused()).toBe('bin');
  });

  it('takes the next place when the button is gone too', async () => {
    const { fixture, press, focused } = await setup();
    await press('#bin');
    fixture.componentInstance.bin.set(false);
    await press('#no');
    expect(focused()).toBe('other');
  });

  it('never takes the focus from where the visitor went meanwhile', async () => {
    const { fixture, press, focused } = await setup();
    await press('#bin');
    (fixture.nativeElement.querySelector('#elsewhere') as HTMLElement).focus();
    fixture.componentInstance.asking.set(false);
    await fixture.whenStable();
    expect(focused()).toBe('elsewhere');
  });
});
