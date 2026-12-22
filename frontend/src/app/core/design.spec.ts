import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Design } from './design';

describe('Design', () => {
  const html = document.documentElement;
  // jsdom loads no stylesheets: say that the design's own one is here
  const stylesheetsLoaded = () =>
    document.head.querySelectorAll('link[data-design]:not([data-ready])').forEach((link) => link.dispatchEvent(new Event('load')));

  function create(): { design: Design; http: HttpTestingController } {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    return { design: TestBed.inject(Design), http: TestBed.inject(HttpTestingController) };
  }

  beforeEach(() => {
    localStorage.clear();
    html.dataset['design'] = 'fjord';
  });
  afterEach(() => {
    localStorage.clear();
    document.head.querySelectorAll('link[data-design]').forEach((link) => link.remove());
    delete html.dataset['design'];
  });

  it('starts with the design nginx wrote into the page', () => {
    const { design } = create();
    expect(design.published()).toBe('fjord');
    expect(design.tried()).toBeNull();
    expect(html.dataset['design']).toBe('fjord');
  });

  it('shows a tried design only in this browser and remembers it', () => {
    const { design } = create();
    design.tryOn('jade');
    expect(html.dataset['design']).toBe('fjord'); // not before its stylesheet is loaded
    stylesheetsLoaded();
    expect(html.dataset['design']).toBe('jade');
    expect(localStorage.getItem('kd1035.design')).toBe('jade');
    expect(design.published()).toBe('fjord');
    design.tryOn(null);
    stylesheetsLoaded();
    expect(html.dataset['design']).toBe('fjord');
    expect(localStorage.getItem('kd1035.design')).toBeNull();
  });

  it('trying the published one ends the trying', () => {
    const { design } = create();
    design.tryOn('jade');
    design.tryOn('fjord');
    expect(design.tried()).toBeNull();
    expect(localStorage.getItem('kd1035.design')).toBeNull();
  });

  it('a tried design published meanwhile from another device is not a trial any more', () => {
    localStorage.setItem('kd1035.design', 'fjord');
    const { design } = create();
    expect(design.tried()).toBeNull();
    expect(localStorage.getItem('kd1035.design')).toBeNull();
  });

  it('ignores an unknown design in the storage and in the page', () => {
    localStorage.setItem('kd1035.design', 'neon');
    html.dataset['design'] = 'nonsense';
    const { design } = create();
    expect(design.tried()).toBeNull();
    expect(design.published()).toBe('dusk');
    expect(html.dataset['design']).toBe('dusk');
  });

  it('publishes for everyone and ends the trying', async () => {
    const { design, http } = create();
    design.tryOn('siege');
    stylesheetsLoaded();
    const done = design.publish('siege');
    const request = http.expectOne((r) => r.method === 'PUT' && r.url === '/api/design/');
    expect(request.request.body).toEqual({ design: 'siege' });
    request.flush({ design: 'siege' });
    await done;
    expect(design.published()).toBe('siege');
    expect(design.tried()).toBeNull();
    expect(html.dataset['design']).toBe('siege');
  });

  it('keeps the look when the stylesheet of the tried design does not load', () => {
    const { design } = create();
    design.tryOn('throne');
    document.head.querySelector('link[href="design-throne.css"]')!.dispatchEvent(new Event('error'));
    expect(html.dataset['design']).toBe('fjord');
    expect(document.head.querySelector('link[href="design-throne.css"]')).toBeNull();
  });

  it('uses the stylesheet nginx already put into the page', () => {
    const link = document.createElement('link');
    link.setAttribute('href', 'design-fjord.css');
    document.head.append(link);
    create();
    expect(document.head.querySelectorAll('link[href="design-fjord.css"]')).toHaveLength(1);
    link.remove();
  });

  it('a refused publish changes nothing', async () => {
    const { design, http } = create();
    const done = design.publish('siege');
    http.expectOne((r) => r.method === 'PUT').flush({}, { status: 403, statusText: 'Forbidden' });
    await expect(done).rejects.toBeTruthy();
    expect(design.published()).toBe('fjord');
  });
});
