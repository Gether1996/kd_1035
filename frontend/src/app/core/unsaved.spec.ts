import { Component, inject, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, RouterStateSnapshot, provideRouter } from '@angular/router';
import { UnsavedWork, leaveUnsaved } from './unsaved';

@Component({ template: '' })
class Form {
  readonly dirty = signal(false);

  constructor() {
    inject(UnsavedWork).watch(this.dirty);
  }
}

describe('UnsavedWork', () => {
  const leave = (from: string, to: string) =>
    TestBed.runInInjectionContext(() =>
      leaveUnsaved(null, {} as ActivatedRouteSnapshot, { url: from } as RouterStateSnapshot, { url: to } as RouterStateSnapshot),
    );
  const closing = () => !dispatchEvent(new Event('beforeunload', { cancelable: true }));

  it('asks before leaving the page and closing the tab while a form is unsaved, not after it is gone', () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const form = TestBed.createComponent(Form);
    TestBed.tick();
    expect(leave('/marche', '/kvk')).toBe(true);
    expect(closing()).toBe(false);

    form.componentInstance.dirty.set(true);
    TestBed.tick();
    expect(leave('/marche', '/marche?cmd=Attila')).toBe(true); // the page stays
    expect(confirm).not.toHaveBeenCalled();
    expect(leave('/marche', '/kvk')).toBe(false);
    expect(confirm).toHaveBeenCalledWith('Máš tu neuložené zmeny. Zahodiť ich?');
    expect(closing()).toBe(true);
    confirm.mockReturnValue(true);
    expect(leave('/marche', '/kvk')).toBe(true);

    form.destroy();
    confirm.mockClear();
    expect(leave('/marche', '/kvk')).toBe(true);
    expect(closing()).toBe(false);
    expect(confirm).not.toHaveBeenCalled();
    confirm.mockRestore();
  });
});
