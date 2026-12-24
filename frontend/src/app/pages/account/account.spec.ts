import { signal } from '@angular/core';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Me } from '../../core/auth';
import { Scroll } from '../../core/scroll';
import { Account } from './account';
import { leaveAccount } from './leave-guard';
import { vi } from 'vitest';

describe('Account', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        // no parallax in the page header
        { provide: Scroll, useValue: { scrolled: signal(false), reducedMotion: true } },
      ],
    });
  });

  /** the signed-in player is known a moment after /api/auth/me/ answers, then the own marches are asked for */
  let shownPage: Account | undefined;

  async function settle() {
    TestBed.tick();
    await new Promise((resolve) => setTimeout(resolve));
    TestBed.tick();
  }

  async function render(me: Me, next?: string) {
    const fixture = TestBed.createComponent(Account);
    shownPage = fixture.componentInstance;
    if (next) fixture.componentRef.setInput('next', next);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne('/api/auth/me/').flush(me);
    // admin content for SEO (links) and the own marches (once the player is known) are not under test
    await settle();
    http.match(() => true).forEach((req) => req.flush('down', { status: 500, statusText: 'Server Error' }));
    await fixture.whenStable();
    return fixture.nativeElement as HTMLElement;
  }

  const privacyLink = (el: HTMLElement) => el.querySelector('.card__privacy');

  it('links the login card to the privacy page', async () => {
    const el = await render({ login_enabled: true, user: null });
    expect(el.querySelector('#account-login')).not.toBeNull();
    expect(privacyLink(el)?.getAttribute('href')).toBe('/privacy');
    expect(privacyLink(el)?.textContent).toContain('Čo o tebe ukladáme');
  });

  it('tells the superadmin what the website still misses', async () => {
    const user = { discord_id: '1', name: 'Gether', avatar_url: '', ingame_name: 'Gether', power: 90, approved: true, terms_accepted: true, is_staff: true, is_superuser: true };
    const el = await render({ login_enabled: true, user: { ...user, setup: ['bot', 'links'] } });
    const items = Array.from(el.querySelectorAll('.setup li'), (li) => li.textContent ?? '');
    expect(items).toHaveLength(2);
    expect(items[0]).toContain('DISCORD_BOT_TOKEN');
    expect(el.querySelector('.setup a')?.getAttribute('href')).toBe('/admin/kingdom/sociallink/');
  });

  it('has no setup list when everything is set', async () => {
    const user = { discord_id: '1', name: 'Gether', avatar_url: '', ingame_name: 'Gether', power: 90, approved: true, terms_accepted: true, is_staff: true, is_superuser: true };
    const el = await render({ login_enabled: true, user: { ...user, setup: [] } });
    expect(el.querySelector('.setup')).toBeNull();
  });

  it('signing in goes on in the player\'s language and clears the older notice', async () => {
    const go = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const stay = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const user = { discord_id: null, name: 'Nelly', avatar_url: '', ingame_name: 'Nelly', approved: true, terms_accepted: true, is_staff: false, is_superuser: false };
    const http = TestBed.inject(HttpTestingController);
    const signIn = async (lang: string, next?: string) => {
      go.mockClear();
      stay.mockClear();
      const fixture = TestBed.createComponent(Account);
      if (next) fixture.componentRef.setInput('next', next);
      fixture.componentRef.setInput('login', 'error');
      fixture.detectChanges();
      http.match('/api/auth/me/').forEach((req) => req.flush({ login_enabled: true, user: { ...user, lang } }));
      await settle();
      fixture.componentInstance['auth'].reload();
      TestBed.tick();
      http.match('/api/auth/me/').forEach((req) => req.flush({ login_enabled: true, user: { ...user, lang } }));
      await settle();
      fixture.componentInstance['signedIn']();
      fixture.destroy();
    };
    try {
      await signIn('cs', '/marches?tab=account');
      expect(go).toHaveBeenCalledWith('/cz/marches?tab=account', { replaceUrl: false });
      await signIn('cs');
      expect(go).toHaveBeenCalledWith('/cz/account', { replaceUrl: true });
      await signIn('sk', '/marches');
      expect(go).toHaveBeenCalledWith('/marches');
      await signIn('sk');
      expect(go).not.toHaveBeenCalled();
      expect(stay).toHaveBeenCalledWith([], expect.objectContaining({ queryParams: { login: null } }));
    } finally {
      localStorage.removeItem('kd1035.lang');
    }
  });

  it('signed out, the keyboard goes on from the title of the sign-in card', async () => {
    const user = { discord_id: '1', name: 'Nelly', avatar_url: '', ingame_name: 'Nelly', power: 80, approved: true, terms_accepted: true, is_staff: false, is_superuser: false };
    const el = await render({ login_enabled: true, user });
    document.body.appendChild(el);
    const button = Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.includes('Odhlásiť'))!;
    button.focus();
    button.click();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/auth/logout/').flush(null);
    await settle();
    // still signed in on the page until the server says otherwise: the button keeps the focus
    expect(document.activeElement).toBe(button);
    http.match('/api/auth/me/').forEach((req) => req.flush({ login_enabled: true, user: null }));
    await settle();
    await settle();
    expect(document.activeElement?.id).toBe('account-login');
    el.remove();
  });

  it('links the signed-in card to the privacy page', async () => {
    const el = await render({
      login_enabled: true,
      user: { discord_id: '1', name: 'Nelly', avatar_url: '', ingame_name: '', approved: true, terms_accepted: true, is_staff: false, is_superuser: false },
    });
    expect(el.querySelector('#account-name')?.textContent).toContain('Nelly');
    expect(privacyLink(el)?.getAttribute('href')).toBe('/privacy');
    // the reminders have their own page
    expect(el.querySelector('.shortcut')?.getAttribute('href')).toBe('/reminders');
  });

  it('counts the own marches the evaluation does not like on the Moje marche shortcut', async () => {
    const fixture = TestBed.createComponent(Account);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne('/api/auth/me/').flush({
      login_enabled: true,
      user: { discord_id: '1', name: 'Nelly', avatar_url: '', ingame_name: 'Nelly', approved: true, terms_accepted: true, is_staff: false, is_superuser: false },
    });
    await settle();
    const march = { position: 1, kind: 'cavalry', primary: 'Attila', secondary: '' };
    http.expectOne('/api/me/marches/').flush({
      marches: [
        { ...march, id: 1, pair_problem: 'solo' },
        { ...march, id: 2, secondary: 'Takeda Shingen', pair_problem: null, formation_problem: [] },
        { ...march, id: 3, secondary: 'Takeda Shingen', formation_problem: ['Wedge'] },
        // two gold or blue on one armament (v1.56.6)
        { ...march, id: 4, secondary: 'Takeda Shingen', inscription_problem: ['emblem'] },
      ],
      max: 10,
      public: false,
    });
    http.match(() => true).forEach((req) => req.flush('down', { status: 500, statusText: 'Server Error' }));
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    // the count, and for a screen reader what it means
    expect(el.querySelector('.shortcut__issues')?.textContent?.trim()).toBe('3 na opravu');
    expect(el.querySelector('.shortcut__issues .sr-only')?.textContent?.trim()).toBe('na opravu');
  });

  it('leaves the marches out for a player who is not approved (Gether 14. 10. 2026)', async () => {
    const fixture = TestBed.createComponent(Account);
    const http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
    http.expectOne('/api/auth/me/').flush({
      login_enabled: true,
      user: { discord_id: '1', name: 'Nelly', avatar_url: '', ingame_name: 'Nelly', approved: false, terms_accepted: true, is_staff: false, is_superuser: false },
    });
    await settle();
    http.expectNone('/api/me/marches/');
    http.match(() => true).forEach((req) => req.flush('down', { status: 500, statusText: 'Server Error' }));
    await fixture.whenStable();
    const links = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('.shortcut'), (a) => a.getAttribute('href'));
    expect(links.some((href) => href?.startsWith('/marches'))).toBe(false);
  });

  describe('the waiting status on the profile card', () => {
    const NELLY = { discord_id: '1', name: 'Nelly', avatar_url: '', ingame_name: 'Nelly', approved: false, terms_accepted: true, is_staff: false, is_superuser: false };
    const status = (el: HTMLElement) => el.querySelector('.profile .card__status')?.textContent?.trim();

    // the superadmin's players list is deferred until it is in view
    beforeEach(() => vi.stubGlobal('IntersectionObserver', class { observe() {} unobserve() {} disconnect() {} }));
    afterEach(() => vi.unstubAllGlobals());

    it.each([
      ['with Discord', NELLY],
      ['without Discord', { ...NELLY, discord_id: null, local: true }],
    ])('a player waiting for the approval sees it (%s)', async (_, user) => {
      expect(status(await render({ login_enabled: true, user }))).toBe('Čaká na schválenie vedením');
    });

    it.each([
      ['an approved player', { ...NELLY, approved: true }],
      ['the superadmin', { ...NELLY, is_staff: true, is_superuser: true }],
    ])('%s sees nothing', async (_, user) => {
      expect(status(await render({ login_enabled: true, user }))).toBeUndefined();
    });
  });

  it('shows no count when the marches cannot be loaded', async () => {
    // render() answers every other request with an error
    const el = await render({
      login_enabled: true,
      user: { discord_id: '1', name: 'Nelly', avatar_url: '', ingame_name: 'Nelly', approved: true, terms_accepted: true, is_staff: false, is_superuser: false },
    });
    expect(el.querySelector('.shortcut__issues')).toBeNull();
  });

  it('asks for the in-game name first and then goes on to the page the player came for', async () => {
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const user = { discord_id: '1', name: 'Nelly', avatar_url: '', ingame_name: '', approved: true, terms_accepted: true, is_staff: false, is_superuser: false };
    const el = await render({ login_enabled: true, user }, '/calendar');
    const input = el.querySelector<HTMLInputElement>('#ingame-name')!;
    expect(el.querySelector('.ingame__ask')?.textContent).toContain('Najprv si nastav meno v hre');
    expect(input.getAttribute('aria-required')).toBe('true');
    expect(document.activeElement).toBe(input);

    // an empty name is not sent
    el.querySelector<HTMLFormElement>('form.profile-form')!.dispatchEvent(new Event('submit'));
    const http = TestBed.inject(HttpTestingController);
    http.expectNone('/api/auth/me/');

    input.value = ' Nelly ';
    el.querySelector<HTMLFormElement>('form.profile-form')!.dispatchEvent(new Event('submit'));
    const req = http.expectOne((r) => r.method === 'PATCH' && r.url === '/api/auth/me/');
    expect(req.request.body).toEqual({ ingame_name: 'Nelly' });
    req.flush({ login_enabled: true, user: { ...user, ingame_name: 'Nelly' } });
    await new Promise((resolve) => setTimeout(resolve));
    expect(navigate).toHaveBeenCalledWith('/calendar');
  });

  it('does not send an empty in-game name – it can be changed, not cleared', async () => {
    const user = { discord_id: '1', name: 'Nelly', avatar_url: '', ingame_name: 'Nelly', approved: true, terms_accepted: true, is_staff: false, is_superuser: false };
    const el = await render({ login_enabled: true, user });
    const input = el.querySelector<HTMLInputElement>('#ingame-name')!;
    input.value = '  ';
    el.querySelector<HTMLFormElement>('form.profile-form')!.dispatchEvent(new Event('submit'));
    TestBed.inject(HttpTestingController).expectNone((r) => r.method === 'PATCH');
    await new Promise((resolve) => setTimeout(resolve));
    expect(document.activeElement).toBe(input);
    // said at the field too, the save can be a screen lower
    expect(el.querySelector('#game-name .ingame__state')?.textContent).toContain('Najprv si nastav meno v hre');
    expect(el.querySelector('#profile-state')?.textContent).toContain('Najprv si nastav meno v hre');
  });

  it('shows the power of the evaluation and saves millions or the whole number from the game', async () => {
    const user = { discord_id: '1', name: 'Nelly', avatar_url: '', ingame_name: 'Nelly', power: 98.4, approved: true, terms_accepted: true, is_staff: false, is_superuser: false };
    const el = await render({ login_enabled: true, user });
    const input = el.querySelector<HTMLInputElement>('#account-power')!;
    expect(input.value).toBe('98,4');
    const http = TestBed.inject(HttpTestingController);
    const form = el.querySelector<HTMLFormElement>('form.profile-form')!;

    input.value = '101 500 000';
    form.dispatchEvent(new Event('submit'));
    // only what changed is sent
    const req = http.expectOne((r) => r.method === 'PATCH');
    expect(req.request.body).toEqual({ power: 101.5 });
    req.flush({ login_enabled: true, user: { ...user, power: 101.5 } });
    await new Promise((resolve) => setTimeout(resolve));
    expect(input.value).toBe('101,5');
    expect(el.querySelector('#profile-state')?.textContent).toContain('Uložené');

    // not a power: nothing is sent; empty clears it
    input.value = 'veľa';
    form.dispatchEvent(new Event('submit'));
    http.expectNone((r) => r.method === 'PATCH');
    await new Promise((resolve) => setTimeout(resolve));
    expect(el.querySelector('#profile-state')?.textContent).toContain('Zadaj power v miliónoch');
    input.value = '';
    form.dispatchEvent(new Event('submit'));
    const clear = http.expectOne((r) => r.method === 'PATCH');
    expect(clear.request.body).toEqual({ power: null });
    expect(el.querySelector('#game-stats .ingame__ask')).toBeNull();
    // no power: the same reminder as a missing name (Gether 14. 10. 2026); the header's link goes to #power
    clear.flush({ login_enabled: true, user: { ...user, power: null } });
    await new Promise((resolve) => setTimeout(resolve));
    expect(el.querySelector('#power #account-power')).not.toBeNull();
    expect(el.querySelector('#game-stats')!.classList).toContain('is-required');
    expect(el.querySelector('#game-stats .ingame__ask')?.textContent).toContain('Doplň svoju aktuálnu power');
  });

  it('one save for the whole profile, lit only while a field differs (Gether 12. 11. 2026)', async () => {
    const user = {
      discord_id: '1', name: 'Nelly', avatar_url: '', ingame_name: 'Nelly', power: 98.4, vip: 16,
      kill_points: 4_700_000_000, highest_acclaim: 9_300_000, approved: true, terms_accepted: true, is_staff: false, is_superuser: false,
    };
    const el = await render({ login_enabled: true, user });
    const fixture = TestBed.inject(HttpTestingController);
    const save = el.querySelector<HTMLButtonElement>('.profile-form__save')!;
    const form = el.querySelector<HTMLFormElement>('form.profile-form')!;
    expect(el.querySelectorAll('.profile-form button[type="submit"]').length).toBe(1);
    expect(save.getAttribute('aria-disabled')).toBe('true');
    expect(el.querySelector<HTMLInputElement>('#account-kp')!.value).toBe('4.7B');
    expect(el.querySelector<HTMLInputElement>('#account-acclaim')!.value).toBe('9.3M');

    const type = async (id: string, value: string) => {
      const input = el.querySelector<HTMLInputElement>(id)!;
      input.value = value;
      input.dispatchEvent(new Event('input', { bubbles: true }));
      await new Promise((resolve) => setTimeout(resolve));
      TestBed.tick();
    };
    await type('#account-vip', '17');
    expect(save.getAttribute('aria-disabled')).toBeNull();
    expect(save.classList).toContain('is-ready');
    // back to what is saved: dim again
    await type('#account-vip', '16');
    expect(save.getAttribute('aria-disabled')).toBe('true');

    await type('#account-vip', '17');
    await type('#ingame-name', 'Nelly2');
    await type('#account-kp', '5B');
    form.dispatchEvent(new Event('submit'));
    const req = fixture.expectOne((r) => r.method === 'PATCH');
    expect(req.request.body).toEqual({ ingame_name: 'Nelly2', vip: 17, kill_points: 5_000_000_000 });
    req.flush({ login_enabled: true, user: { ...user, ingame_name: 'Nelly2', vip: 17, kill_points: 5_000_000_000 } });
    await new Promise((resolve) => setTimeout(resolve));
    TestBed.tick();
    expect(save.getAttribute('aria-disabled')).toBe('true');
    expect(el.querySelector('#profile-state')?.textContent).toContain('Uložené');
  });

  it('the power locked by the superadmin: the field is off and says why, no reminder (Gether 18. 11. 2026)', async () => {
    const user = { discord_id: '1', name: 'Nelly', avatar_url: '', ingame_name: 'Nelly', power: null, power_locked: true, approved: true, terms_accepted: true, is_staff: false, is_superuser: false };
    const el = await render({ login_enabled: true, user });
    expect(el.querySelector<HTMLInputElement>('#account-power')!.disabled).toBe(true);
    expect(el.querySelector('#power-hint')?.textContent).toContain('Power je teraz zamknutá');
    expect(el.querySelector('#game-stats .ingame__ask')).toBeNull();
  });

  it('the language switched with the profile half filled in: nothing typed is lost, nor the way back', async () => {
    const user = { discord_id: '1', name: 'Nelly', avatar_url: '', ingame_name: '', approved: true, terms_accepted: true, is_staff: false, is_superuser: false };
    const el = await render({ login_enabled: true, user }, '/marches');
    const go = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    const type = (id: string, value: string) => {
      const field = el.querySelector<HTMLInputElement>(id)!;
      field.value = value;
      field.dispatchEvent(new Event('input', { bubbles: true }));
    };
    type('#account-power', '101,5');
    el.querySelector<HTMLInputElement>('.profile-form input[type="checkbox"]')!.click();
    TestBed.tick();
    const czech = Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.trim() === 'Čeština')!;
    czech.click();
    TestBed.inject(HttpTestingController).expectOne((r) => r.method === 'PATCH').flush({ login_enabled: true, user: { ...user, lang: 'cs' } });
    await settle();
    await settle();
    expect(go).toHaveBeenCalledOnce();
    // back to the page the player came for, in Czech
    expect(go.mock.calls[0][0]).toBe('/cz/account?next=%2Fcz%2Fmarches');

    // the page in the other language is a new component
    const next = TestBed.createComponent(Account);
    next.detectChanges();
    await settle();
    await settle();
    const page = next.nativeElement as HTMLElement;
    expect(page.querySelector<HTMLInputElement>('#account-power')!.value).toBe('101,5');
    expect(page.querySelector<HTMLInputElement>('.profile-form input[type="checkbox"]')!.checked).toBe(true);
    expect(page.querySelector('.profile-form__save')!.getAttribute('aria-disabled')).toBeNull();
  });

  it('a profile not saved: another page asks, the other language goes on with it, typing while saving stays', async () => {
    const user = { discord_id: '1', name: 'Nelly', avatar_url: '', ingame_name: 'Nelly', power: 90, kill_points: null, approved: true, terms_accepted: true, is_staff: false, is_superuser: false };
    const el = await render({ login_enabled: true, user });
    const page = shownPage!;
    const type = (id: string, value: string) => {
      const field = el.querySelector<HTMLInputElement>(id)!;
      field.value = value;
      field.dispatchEvent(new Event('input', { bubbles: true }));
    };
    const ask = vi.spyOn(window, 'confirm').mockReturnValue(false);
    expect(page.canLeave('/marches')).toBe(true);
    type('#account-power', '101,5');
    expect(page.canLeave('/marches')).toBe(false);
    expect(ask).toHaveBeenCalledOnce();
    expect(page.canLeave('/cz/account')).toBe(true);
    expect(ask).toHaveBeenCalledOnce();
    // the page in the other language is a new component
    const czech = TestBed.createComponent(Account);
    czech.detectChanges();
    await settle();
    await settle();
    expect((czech.nativeElement as HTMLElement).querySelector<HTMLInputElement>('#account-power')!.value).toBe('101,5');
    czech.destroy();

    el.querySelector('form.profile-form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    type('#account-kp', '8.8B');
    type('#account-power', '102,5');
    const save = TestBed.inject(HttpTestingController).expectOne((r) => r.method === 'PATCH');
    expect(save.request.body).toEqual({ power: 101.5 });
    save.flush({ login_enabled: true, user: { ...user, power: 101.5 } });
    await settle();
    await settle();
    // also in the very field that was being saved
    expect(el.querySelector<HTMLInputElement>('#account-kp')!.value).toBe('8.8B');
    expect(el.querySelector<HTMLInputElement>('#account-power')!.value).toBe('102,5');
    expect(el.querySelector('.profile-form__save')!.getAttribute('aria-disabled')).toBeNull();
    ask.mockRestore();
  });

  it('changed on another device meanwhile: the field being filled in stays, the others show the new numbers', async () => {
    const user = { discord_id: '1', name: 'Nelly', avatar_url: '', ingame_name: 'Nelly', power: 90, kill_points: null, approved: true, terms_accepted: true, is_staff: false, is_superuser: false };
    const el = await render({ login_enabled: true, user });
    const field = (id: string) => el.querySelector<HTMLInputElement>(id)!;
    field('#account-power').value = '101,5';
    field('#account-power').dispatchEvent(new Event('input', { bubbles: true }));
    const now = vi.spyOn(Date, 'now').mockReturnValue(new Date().getTime() + 60_000);
    document.dispatchEvent(new Event('visibilitychange'));
    now.mockRestore();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne('/api/auth/me/').flush({ login_enabled: true, user: { ...user, power: 95, kill_points: 8_800_000_000 } });
    await settle();
    await settle();
    expect(field('#account-power').value).toBe('101,5');
    expect(field('#account-kp').value).toBe('8.8B');
    el.querySelector('form.profile-form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    const save = http.expectOne((r) => r.method === 'PATCH');
    expect(save.request.body).toEqual({ power: 101.5 });
    save.flush({ login_enabled: true, user: { ...user, power: 101.5, kill_points: 8_800_000_000 } });
    await settle();
  });

  it('what was saved shows as the account has it; a refused name and a power locked meanwhile say so', async () => {
    const user = { discord_id: null, local: true, name: 'Nelly', avatar_url: '', ingame_name: 'Nelly', power: 90, vip: 7, approved: true, terms_accepted: true, is_staff: false, is_superuser: false };
    const el = await render({ login_enabled: true, user });
    const http = TestBed.inject(HttpTestingController);
    const type = (id: string, value: string) => {
      const field = el.querySelector<HTMLInputElement>(id)!;
      field.value = value;
      field.dispatchEvent(new Event('input', { bubbles: true }));
    };
    const send = async (status: number, body: object) => {
      el.querySelector('form.profile-form')!.dispatchEvent(new Event('submit', { cancelable: true }));
      http.expectOne((r) => r.method === 'PATCH').flush(body, { status, statusText: 'x' });
      await settle();
      await settle();
    };
    const state = () => el.querySelector('#profile-state')!.textContent!.trim();
    type('#account-vip', '07');
    type('#account-kp', '8800000000');
    await send(200, { login_enabled: true, user: { ...user, kill_points: 8_800_000_000 } });
    expect(el.querySelector<HTMLInputElement>('#account-vip')!.value).toBe('7');
    expect(el.querySelector('.profile-form__save')!.getAttribute('aria-disabled')).toBe('true');
    expect(shownPage!.canLeave('/marches')).toBe(true);

    type('#ingame-name', 'N​');
    await send(400, { ingame_name: ['name'] });
    expect(state()).toBe('Meno v hre musí mať 2 až 32 znakov.');

    type('#ingame-name', 'Nelly');
    type('#account-power', '101,5');
    type('#account-vip', '8');
    await send(400, { power: ['power_locked'] });
    expect(state()).toContain('zamknutá');
    expect(el.querySelector<HTMLInputElement>('#account-power')!.value).toBe('90');
    expect(el.querySelector<HTMLInputElement>('#account-vip')!.value).toBe('8');
    // the player asked again – its answer comes after the rest was saved: it does not put the old numbers back
    const older = http.expectOne('/api/auth/me/');
    el.querySelector('form.profile-form')!.dispatchEvent(new Event('submit', { cancelable: true }));
    const patch = http.expectOne((r) => r.method === 'PATCH');
    expect(patch.request.body).toEqual({ vip: 8 });
    patch.flush({ login_enabled: true, user: { ...user, vip: 8, power_locked: true } });
    await settle();
    older.flush({ login_enabled: true, user: { ...user, power_locked: true } });
    await settle();
    expect(el.querySelector<HTMLInputElement>('#account-vip')!.value).toBe('8');
  });

  it('the guard: the same page and a clean one leave at once, another page asks the page', () => {
    const guard = (canLeave: boolean | null, to: string) =>
      leaveAccount(canLeave === null ? (null as never) : ({ canLeave: () => canLeave } as unknown as Account), {} as never, { url: '/account?next=%2Fmarches' } as never, { url: to } as never);
    expect(guard(false, '/marches')).toBe(false);
    expect(guard(true, '/marches')).toBe(true);
    expect(guard(false, '/account?login=error')).toBe(true);
    expect(guard(null, '/marches')).toBe(true);
  });

  it('VIP 1–19, the top level SVIP is a switch saved as 20 (Gether 12. 11. 2026)', async () => {
    const user = { discord_id: '1', name: 'Nelly', avatar_url: '', ingame_name: 'Nelly', vip: 19, approved: true, terms_accepted: true, is_staff: false, is_superuser: false };
    const el = await render({ login_enabled: true, user });
    const http = TestBed.inject(HttpTestingController);
    const vip = el.querySelector<HTMLInputElement>('#account-vip')!;
    const svip = el.querySelector<HTMLInputElement>('.vip__svip input')!;
    const save = el.querySelector<HTMLButtonElement>('.profile-form__save')!;
    const form = el.querySelector<HTMLFormElement>('form.profile-form')!;
    const settle = async () => {
      await new Promise((resolve) => setTimeout(resolve));
      TestBed.tick();
    };
    expect(svip.checked).toBe(false);
    expect(vip.value).toBe('19');

    svip.click();
    await settle();
    expect(vip.disabled).toBe(true);
    expect(save.getAttribute('aria-disabled')).toBeNull();
    form.dispatchEvent(new Event('submit'));
    const req = http.expectOne((r) => r.method === 'PATCH');
    expect(req.request.body).toEqual({ vip: 20 });
    req.flush({ login_enabled: true, user: { ...user, vip: 20 } });
    await settle();
    expect(svip.checked).toBe(true);
    expect(save.getAttribute('aria-disabled')).toBe('true');

    // no VIP 0 or 20 by hand
    svip.click();
    await settle();
    for (const bad of ['0', '20']) {
      vip.value = bad;
      form.dispatchEvent(new Event('submit'));
      http.expectNone((r) => r.method === 'PATCH');
      await settle();
      expect(el.querySelector('#profile-state')?.textContent).toContain('VIP 1 až 19');
    }
  });
});
