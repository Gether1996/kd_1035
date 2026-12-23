import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GuideEvent } from '../../core/guides-api';
import { GuideEvents } from './guide-events';

describe('GuideEvents', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('"Zajtra", "Dnes" and "Prebieha" move on in a guide left open', async () => {
    vi.useFakeTimers({ now: new Date('2026-12-31T20:30:00Z'), toFake: ['Date'] });
    const every = vi.spyOn(globalThis, 'setInterval');
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(GuideEvents);
    const run = { id: 1, name_sk: 'Silk Road', name_cs: '', name_en: '', icon: null, irregular: true, duration_minutes: 120 };
    fixture.componentRef.setInput('events', [
      { ...run, start: '2027-01-01T19:00:00Z', end: '2027-01-01T21:00:00Z' } as unknown as GuideEvent,
    ]);
    fixture.detectChanges();
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const at = (iso: string) => {
      vi.setSystemTime(new Date(iso));
      for (const [tick, ms] of every.mock.calls) if (ms === 60_000) (tick as () => void)();
      fixture.detectChanges();
      return el.querySelector('.event__when')!.textContent!.replace(/\s+/g, ' ').trim();
    };
    expect(at('2026-12-31T20:31:00Z')).toContain('Zajtra');
    expect(at('2027-01-01T08:01:00Z')).toContain('Dnes');
    expect(at('2027-01-01T08:01:00Z')).not.toContain('Prebieha');
    expect(at('2027-01-01T19:31:00Z')).toContain('Prebieha');
  });
});
