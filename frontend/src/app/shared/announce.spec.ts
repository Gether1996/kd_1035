import { TestBed } from '@angular/core/testing';
import { ANNOUNCE_DELAY_MS, Announce } from './announce';

describe('Announce', () => {
  afterEach(() => vi.useRealTimers());

  it('says only the last text, after a pause, and nothing on opening', () => {
    vi.useFakeTimers();
    const fixture = TestBed.createComponent(Announce);
    const said = () => (fixture.nativeElement as HTMLElement).querySelector('[role=status]')!.textContent;
    const set = (text: string, wait: number) => {
      fixture.componentRef.setInput('text', text);
      fixture.detectChanges();
      vi.advanceTimersByTime(wait);
      fixture.detectChanges();
    };
    set('opened', ANNOUNCE_DELAY_MS);
    expect(said()).toBe('');
    set('1', ANNOUNCE_DELAY_MS / 2);
    set('12', ANNOUNCE_DELAY_MS / 2);
    expect(said()).toBe('');
    set('123', ANNOUNCE_DELAY_MS);
    expect(said()).toBe('123');
  });
});
