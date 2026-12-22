import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { KVK_START, KvkCountdown } from './kvk-countdown';

// a kingdom without a date has no countdown
describe.skipIf(!KVK_START)('KvkCountdown', () => {
  const start = Date.parse(KVK_START);
  afterEach(() => vi.useRealTimers());

  const at = async (now: number) => {
    vi.useFakeTimers({ now, toFake: ['Date', 'setInterval', 'clearInterval'] });
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(KvkCountdown);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    return { fixture, el, values: () => [...el.querySelectorAll('.countdown__value')].map((v) => v.textContent) };
  };

  it('counts days, hours, minutes and seconds and hides itself at the start', async () => {
    // 2 days 3 hours 4 minutes 5 seconds
    const { fixture, el, values } = await at(start - (((2 * 24 + 3) * 60 + 4) * 60 + 5) * 1000);
    expect(values()).toEqual(['2', '03', '04', '05']);
    expect(el.classList.contains('is-over')).toBe(false);
    vi.advanceTimersByTime(1000);
    await fixture.whenStable();
    expect(values()).toEqual(['2', '03', '04', '04']);
    vi.setSystemTime(start);
    vi.advanceTimersByTime(1000);
    await fixture.whenStable();
    expect(values()).toEqual([]);
    expect(el.classList.contains('is-over')).toBe(true);
  });

  it('is not there after the start', async () => {
    const { el, values } = await at(start + 1000);
    expect(values()).toEqual([]);
    expect(el.classList.contains('is-over')).toBe(true);
  });
});
