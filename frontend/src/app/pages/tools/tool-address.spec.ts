import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { SAVE_DELAY_MS, toolAddress } from './tool-address';

@Component({ template: '{{ value() }}', changeDetection: ChangeDetectionStrategy.OnPush })
class Tool {
  readonly v = input<string>();
  readonly address = toolAddress(
    () => ({ v: this.v() }),
    () => ({ v: this.value() }),
  );
  readonly value = this.address.linked(() => this.v() ?? '');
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
            { path: 'slow', loadComponent: () => loaded.then(() => Other) },
          ],
          withComponentInputBinding(),
        ),
      ],
    });
    const harness = await RouterTestingHarness.create();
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
