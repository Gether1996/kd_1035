import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { drawInSteps } from './draw-in-steps';

describe('drawInSteps', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  const setup = (ids: number[]) => {
    const open = signal<number[]>(ids);
    const { drawn, settled } = TestBed.runInInjectionContext(() => drawInSteps(open));
    const step = () => {
      TestBed.tick();
      vi.advanceTimersByTime(16);
      return [...drawn()];
    };
    return { open, drawn, settled, step };
  };

  it('draws the first ones at once and the rest a few at a time, then no timer is left', () => {
    const { open, drawn, settled, step } = setup([]);
    open.set([1, 2, 3, 4, 5, 6, 7]);
    expect([...drawn()]).toEqual([1, 2, 3]);
    // skipped off the screen only once their height is known – a step later
    expect(settled().size).toBe(0);
    expect(step()).toEqual([1, 2, 3, 4, 5, 6]);
    expect([...settled()]).toEqual([1, 2, 3]);
    expect(step()).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect([...settled()]).toEqual([1, 2, 3, 4, 5, 6]);
    TestBed.tick();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('a card opened above others is there at once and none of them is drawn again', () => {
    const { open, drawn } = setup([1, 2, 3]);
    expect(drawn().size).toBe(3);
    open.set([0, 1, 2, 3]);
    expect(drawn()).toEqual(new Set([0, 1, 2, 3]));
  });

  it('a filter keeps the cards that remain; those that return are drawn in steps again', () => {
    const { open, drawn, step } = setup([1, 2, 3, 4, 5, 6, 7, 8]);
    step();
    step();
    open.set([2, 5, 6, 7, 8]);
    expect(drawn()).toEqual(new Set([2, 5, 6, 7, 8]));
    open.set([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(drawn().size).toBe(8);
    expect(step().length).toBe(9);
    // closed and opened again: nothing remembers it
    open.set([]);
    expect(drawn().size).toBe(0);
  });
});
