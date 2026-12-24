import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SiteUpdate } from './site-update';
import { agreedToLeave, askBeforeUnload } from './unsaved';

function setup(running: string | null, deployed: string) {
  document.querySelectorAll('script[data-test]').forEach((s) => s.remove());
  if (running) {
    const script = document.createElement('script');
    script.dataset['test'] = '';
    script.setAttribute('src', running);
    script.type = 'text/plain';
    document.head.append(script);
  }
  const fetch = vi
    .spyOn(globalThis, 'fetch')
    .mockResolvedValue(new Response(`<script src="${deployed}" type="module"></script>`));
  TestBed.configureTestingModule({ providers: [provideRouter([])] });
  return { update: TestBed.inject(SiteUpdate), fetch };
}

describe('SiteUpdate', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    agreedToLeave(0); // the page would be gone
  });

  it('notices a newer deployed build', async () => {
    const { update, fetch } = setup('main-OLD123.js', 'main-NEW456.js');
    await update.check(true);
    expect(fetch).toHaveBeenCalledWith('/index.csr.html', { cache: 'no-store' });
    expect(update.available()).toBe(true);
  });

  it('stays quiet on the same build and within a minute', async () => {
    const { update, fetch } = setup('main-SAME1.js', 'main-SAME1.js');
    await update.check(true);
    expect(update.available()).toBe(false);
    await update.check();
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('does nothing without a hashed bundle (ng serve)', async () => {
    const { update, fetch } = setup(null, 'main-NEW456.js');
    await update.check(true);
    expect(fetch).not.toHaveBeenCalled();
    expect(update.available()).toBe(false);
  });

  it('after a deploy another page loads fresh, a query change on the same page does not', async () => {
    const { update } = setup('main-OLD123.js', 'main-NEW456.js');
    const router = TestBed.inject(Router);
    router.resetConfig([{ path: '**', children: [] }]);
    await router.navigateByUrl('/guides');
    await update.check(true);
    const go = vi.spyOn(update as unknown as { go(url: string): void }, 'go').mockImplementation(() => {});
    await router.navigateByUrl('/guides?q=sun');
    expect(go).not.toHaveBeenCalled();
    // the other language of the page takes over what is typed there, a full load would lose it
    await router.navigateByUrl('/cz/guides');
    expect(go).not.toHaveBeenCalled();
    await router.navigateByUrl('/calendar');
    expect(go).toHaveBeenCalledWith('/calendar');
  });

  it('a page the visitor stays on (unsaved work) is not left for the new build', async () => {
    const { update } = setup('main-OLD123.js', 'main-NEW456.js');
    const router = TestBed.inject(Router);
    let leave = false;
    router.resetConfig([{ path: 'marches', children: [], canDeactivate: [() => leave] }, { path: '**', children: [] }]);
    await RouterTestingHarness.create('/marches');
    await update.check(true);
    const go = vi.spyOn(update as unknown as { go(url: string): void }, 'go').mockImplementation(() => {});
    await router.navigateByUrl('/calendar');
    expect(go).not.toHaveBeenCalled();
    leave = true;
    await router.navigateByUrl('/calendar');
    expect(go).toHaveBeenCalledWith('/calendar');
  });

  it('the button of the bar asks once when something is not saved', async () => {
    const { update } = setup('main-OLD123.js', 'main-NEW456.js');
    const restart = vi.spyOn(update as unknown as { restart(): void }, 'restart').mockImplementation(() => {});
    const sure = vi.spyOn(globalThis, 'confirm').mockReturnValue(false);
    const saved = askBeforeUnload();
    const asks = () => !dispatchEvent(new Event('beforeunload', { cancelable: true }));
    expect(asks()).toBe(true);
    update.reload();
    expect(restart).not.toHaveBeenCalled();
    sure.mockReturnValue(true);
    update.reload();
    expect(restart).toHaveBeenCalledTimes(1);
    // the page goes: the browser's own question does not come
    expect(asks()).toBe(false);
    saved();
    sure.mockClear();
    update.reload();
    expect([sure.mock.calls.length, restart.mock.calls.length]).toEqual([0, 2]);
  });

  it('asks before a page whose chunk is gone loads fresh and drops what is typed', async () => {
    const { update } = setup('main-OLD123.js', 'main-NEW456.js');
    const router = TestBed.inject(Router);
    const gone = () => Promise.reject(new TypeError('Failed to fetch dynamically imported module: /chunk-OLD.js'));
    router.resetConfig([{ path: 'cz/account', loadComponent: gone }, { path: '**', children: [] }]);
    await router.navigateByUrl('/account');
    const go = vi.spyOn(update as unknown as { go(url: string): void }, 'go').mockImplementation(() => {});
    const sure = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const end = askBeforeUnload();
    try {
      await router.navigateByUrl('/cz/account').catch(() => {});
      await vi.waitFor(() => expect(sure).toHaveBeenCalledTimes(1));
      expect(go).not.toHaveBeenCalled();
      sure.mockReturnValue(true);
      await router.navigateByUrl('/cz/account').catch(() => {});
      await vi.waitFor(() => expect(go).toHaveBeenCalledWith('/cz/account'));
    } finally {
      end();
      sessionStorage.clear();
    }
  });

  it('a part of the page a deploy removed brings the bar back', async () => {
    const { update } = setup('main-OLD123.js', 'main-NEW456.js');
    update.dismissed.set(true);
    update.partMissing();
    await vi.waitFor(() => expect(update.available()).toBe(true));
    expect(update.dismissed()).toBe(false);
  });
});

