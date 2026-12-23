import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { ManageData } from '../../../core/events-admin-api';
import { EventsPanel } from './events-panel';

describe('EventsPanel', () => {
  const event = {
    id: 7, name_sk: 'Ark of Osiris', name_cs: '', icon: '', icon_url: null, is_active: true, irregular: false,
    repeat_days: 14, players: 0, next_start: null, usual_time: '14:00', time_basis: 'utc', show_on_web: true, variants: [],
  };

  const data = (events: object[]) =>
    ({ events, icons: [], guides: [], reminder_choices: [], webhook: true }) as unknown as ManageData;

  function setup() {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])] });
    const panel = TestBed.createComponent(EventsPanel);
    panel.componentRef.setInput('data', data([event]));
    panel.detectChanges();
    return {
      panel,
      http: TestBed.inject(HttpTestingController),
      box: (panel.nativeElement as HTMLElement).querySelector<HTMLInputElement>('input[role=switch]')!,
    };
  }

  it('a click turns the event off, another one while saving does nothing', async () => {
    const { panel, http, box } = setup();
    box.click();
    expect(box.checked).toBe(false);
    panel.detectChanges();
    expect(box.getAttribute('aria-disabled')).toBe('true');
    expect(box.disabled).toBe(false); // keeps the keyboard focus

    box.click();
    expect(box.checked).toBe(false);
    const request = http.expectOne((r) => r.method === 'PATCH');
    expect(request.request.body).toEqual({ is_active: false });
    request.flush({});
    await panel.whenStable();
    panel.detectChanges();
    expect(box.hasAttribute('aria-disabled')).toBe(false);
  });

  it('keeps the focus on the switch when its row moves to the end of the reloaded list', async () => {
    const { panel, http, box } = setup();
    document.body.append(panel.nativeElement);
    try {
      box.focus();
      box.click();
      http.expectOne((r) => r.method === 'PATCH').flush({});
      await panel.whenStable();
      panel.componentRef.setInput('data', data([{ ...event, id: 8 }, { ...event, is_active: false }]));
      panel.detectChanges();
      expect(document.activeElement?.id).toBe('event-switch-7');
    } finally {
      panel.nativeElement.remove();
    }
  });

  it('jumps back when the server refuses', async () => {
    const { panel, http, box } = setup();
    box.click();
    http.expectOne((r) => r.method === 'PATCH').flush({}, { status: 400, statusText: 'Bad Request' });
    await panel.whenStable();
    expect(box.checked).toBe(true);
  });
});
