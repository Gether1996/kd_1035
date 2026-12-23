import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { drawInSteps } from './draw-in-steps';

describe('drawInSteps', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  it('gives the first ones at once and the rest a few at a time; a changed filter starts again', () => {
    const open = signal<number[]>([]);
    const filter = signal('');
    const drawn = TestBed.runInInjectionContext(() => drawInSteps(open, filter));
    const step = () => {
      TestBed.tick();
      vi.advanceTimersByTime(16);
      return [...drawn.ids()];
    };
    open.set([1, 2, 3, 4, 5, 6, 7]);
    expect([...drawn.ids()]).toEqual([1, 2, 3]);
    expect(step()).toEqual([1, 2, 3, 4, 5, 6]);
    expect(step()).toEqual([1, 2, 3, 4, 5, 6, 7]);
    // done: no timer is left running
    TestBed.tick();
    expect(vi.getTimerCount()).toBe(0);
    // one more opened by hand is there at once
    open.update((ids) => [...ids, 8]);
    expect(drawn.ids().has(8)).toBe(true);
    filter.set('a');
    expect(drawn.ids().size).toBe(3);
    step();
    step();
    expect(drawn.ids().size).toBe(8);
    drawn.restart();
    expect(drawn.ids().size).toBe(3);
  });
});
