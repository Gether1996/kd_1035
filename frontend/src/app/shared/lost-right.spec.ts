import { signal } from '@angular/core';
import { lostRight } from './lost-right';

describe('lostRight', () => {
  it('is true only after a right the signed-in player had is gone', () => {
    const right = signal(false);
    const user = signal<string | null>('nelly');
    const lost = lostRight(right, user);
    expect(lost()).toBe(false); // never had it
    right.set(true);
    expect(lost()).toBe(false);
    right.set(false);
    expect(lost()).toBe(true);
    right.set(true);
    expect(lost()).toBe(false);
    // signed out: another notice says that
    right.set(false);
    user.set(null);
    expect(lost()).toBe(false);
    // another player signed in instead of the one with the right: nobody took anything from them
    user.set('slim');
    right.set(true);
    expect(lost()).toBe(false);
    user.set('bob');
    right.set(false);
    expect(lost()).toBe(false);
  });
});
