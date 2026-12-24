import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Auth } from '../../core/auth';
import { DESIGNS } from '../../core/design';
import { DesignBar } from '../../shared/design-bar';
import { DesignPage } from './design-page';
import { DESIGN_TEXTS } from './texts';

describe('Website design (/design) and the bar while trying one', () => {
  const html = document.documentElement;
  // jsdom loads no stylesheets: say that the design's own one is here
  const stylesheetsLoaded = () =>
    document.head.querySelectorAll('link[data-design]:not([data-ready])').forEach((link) => link.dispatchEvent(new Event('load')));
  const user = signal<{ is_superuser: boolean } | null>({ is_superuser: true });

  function setup() {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: Auth, useValue: { ready: signal(true), user } },
      ],
    });
    const page = TestBed.createComponent(DesignPage);
    const bar = TestBed.createComponent(DesignBar);
    // not whenStable(): the dev build's own question for the published design stays open here
    const settle = async () => {
      stylesheetsLoaded();
      await new Promise((done) => setTimeout(done));
      page.detectChanges();
      bar.detectChanges();
    };
    const button = (root: HTMLElement, text: string) =>
      [...root.querySelectorAll('button')].find((b) => b.textContent!.includes(text)) as HTMLButtonElement;
    return {
      page: page.nativeElement as HTMLElement,
      bar: bar.nativeElement as HTMLElement,
      http: TestBed.inject(HttpTestingController),
      settle,
      button,
    };
  }

  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener() {} })); // jsdom has none
    localStorage.clear();
    html.dataset['design'] = 'dusk';
    user.set({ is_superuser: true });
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    localStorage.clear();
    document.head.querySelectorAll('link[data-design]').forEach((link) => link.remove());
    delete html.dataset['design'];
  });

  it('is only for the superadmin', async () => {
    user.set({ is_superuser: false });
    const { page, settle } = setup();
    await settle();
    expect(page.querySelectorAll('.design')).toHaveLength(0);
    expect(page.querySelector('.state')).not.toBeNull();
  });

  it('tries a design in this browser, publishes it from the bar', async () => {
    const { page, bar, http, settle, button } = setup();
    await settle();
    expect(page.querySelectorAll('.design')).toHaveLength(DESIGNS.length);
    expect(bar.querySelector('.bar')).toBeNull();

    button(page.querySelectorAll<HTMLElement>('.design')[3], DESIGN_TEXTS.sk.tryOn).click();
    await settle();
    expect(html.dataset['design']).toBe('jade');
    expect(bar.querySelector('.bar')!.textContent).toContain(DESIGN_TEXTS.sk.designs.jade.name);

    button(bar, DESIGN_TEXTS.sk.publish).click();
    const put = http.expectOne((r) => r.method === 'PUT');
    expect(put.request.body).toEqual({ design: 'jade' });
    put.flush({ design: 'jade' });
    await settle();
    expect(html.dataset['design']).toBe('jade');
    expect(bar.querySelector('.bar')).toBeNull();
  });

  it('says when publishing failed and keeps the design as it was', async () => {
    const { page, http, settle, button } = setup();
    await settle();
    button(page.querySelectorAll<HTMLElement>('.design')[1], DESIGN_TEXTS.sk.publish).click();
    http.expectOne((r) => r.method === 'PUT').flush(null, { status: 500, statusText: 'x' });
    await settle();
    expect(page.querySelector('.message')!.textContent).toBe(DESIGN_TEXTS.sk.failed);
    expect(html.dataset['design']).toBe('dusk');
  });

  it('a visitor who is not the superadmin can only stop trying', async () => {
    localStorage.setItem('kd1035.design', 'siege');
    user.set(null);
    const { bar, settle, button } = setup();
    await settle();
    expect(bar.querySelectorAll('button')).toHaveLength(1);
    button(bar, DESIGN_TEXTS.sk.stop).click();
    await settle();
    expect(html.dataset['design']).toBe('dusk');
    expect(localStorage.getItem('kd1035.design')).toBeNull();
  });
});
