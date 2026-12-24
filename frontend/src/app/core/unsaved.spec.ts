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
    expect(leave('/marches', '/kvk')).toBe(true);
    expect(closing()).toBe(false);

    form.componentInstance.dirty.set(true);
    TestBed.tick();
    expect(leave('/marches', '/marches?cmd=Attila')).toBe(true); // the page stays
    expect(leave('/marches?tab=account', '/marches?tab=account&cmd=a#x')).toBe(true);
    expect(confirm).not.toHaveBeenCalled();
    expect(leave('/marches', '/kvk')).toBe(false);
    // the form lives in one tab: its button and a link of the menu to the plain page
    expect(leave('/marches', '/marches?tab=account')).toBe(false);
    expect(leave('/hall-of-fame?tab=edit', '/hall-of-fame')).toBe(false);
    expect(leave('/marches', '/marches?player=5')).toBe(false);
    expect(confirm).toHaveBeenCalledWith('Máš tu neuložené zmeny. Zahodiť ich?');
    expect(closing()).toBe(true);
    confirm.mockReturnValue(true);
    expect(leave('/marches', '/kvk')).toBe(true);

    form.destroy();
    confirm.mockClear();
    expect(leave('/marches', '/kvk')).toBe(true);
    expect(closing()).toBe(false);
    expect(confirm).not.toHaveBeenCalled();
    confirm.mockRestore();
  });
});
