import { Type, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { Auth } from '../../core/auth';
import { Scroll } from '../../core/scroll';
import { Seo } from '../../core/seo';
import { ApPage } from '../ap/ap-page';
import { ToolsPage } from './tools-page';

describe('the tools are for signed-in, approved players', () => {
  const seo = { set: vi.fn() };

  async function render(url: string, page: Type<unknown>, user: object | null, state = { ready: true, failed: false }) {
    const who = signal(user);
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes, withComponentInputBinding()),
        { provide: Scroll, useValue: { scrolled: signal(false), reducedMotion: true } },
        { provide: Seo, useValue: seo },
        {
          provide: Auth,
          useValue: {
            ready: () => state.ready,
            failed: () => state.failed,
            user: who,
            reload: () => undefined,
            accountLink: (next: string) => ({ path: '/account', query: { next } }),
          },
        },
      ],
    });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url, page);
    harness.detectChanges();
    await harness.fixture.whenStable();
    return { el: harness.routeNativeElement as HTMLElement, who, harness };
  }

  it('a visitor gets the link to sign in that leads back, not the tool', async () => {
    const { el } = await render('/tools/action-points?n=800', ApPage, null);

    expect(el.querySelector('h1')?.textContent).toContain('AP');
    expect(el.querySelector('.gate')?.textContent).toContain('Nástroje sú pre prihlásených hráčov kráľovstva.');
    expect(el.querySelector('.gate a')?.getAttribute('href')).toBe('/account?next=%2Ftools%2Faction-points%3Fn%3D800');
    expect(el.querySelector('input')).toBeNull();
    expect(el.querySelector('app-pending-approval')).toBeNull();
  });

  it('a player waiting for the approval is told so, and gets the tool once approved', async () => {
    const { el, who, harness } = await render('/tools/action-points', ApPage, { approved: false });

    expect(el.querySelector('app-pending-approval')).not.toBeNull();
    expect(el.querySelector('input')).toBeNull();

    who.set({ approved: true });
    harness.detectChanges();
    await harness.fixture.whenStable();

    expect(el.querySelector('app-tool-gate')).toBeNull();
    expect(el.querySelector('input')).not.toBeNull();
  });

  it('the superadmin gets in without the approval', async () => {
    const { el } = await render('/tools/action-points', ApPage, { approved: false, is_superuser: true });

    expect(el.querySelector('app-tool-gate')).toBeNull();
    expect(el.querySelector('input')).not.toBeNull();
  });

  it('shows nothing of the tool until it is known who is signed in, and says when that failed', async () => {
    const waiting = await render('/tools/action-points', ApPage, null, { ready: false, failed: false });

    expect(waiting.el.querySelector('.gate')).toBeNull();
    expect(waiting.el.querySelector('.gate__wait')?.textContent).toBe('Zisťujem, či si prihlásený…');
    expect(waiting.el.querySelector('input')).toBeNull();
    TestBed.resetTestingModule();

    const failed = await render('/tools/action-points', ApPage, null, { ready: true, failed: true });

    expect(failed.el.querySelector('.gate')?.textContent).toContain('Nepodarilo sa zistiť');
    expect(failed.el.querySelector('.gate a')).toBeNull();
  });

  it('the list of the tools is behind the same gate and out of search engines', async () => {
    const visitor = await render('/tools', ToolsPage, null);

    expect(visitor.el.querySelector('.tools')).toBeNull();
    expect(visitor.el.querySelector('.gate a')).not.toBeNull();
    expect(seo.set).toHaveBeenLastCalledWith(expect.objectContaining({ noindex: true }));
    TestBed.resetTestingModule();

    const player = await render('/cz/tools', ToolsPage, { approved: true });

    expect(player.el.querySelectorAll('.tools a').length).toBeGreaterThan(5);
    expect(player.el.querySelector('.tools a')?.getAttribute('href')).toBe('/cz/tools/pair-finder');
  });
});
