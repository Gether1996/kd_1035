import { Location } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NavigationEnd, Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { I18n } from '../../core/i18n/i18n';
import { SAVE_DELAY_MS, TYPED_DELAY_MS, toolAddress } from './tool-address';

@Component({ template: '{{ value() }}', changeDetection: ChangeDetectionStrategy.OnPush })
class Tool {
  readonly v = input<string>();
  readonly address = toolAddress(
    () => ({ v: this.v() }),
    () => ({ v: this.value() }),
  );
  private readonly i18n = inject(I18n);
  // follows the language like the decimal comma of a field
  readonly value = this.address.linked(() => (this.i18n.locale() && this.v()) ?? '');
}

@Component({ template: 'other', changeDetection: ChangeDetectionStrategy.OnPush })
class Other {}

describe('toolAddress', () => {
  const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

  async function render() {
    let load!: () => void;
    const loaded = new Promise<void>((done) => (load = done));
    TestBed.configureTestingModule({
      providers: [
        provideRouter(
          [
            { path: 'tool', component: Tool },
            { path: 'cz/tool', component: Tool },
            { path: 'other', component: Other },
            { path: 'slow', loadComponent: () => loaded.then(() => Other) },
          ],
          withComponentInputBinding(),
        ),
      ],
    });
    const harness = await RouterTestingHarness.create();
    // opened from another page of the website, not directly
    await harness.navigateByUrl('/other', Other);
    const tool = await harness.navigateByUrl('/tool', Tool);
    return { tool, load, harness, router: TestBed.inject(Router) };
  }

  it('writes the choice a moment later and keeps what came meanwhile', async () => {
    const { tool, harness, router } = await render();
    tool.value.set('1');
    tool.address.save();
    expect(router.url).toBe('/tool');
    await wait(SAVE_DELAY_MS + 5);
    tool.value.set('12');
    await harness.fixture.whenStable();
    expect(router.url).toBe('/tool?v=1');
    expect(tool.value()).toBe('12');
  });

  it('does not cancel a page that is still loading', async () => {
    const { tool, load, harness, router } = await render();
    tool.value.set('1');
    tool.address.save();
    const opened = router.navigateByUrl('/slow');
    await wait(SAVE_DELAY_MS * 2 + 50);
    load();
    expect(await opened).toBe(true);
    await wait(SAVE_DELAY_MS + 50);
    await harness.fixture.whenStable();
    expect(router.url).toBe('/slow');
  });

  it('keeps a choice not saved yet for the way back', async () => {
    const { tool, harness, router } = await render();
    router.setUpLocationChangeListener();
    tool.value.set('1');
    tool.address.save();
    await harness.navigateByUrl('/other', Other);
    expect(router.url).toBe('/other');
    const back = new Promise<void>((done) => router.events.subscribe((event) => event instanceof NavigationEnd && done()));
    TestBed.inject(Location).back();
    await back;
    expect(router.url).toBe('/tool?v=1');
  });

  it('going back with a number not saved yet leaves the address of the other page alone', async () => {
    const { tool, router } = await render();
    router.setUpLocationChangeListener();
    const location = TestBed.inject(Location);
    tool.value.set('1');
    tool.address.save();
    const back = new Promise<void>((done) => router.events.subscribe((event) => event instanceof NavigationEnd && done()));
    location.back();
    await back;
    await wait(SAVE_DELAY_MS + 50);
    expect([router.url, location.path()]).toEqual(['/other', '/other']);
  });

  it('saves after a pause in typing, once', async () => {
    const { tool, router } = await render();
    const navigate = vi.spyOn(router, 'navigate');
    tool.value.set('1');
    tool.address.typed();
    await wait(SAVE_DELAY_MS + 50);
    expect(router.url).toBe('/tool');
    await wait(TYPED_DELAY_MS - SAVE_DELAY_MS + 300);
    expect(router.url).toBe('/tool?v=1');
    // leaving the field afterwards has nothing to add
    tool.address.save();
    await wait(SAVE_DELAY_MS + 50);
    expect(navigate).toHaveBeenCalledTimes(1);
  });

  it('adds nothing to another page the player went to', async () => {
    const { tool, harness, router } = await render();
    tool.value.set('1');
    tool.address.save();
    await harness.navigateByUrl('/other', Other);
    await wait(SAVE_DELAY_MS + 50);
    expect(router.url).toBe('/other');
  });

  it('takes a choice not saved yet over to the other language', async () => {
    const { tool, harness, router } = await render();
    tool.value.set('1');
    tool.address.save();
    const other = await harness.navigateByUrl('/cz/tool', Tool);
    expect(other).not.toBe(tool);
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(router.url).toBe('/cz/tool?v=1');
    expect(other.value()).toBe('1');
  });

  it('takes its own address again after a foreign one', async () => {
    const { tool, harness, router } = await render();
    tool.value.set('1');
    tool.address.save();
    await wait(SAVE_DELAY_MS + 50);
    await router.navigateByUrl('/tool');
    harness.detectChanges();
    expect(tool.value()).toBe('');
    await router.navigateByUrl('/tool?v=1');
    harness.detectChanges();
    expect(tool.value()).toBe('1');
  });
});
