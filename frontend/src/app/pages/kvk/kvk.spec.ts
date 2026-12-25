import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ActivatedRouteSnapshot, Router, RouterStateSnapshot, provideRouter } from '@angular/router';
import { ARMORY } from '../../core/armory-testing';
import { Auth } from '../../core/auth';
import { CommanderIndex } from '../../core/commander-index';
import { KvkApi, KvkSignup, KvkState, March } from '../../core/kvk-api';
import { Scroll } from '../../core/scroll';
import { KvkForm } from './kvk-form';
import { KvkPage } from './kvk-page';
import { KvkSignups } from './kvk-signups';
import { leaveKvk } from './leave-guard';

const STATE: KvkState = {
  signups: [],
  player: true,
  ingame_name: 'Nelly',
  approved: true,
  reviewer: false,
  superuser: false,
};
const SIGNUP: KvkSignup = {
  id: 9,
  role: 'rally',
  slot: 1,
  kind: 'cavalry',
  primary: 'Attila',
  secondary: 'Takeda Shingen',
  note: '',
  budget: 'to100',
  online: ['evenings'],
  updated_at: '2026-10-11T11:00:00Z',
  primary_skills: '5555',
  secondary_skills: '5555',
  gear: {},
  formation: '',
  inscriptions: [],
};
const COMMANDERS = [
  { name: 'Attila', icon: '/static/guides/commanders/attila.webp', pick: true },
  { name: 'Takeda Shingen', icon: '/static/guides/commanders/takeda-shingen.webp', pick: true },
];
function setup() {
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      provideHttpClient(),
      provideHttpClientTesting(),
      // the cards' links to the guides of their pairs have their own spec (shared/march-build.spec.ts)
      { provide: CommanderIndex, useValue: { commanders: signal(null), load: () => {} } },
    ],
  });
  return TestBed.inject(HttpTestingController);
}

// no whenStable(): a card asks for the item catalog (/api/armory/), which stays pending until the test answers it
const flushAll = async (fixture: { detectChanges(): void }) => {
  for (let round = 0; round < 3; round++) {
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
  }
};

/** "Vyplniť z marchu" asks for the player's marches once the form shows */
const flushMarches = (http: HttpTestingController, marches: March[] = []) =>
  http.match('/api/me/marches/').forEach((r) => r.flush({ marches, max: 10, public: false }));

describe('KvkForm', () => {
  beforeEach(() => {
    URL.createObjectURL ??= () => 'blob:preview';
    URL.revokeObjectURL ??= () => undefined;
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
    HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
      this.removeAttribute('open');
      this.dispatchEvent(new Event('close'));
    };
  });

  it('is filled in like a march: troops, commanders with skills, note – then the build editor of the sign-up', async () => {
    const http = setup();
    const fixture = TestBed.createComponent(KvkForm);
    fixture.componentRef.setInput('state', STATE);
    fixture.detectChanges();
    http.expectOne('/api/commanders/marches/').flush(COMMANDERS);
    http.expectOne('/api/auth/me/').flush({ login_enabled: true, user: null });
    await flushAll(fixture);
    flushMarches(http);
    await flushAll(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const submit = () => el.querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
    const state = () => el.querySelector('.form__state')?.textContent;
    expect(el.querySelector<HTMLInputElement>('#kvk-name')!.value).toBe('Nelly');
    // no marches – no "Vyplniť z marchu"
    expect(el.querySelector('#kvk-from-march')).toBeNull();
    // no heading set by the superuser any more (Gether 20. 10. 2026)
    expect(el.querySelector('#kvk-form-title')?.textContent?.trim()).toBe('Moja prihláška');
    // cavalry, infantry or archers; no screenshots, no bonuses in the form (they are clicked together after it)
    expect(el.querySelectorAll('.kind').length).toBe(3);
    expect(el.querySelector('input[type="file"]')).toBeNull();
    expect(el.querySelector('.stat-field')).toBeNull();

    // rally first; garrison is a second sign-up with its own army
    expect([...el.querySelectorAll('.role-tabs button')].map((b) => b.getAttribute('aria-pressed'))).toEqual(['true', 'false']);
    submit();
    await flushAll(fixture);
    expect(state()).toContain('Vyber typ marchu.');
    expect(document.activeElement).toBe(el.querySelector('.kind')); // the form goes on to what is missing
    el.querySelectorAll<HTMLButtonElement>('.kind')[1].click();
    await flushAll(fixture);
    submit();
    await flushAll(fixture);
    expect(state()).toContain('Vyber primárneho commandera.');
    el.querySelector<HTMLButtonElement>('.tile')!.click();
    await flushAll(fixture);
    el.querySelector<HTMLButtonElement>('.picker-tile')!.click();
    await flushAll(fixture);
    // the commander is expertise by default
    expect(el.querySelector<HTMLInputElement>('.skills__expertise input')!.checked).toBe(true);
    const note = el.querySelector<HTMLTextAreaElement>('#kvk-note')!;
    note.value = ' večer online ';
    note.dispatchEvent(new Event('input'));
    expect(el.querySelector('form .pill-btn')?.textContent?.trim()).toBe('Prihlásiť sa a naklikať výbavu');
    // the survey (Gether 20. 10. 2026): how much into the KvK – one of four, with a rough CZK; when online – any
    submit();
    await flushAll(fixture);
    expect(state()).toContain('Vyber, koľko dávaš do KvK, a aspoň jeden čas, kedy si online.');
    const budgets = el.querySelectorAll<HTMLInputElement>('input[name="kvk-budget"]');
    expect(Array.from(budgets, (b) => b.closest('label')?.textContent?.replace(/\s+/g, ' ').trim())).toEqual([
      'do 50 € ≈ 1 250 Kč',
      'do 100 € ≈ 2 500 Kč',
      'do 200 € ≈ 5 000 Kč',
      'nad 200 € ≈ 5 000+ Kč',
    ]);
    budgets[1].click();
    const online = el.querySelectorAll<HTMLInputElement>('.survey .chip input');
    expect(online.length).toBe(7);
    online[3].click();
    online[0].click();
    await flushAll(fixture);
    expect(el.querySelector('.survey__hint')?.textContent).toBe('Všetko je len orientačný odhad, nič nezáväzné.');
    submit();
    const req = http.expectOne('/api/kvk/signup/');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual({
      id: null,
      ingame_name: 'Nelly',
      role: 'rally',
      slot: 1,
      kind: 'cavalry',
      primary: 'Attila',
      secondary: '',
      primary_skills: '5555',
      secondary_skills: '5555',
      note: 'večer online',
      budget: 'to100',
      // in the order of the form
      online: ['first_zone', 'evenings'],
    });
    req.flush({ ...SIGNUP, secondary: '', note: 'večer online', online: ['first_zone', 'evenings'] });
    await flushAll(fixture);
    http.expectOne('/api/armory/').flush(ARMORY);
    await flushAll(fixture);
    // the sign-up is a card like a march, its build editor opens right away
    expect(el.querySelector('.kvk-card .mb__primary')?.textContent?.trim()).toBe('Attila');
    expect(el.querySelector('.kvk-note')?.textContent).toBe('večer online');
    expect(Array.from(el.querySelectorAll('.survey-answers dd'), (d) => d.textContent?.trim())).toEqual([
      'do 100 € (≈ 2 500 Kč)',
      'Pri otvorení prvej zóny (zvyčajne piatok okolo 15:00 UTC), Večery',
    ]);
    const dialog = el.querySelector('dialog.be')!;
    expect(dialog.hasAttribute('open')).toBe(true);
    dialog.querySelector<HTMLButtonElement>('.be__item')!.click();
    await flushAll(fixture);
    dialog.querySelectorAll<HTMLButtonElement>('.be__tabs button')[1].click();
    await flushAll(fixture);
    const stats = dialog.querySelectorAll<HTMLInputElement>('.be__stat-input');
    ['12,5', '8', '6'].forEach((value, i) => {
      stats[i].value = value;
      stats[i].dispatchEvent(new Event('input'));
    });
    // the superadmin withdrew it meanwhile and the second one has its place: the editor says so
    dialog.querySelector<HTMLButtonElement>('.be__actions .pill-btn')!.click();
    http.expectOne((r) => r.method === 'PATCH').flush({ detail: 'moved' }, { status: 409, statusText: 'Conflict' });
    await flushAll(fixture);
    expect(dialog.textContent).toContain('sa medzitým zmenili');
    dialog.querySelector<HTMLButtonElement>('.be__actions .pill-btn')!.click();
    const build = http.expectOne((r) => r.method === 'PATCH' && r.url === '/api/kvk/signup/');
    expect(build.request.body).toEqual({
      id: 9,
      role: 'rally',
      slot: 1,
      gear_slots: { weapon: { item: 'sacred-dominion', crit: false, iconic: 1 } },
      attack: 12.5,
      defense: 8,
      health: 6,
      damage: 0,
    });
    build.flush({ ...SIGNUP, secondary: '', note: 'večer online', online: ['first_zone', 'evenings'], ...build.request.body, gear: build.request.body.gear_slots });
    await flushAll(fixture);
    expect(el.querySelector('.kvk-card .gear__icon')?.getAttribute('src')).toBe('/static/guides/gear/sacred-dominion.webp');
    expect(el.querySelector('.kvk-card .march__build')?.textContent?.trim()).toBe('Upraviť výbavu');
    // the rally tab is marked as sent; the garrison tab starts with an empty form
    expect(el.querySelector('.role-tabs button .role-tabs__done')).not.toBeNull();
    el.querySelectorAll<HTMLButtonElement>('.role-tabs button')[1].click();
    await flushAll(fixture);
    // the type comes first (Gether 13. 10. 2026)
    expect(el.querySelector('.tile')).toBeNull();
    expect(el.querySelector('.kind-first')?.textContent?.trim()).toBe('Najprv vyber typ marchu.');
    expect(el.querySelector('.kvk-card')).toBeNull();
    // …with the survey of the rally sign-up (the same player, the same KvK)
    expect(el.querySelector<HTMLInputElement>('input[name="kvk-budget"]:checked')?.value).toBe('to100');
    expect(Array.from(el.querySelectorAll<HTMLInputElement>('.survey .chip input'), (b) => b.checked)).toEqual([
      true, false, false, true, false, false, false,
    ]);
    flushMarches(http);
    http.verify();
  });

  it('"Vyplniť z marchu" fills the form from a march and copies its build on saving; note and survey stay', async () => {
    const http = setup();
    const fixture = TestBed.createComponent(KvkForm);
    fixture.componentRef.setInput('state', STATE);
    fixture.detectChanges();
    http.expectOne('/api/commanders/marches/').flush(COMMANDERS);
    http.expectOne('/api/auth/me/').flush({ login_enabled: true, user: null });
    await flushAll(fixture);
    const el = fixture.nativeElement as HTMLElement;
    // hidden while the marches load
    expect(el.querySelector('#kvk-from-march')).toBeNull();
    const leadership: March = { ...SIGNUP, id: 4, position: 1, kind: 'leadership', primary: 'Takeda Shingen', secondary: '' };
    const infantry: March = {
      ...SIGNUP,
      id: 5,
      position: 2,
      kind: 'infantry',
      primary: 'Attila',
      secondary: 'Takeda Shingen',
      primary_skills: '5511',
      secondary_skills: '5555',
      gear: { weapon: { item: 'sacred-dominion', crit: true, iconic: 3 } },
      formation: 'delta',
      inscriptions: ['delta-scroll-thrasher', 'u-emblem-enduring'],
      attack: 14,
      defense: 9,
      health: 7,
      damage: null,
    };
    flushMarches(http, [leadership, infantry]);
    await flushAll(fixture);
    const select = el.querySelector<HTMLSelectElement>('#kvk-from-march')!;
    expect(Array.from(select.options, (o) => o.textContent?.trim())).toEqual([
      'Vybrať march',
      'Mix (leadership) · Takeda Shingen',
      'Pechota · Attila + Takeda Shingen',
    ]);
    const pick = (id: number) => {
      select.value = String(id);
      select.dispatchEvent(new Event('change'));
    };
    // a type the sign-up does not offer stays empty for the player to pick
    pick(4);
    await flushAll(fixture);
    expect(el.querySelector('.kind[aria-pressed="true"]')).toBeNull();
    expect(el.querySelector('.tile__caption')?.textContent?.trim()).toBe('Takeda Shingen');
    // the form is filled: another march waits for the second click
    pick(5);
    await flushAll(fixture);
    expect(el.querySelector('.from-march__confirm p')?.textContent).toBe('Prepísať vyplnenú prihlášku týmto marchom?');
    expect(select.value).toBe('4');
    el.querySelector<HTMLButtonElement>('.from-march__confirm .danger')!.click();
    await flushAll(fixture);
    expect(el.querySelector('.from-march__confirm')).toBeNull();
    expect(el.querySelector('.kind[aria-pressed="true"]')?.getAttribute('aria-label')).toBe('Pechota');
    expect([...el.querySelectorAll('.tile__caption')].map((c) => c.textContent?.trim())).toEqual(['Attila', 'Takeda Shingen']);
    // the note and the survey come from the form
    const note = el.querySelector<HTMLTextAreaElement>('#kvk-note')!;
    note.value = 'z marchu';
    note.dispatchEvent(new Event('input'));
    el.querySelectorAll<HTMLInputElement>('input[name="kvk-budget"]')[2].click();
    el.querySelectorAll<HTMLInputElement>('.survey .chip input')[5].click();
    await flushAll(fixture);
    // the equipment of the march changed on another device, seen on coming back
    vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 60_000);
    document.dispatchEvent(new Event('visibilitychange'));
    await flushAll(fixture);
    http.match('/api/auth/me/').forEach((r) => r.flush({ login_enabled: true, user: null }));
    flushMarches(http, [leadership, { ...infantry, defense: 14 }]);
    await flushAll(fixture);
    vi.mocked(Date.now).mockRestore();
    el.querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
    const req = http.expectOne((r) => r.method === 'PUT' && r.url === '/api/kvk/signup/');
    expect(req.request.body).toEqual({
      id: null,
      ingame_name: 'Nelly',
      role: 'rally',
      slot: 1,
      kind: 'infantry',
      primary: 'Attila',
      secondary: 'Takeda Shingen',
      primary_skills: '5511',
      secondary_skills: '5555',
      note: 'z marchu',
      budget: 'to200',
      online: ['weekends'],
    });
    const saved = { ...SIGNUP, ...req.request.body, id: SIGNUP.id, gear: {}, formation: '', inscriptions: [] };
    req.flush(saved);
    await flushAll(fixture);
    // …then the build and the armaments of the march, checked by the server like the build editor's
    const build = http.expectOne((r) => r.method === 'PATCH' && r.url === '/api/kvk/signup/');
    expect(build.request.body).toEqual({
      id: SIGNUP.id,
      role: 'rally',
      slot: 1,
      gear: { weapon: { item: 'sacred-dominion', crit: true, iconic: 3 } },
      formation: 'delta',
      inscriptions: ['delta-scroll-thrasher', 'u-emblem-enduring'],
      attack: 14,
      defense: 14,
      health: 7,
      damage: 0,
    });
    build.flush({ ...saved, ...build.request.body });
    await flushAll(fixture);
    http.match('/api/armory/').forEach((r) => r.flush(ARMORY));
    await flushAll(fixture);
    // the card shows the copied build; no build editor to click it again
    expect(el.querySelector('.kvk-card .gear__icon')?.getAttribute('src')).toBe('/static/guides/gear/sacred-dominion.webp');
    expect(el.querySelector('.kvk-note')?.textContent).toBe('z marchu');
    expect(el.querySelector('dialog.be')?.hasAttribute('open')).toBe(false);
    http.verify();
  });

  it.each([
    ['without the bonuses', { attack: null, defense: null, health: null }],
    ['the server refuses (two gold inscriptions on one armament)', { attack: 5, defense: 5, health: 5 }],
  ])('"Vyplniť z marchu" with an older march %s opens the build editor with it instead of keeping the old build unsaid', async (_, stats) => {
    const http = setup();
    const fixture = TestBed.createComponent(KvkForm);
    fixture.componentRef.setInput('state', { ...STATE, signups: [SIGNUP] });
    fixture.detectChanges();
    http.expectOne('/api/commanders/marches/').flush(COMMANDERS);
    http.expectOne('/api/auth/me/').flush({ login_enabled: true, user: null });
    await flushAll(fixture);
    const el = fixture.nativeElement as HTMLElement;
    el.querySelector<HTMLButtonElement>('.kvk-card .icon-btn')!.click();
    await flushAll(fixture);
    flushMarches(http, [{ ...SIGNUP, id: 5, position: 1, kind: 'infantry', primary: 'Attila', secondary: 'Takeda Shingen', gear: { weapon: { item: 'sacred-dominion', crit: false, iconic: 1 } }, ...stats }]);
    await flushAll(fixture);
    const select = el.querySelector<HTMLSelectElement>('#kvk-from-march')!;
    select.value = '5';
    select.dispatchEvent(new Event('change'));
    await flushAll(fixture);
    el.querySelector<HTMLButtonElement>('.from-march__confirm .danger')?.click();
    el.querySelectorAll<HTMLInputElement>('input[name="kvk-budget"]')[2].click();
    await flushAll(fixture);
    if (!el.querySelector('.survey .chip input:checked')) el.querySelectorAll<HTMLInputElement>('.survey .chip input')[5].click();
    await flushAll(fixture);
    el.querySelector<HTMLFormElement>('form')!.dispatchEvent(new Event('submit'));
    const req = http.expectOne((r) => r.method === 'PUT' && r.url === '/api/kvk/signup/');
    req.flush({ ...SIGNUP, ...req.request.body, id: SIGNUP.id });
    await flushAll(fixture);
    const refused = http.match((r) => r.method === 'PATCH');
    expect(refused.length).toBe(stats.attack ? 1 : 0);
    refused[0]?.flush({ inscriptions: ['rare_per_piece'] }, { status: 400, statusText: 'Bad Request' });
    await flushAll(fixture);
    await flushAll(fixture);
    expect(fixture.componentInstance['buildEditor']()['draft']().gear).toEqual({ weapon: { item: 'sacred-dominion', crit: false, iconic: 1 } });
    expect(el.querySelector('dialog.be .modal__eyebrow')?.textContent?.trim()).toBe('Attila'); // no "0. march"
    expect(el.querySelector('dialog.be')?.hasAttribute('open')).toBe(true);
  });

  it('one survey counts for both sign-ups (Gether 20. 10. 2026)', async () => {
    const http = setup();
    const fixture = TestBed.createComponent(KvkForm);
    const garrison = { ...SIGNUP, id: 10, role: 'garrison' as const, kind: 'archer' as const, budget: '' as const, online: [] };
    fixture.componentRef.setInput('state', { ...STATE, signups: [SIGNUP, garrison] });
    fixture.detectChanges();
    http.expectOne('/api/commanders/marches/').flush(COMMANDERS);
    http.expectOne('/api/auth/me/').flush({ login_enabled: true, user: null });
    await flushAll(fixture);
    http.match('/api/armory/').forEach((r) => r.flush(ARMORY));
    await flushAll(fixture);
    const el = fixture.nativeElement as HTMLElement;
    el.querySelectorAll<HTMLButtonElement>('.role-tabs button')[1].click();
    await flushAll(fixture);
    http.match('/api/armory/').forEach((r) => r.flush(ARMORY));
    await flushAll(fixture);
    // the garrison sign-up shows the answers of the rally one, no reminder
    expect(el.querySelector('.survey-missing')).toBeNull();
    expect(el.querySelector('.survey-answers dd')?.textContent?.trim()).toBe('do 100 € (≈ 2 500 Kč)');
    flushMarches(http);
    http.verify();
  });

  it('an unsaved change of the survey makes the form dirty; leaving asks, only for another page (3. 11. 2026)', async () => {
    const http = setup();
    const fixture = TestBed.createComponent(KvkForm);
    fixture.componentRef.setInput('state', { ...STATE, signups: [SIGNUP] });
    fixture.detectChanges();
    http.expectOne('/api/commanders/marches/').flush(COMMANDERS);
    http.expectOne('/api/auth/me/').flush({ login_enabled: true, user: null });
    await flushAll(fixture);
    http.match('/api/armory/').forEach((r) => r.flush(ARMORY));
    await flushAll(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const form = fixture.componentInstance;
    // the saved rally sign-up's card, then the new garrison form with the rally survey: nothing unsaved yet
    expect(form.dirty()).toBe(false);
    el.querySelectorAll<HTMLButtonElement>('.role-tabs button')[1].click();
    await flushAll(fixture);
    expect(form.dirty()).toBe(false);
    const online = () => el.querySelectorAll<HTMLInputElement>('.survey .chip input')[2];
    online().click();
    await flushAll(fixture);
    expect(form.dirty()).toBe(true);
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const page = { canLeave: () => form.canLeave() } as KvkPage;
    const leave = (from: string, to: string) =>
      TestBed.runInInjectionContext(() =>
        leaveKvk(page, {} as ActivatedRouteSnapshot, { url: from } as RouterStateSnapshot, { url: to } as RouterStateSnapshot),
      );
    // another tab of /kvk does not ask, another page does
    expect(leave('/kvk', '/kvk?tab=signups')).toBe(true);
    expect(confirm).not.toHaveBeenCalled();
    expect(leave('/kvk', '/calendar')).toBe(false);
    expect(confirm).toHaveBeenCalledWith('Prihláška nie je uložená. Odísť bez uloženia?');
    // the same answers as saved: clean again
    online().click();
    await flushAll(fixture);
    expect(form.dirty()).toBe(false);
    expect(leave('/kvk', '/calendar')).toBe(true);
    confirm.mockRestore();
    flushMarches(http);
    http.verify();
  });

  it('a sign-up from before the survey asks for it on its card', async () => {
    const http = setup();
    const fixture = TestBed.createComponent(KvkForm);
    fixture.componentRef.setInput('state', { ...STATE, signups: [{ ...SIGNUP, budget: '', online: [] }] });
    fixture.detectChanges();
    http.expectOne('/api/commanders/marches/').flush(COMMANDERS);
    http.expectOne('/api/auth/me/').flush({ login_enabled: true, user: null });
    await flushAll(fixture);
    http.match('/api/armory/').forEach((r) => r.flush(ARMORY));
    await flushAll(fixture);
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.survey-answers')).toBeNull();
    expect(el.querySelector('.survey-missing p')?.textContent?.trim()).toBe('!K prihláške chýba dotazník – koľko dávaš do KvK a kedy si online.');
    el.querySelector<HTMLButtonElement>('.survey-missing button')!.click();
    await flushAll(fixture);
    expect(el.querySelector('form .survey')).not.toBeNull();
    expect(el.querySelector('input[name="kvk-budget"]:checked')).toBeNull();
    flushMarches(http);
    http.verify();
  });

  it('a saved sign-up is its card; the pencil opens the form and Zrušiť drops the changes', async () => {
    const http = setup();
    const fixture = TestBed.createComponent(KvkForm);
    fixture.componentRef.setInput('state', { ...STATE, signups: [{ ...SIGNUP, role: 'garrison', note: 'mesto' }] });
    fixture.detectChanges();
    http.expectOne('/api/commanders/marches/').flush(COMMANDERS);
    http.expectOne('/api/auth/me/').flush({ login_enabled: true, user: null });
    await flushAll(fixture);
    http.expectOne('/api/armory/').flush(ARMORY);
    await flushAll(fixture);
    const el = fixture.nativeElement as HTMLElement;
    // the saved garrison sign-up opens its tab as a card
    expect(el.querySelector('.role-tabs button[aria-pressed="true"]')?.textContent).toContain('Garrison');
    expect(el.querySelector('form')).toBeNull();
    expect(el.querySelector('.kvk-note')?.textContent).toBe('mesto');
    el.querySelector<HTMLButtonElement>('.kvk-card .icon-btn')!.click();
    await flushAll(fixture);
    expect([...el.querySelectorAll('.tile__caption')].map((c) => c.textContent?.trim())).toEqual(['Attila', 'Takeda Shingen']);
    const note = el.querySelector<HTMLTextAreaElement>('#kvk-note')!;
    note.value = 'iné';
    note.dispatchEvent(new Event('input'));
    [...el.querySelectorAll<HTMLButtonElement>('form .pill-btn')].find((b) => b.textContent?.trim() === 'Zrušiť')!.click();
    await flushAll(fixture);
    expect(el.querySelector('form')).toBeNull();
    expect(el.querySelector('.kvk-note')?.textContent).toBe('mesto');
    http.expectNone('/api/kvk/signup/');
    flushMarches(http);
    http.verify();
  });

  it('a sign-up with two gold or blue inscriptions on one armament is red and opens that armament (v1.56.6)', async () => {
    const http = setup();
    const fixture = TestBed.createComponent(KvkForm);
    fixture.componentRef.setInput('state', { ...STATE, signups: [{ ...SIGNUP, inscription_problem: ['flag'] }] });
    fixture.detectChanges();
    http.expectOne('/api/commanders/marches/').flush(COMMANDERS);
    http.expectOne('/api/auth/me/').flush({ login_enabled: true, user: null });
    await flushAll(fixture);
    http.expectOne('/api/armory/').flush(ARMORY);
    await flushAll(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const card = el.querySelector('.kvk-card')!;
    expect(card.classList).toContain('is-bad-pair');
    expect(card.querySelector('.mb__pair-problem')?.textContent).toContain('Na armamente Flag je viac zlatých či modrých inscriptions');
    card.querySelector<HTMLButtonElement>('.mb__fix')!.click();
    await flushAll(fixture);
    const dialog = el.querySelector('dialog.be')!;
    expect(dialog.hasAttribute('open')).toBe(true);
    expect(dialog.querySelector('.be__arm-title')?.textContent).toContain('Flag');
    flushMarches(http);
    http.verify();
  });

  it('withdraws the sign-up of one role, the other one stays', async () => {
    const http = setup();
    const fixture = TestBed.createComponent(KvkForm);
    fixture.componentRef.setInput('state', {
      ...STATE,
      signups: [SIGNUP, { ...SIGNUP, id: 10, role: 'garrison', kind: 'archer' }],
    });
    fixture.detectChanges();
    http.expectOne('/api/commanders/marches/').flush(COMMANDERS);
    http.expectOne('/api/auth/me/').flush({ login_enabled: true, user: null });
    await flushAll(fixture);
    http.match('/api/armory/').forEach((r) => r.flush(ARMORY));
    await flushAll(fixture);
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('.role-tabs__done').length).toBe(2);

    const buttons = () => Array.from(el.querySelectorAll<HTMLButtonElement>('.withdraw button'));
    buttons()[0].click();
    await flushAll(fixture);
    // the server fails: said at the question, not in the form
    buttons()[0].click();
    http.expectOne((r) => r.method === 'DELETE').flush(null, { status: 500, statusText: '' });
    await flushAll(fixture);
    expect(el.querySelector('.withdraw [role="alert"]')?.textContent).toBe('Nepodarilo sa uložiť. Skús to znova.');
    buttons()[0].click();
    const req = http.expectOne((r) => r.method === 'DELETE' && r.url === '/api/kvk/signup/');
    expect(req.request.params.get('role')).toBe('rally');
    expect(req.request.params.get('slot')).toBe('1');
    req.flush(null, { status: 204, statusText: '' });
    await flushAll(fixture);
    expect(el.querySelectorAll('.role-tabs__done').length).toBe(1);
    expect(el.querySelector('.withdraw')).toBeNull();
    flushMarches(http);
    http.verify();
  });

  it('two sign-ups per role: the second one next to the first, it moves up when the first goes (Gether 22. 10. 2026)', async () => {
    const http = setup();
    const fixture = TestBed.createComponent(KvkForm);
    // no second slot without a first one
    fixture.componentRef.setInput('state', { ...STATE, signups: [] });
    fixture.detectChanges();
    http.expectOne('/api/commanders/marches/').flush(COMMANDERS);
    http.expectOne('/api/auth/me/').flush({ login_enabled: true, user: null });
    await flushAll(fixture);
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.slot-tabs')).toBeNull();

    const second = { ...SIGNUP, id: 11, slot: 2 as const, primary: 'Takeda Shingen', secondary: 'Attila' };
    fixture.componentRef.setInput('state', { ...STATE, signups: [SIGNUP, second] });
    await flushAll(fixture);
    http.match('/api/armory/').forEach((r) => r.flush(ARMORY));
    await flushAll(fixture);
    const slots = () => Array.from(el.querySelectorAll<HTMLButtonElement>('.slot-tabs button'));
    expect(slots().map((b) => b.textContent?.replace(/\s+/g, ' ').trim())).toEqual(['1. prihláška', '2. prihláška']);
    expect(el.querySelector('.kvk-card .mb__primary')?.textContent?.trim()).toBe('Attila');
    slots()[1].click();
    await flushAll(fixture);
    http.match('/api/armory/').forEach((r) => r.flush(ARMORY));
    await flushAll(fixture);
    expect(el.querySelector('.kvk-card .mb__primary')?.textContent?.trim()).toBe('Takeda Shingen');
    expect(el.querySelector('.withdraw button')?.textContent?.trim()).toBe('Zrušiť prihlášku · Rally 2');

    // the first one withdrawn: the second one is the first now, no second tab yet ("+ 2. prihláška")
    slots()[0].click();
    await flushAll(fixture);
    const withdraw = () => el.querySelector<HTMLButtonElement>('.withdraw button')!;
    withdraw().click();
    await flushAll(fixture);
    withdraw().click();
    const req = http.expectOne((r) => r.method === 'DELETE' && r.url === '/api/kvk/signup/');
    // by its id; a second click while it runs sends nothing – the second sign-up is about to take its place
    expect(['role', 'slot', 'id'].map((key) => req.request.params.get(key))).toEqual(['rally', '1', '9']);
    await flushAll(fixture);
    withdraw().click();
    http.expectNone((r) => r.method === 'DELETE');
    req.flush(null, { status: 204, statusText: '' });
    await flushAll(fixture);
    http.match('/api/armory/').forEach((r) => r.flush(ARMORY));
    await flushAll(fixture);
    expect(el.querySelector('.kvk-card .mb__primary')?.textContent?.trim()).toBe('Takeda Shingen');
    expect(slots()[1].textContent?.replace(/\s+/g, ' ').trim()).toBe('2. prihláška – pridať');
    // a new second one: an empty form that saves as slot 2
    slots()[1].click();
    await flushAll(fixture);
    expect(el.querySelector('.kvk-card')).toBeNull();
    expect(el.querySelector('form')).not.toBeNull();
    flushMarches(http);
    http.verify();
  });

  describe('unsaved input next to the saved sign-ups', () => {
    const open = async (state: KvkState, user: object | null = null) => {
      const http = setup();
      const fixture = TestBed.createComponent(KvkForm);
      fixture.componentRef.setInput('state', state);
      fixture.detectChanges();
      http.expectOne('/api/commanders/marches/').flush(COMMANDERS);
      http.expectOne('/api/auth/me/').flush({ login_enabled: true, user });
      const settle = async () => {
        await flushAll(fixture);
        http.match('/api/armory/').forEach((r) => r.flush(ARMORY));
        flushMarches(http);
        await flushAll(fixture);
      };
      await settle();
      const el = fixture.nativeElement as HTMLElement;
      const click = async (selector: string, index = 0) => {
        el.querySelectorAll<HTMLButtonElement>(selector)[index].click();
        await settle();
      };
      const withdraw = async () => {
        await click('.withdraw button');
        el.querySelector<HTMLButtonElement>('.withdraw button')!.click();
        http
          .expectOne((r) => r.method === 'DELETE' && r.url === '/api/kvk/signup/')
          .flush(null, { status: 204, statusText: '' });
        await settle();
      };
      const note = () => el.querySelector<HTMLTextAreaElement>('#kvk-note')!;
      const write = async (text: string) => {
        note().value = text;
        note().dispatchEvent(new Event('input'));
        await settle();
      };
      return { fixture, el, form: fixture.componentInstance, click, withdraw, note, write };
    };
    const GARRISON: KvkSignup = { ...SIGNUP, id: 10, role: 'garrison', kind: 'archer', note: 'mesto' };

    it('the second sign-up that moved up opens in its form with its own commanders and note', async () => {
      const second: KvkSignup = { ...SIGNUP, id: 11, slot: 2, primary: 'Takeda Shingen', secondary: 'Attila', note: 'druhá' };
      const { el, form, click, withdraw, note } = await open({ ...STATE, signups: [SIGNUP, second] });
      await withdraw();
      await click('.kvk-card .icon-btn');
      expect([...el.querySelectorAll('.tile__caption')].map((c) => c.textContent?.trim())).toEqual(['Takeda Shingen', 'Attila']);
      expect(note().value).toBe('druhá');
      expect(form.dirty()).toBe(false);
    });

    it('a new form stays filled in when another sign-up is saved or withdrawn', async () => {
      const { el, form, click, withdraw, note, write } = await open({ ...STATE, signups: [GARRISON] });
      await click('.role-tabs button', 0);
      await click('.kind', 1);
      await write('večer');
      // the build of the garrison sign-up saved
      await click('.role-tabs button', 1);
      form['store']({ ...GARRISON, formation: 'delta' });
      await click('.role-tabs button', 0);
      expect(el.querySelectorAll('.kind')[1].getAttribute('aria-pressed')).toBe('true');
      expect(note().value).toBe('večer');
      expect(form.dirty()).toBe(true);
      await click('.role-tabs button', 1);
      await withdraw();
      expect(note().value).toBe('');
      await click('.role-tabs button', 0);
      expect(note().value).toBe('večer');
    });

    it('a new second form becomes the first one when the first sign-up is withdrawn', async () => {
      const { el, click, withdraw, note, write } = await open({ ...STATE, signups: [SIGNUP] });
      await click('.slot-tabs button', 1);
      await write('nová');
      await click('.slot-tabs button', 0);
      await withdraw();
      expect(el.querySelector('.slot-tabs')).toBeNull();
      expect(note().value).toBe('nová');
    });

    it('a saved sign-up being changed waits under the other tabs with its changes', async () => {
      const { fixture, el, form, click, note, write } = await open({ ...STATE, signups: [SIGNUP] });
      await click('.kvk-card .icon-btn');
      await write('večer');
      await click('.slot-tabs button', 1);
      expect(note().value).toBe('');
      expect(form.dirty()).toBe(true);
      await click('.slot-tabs button', 0);
      expect(note().value).toBe('večer');
      form['cancel']();
      await flushAll(fixture);
      expect(form.dirty()).toBe(false);
      // an untouched one just closes
      await click('.kvk-card .icon-btn');
      await click('.slot-tabs button', 1);
      await click('.slot-tabs button', 0);
      expect(el.querySelector('.kvk-card')).not.toBeNull();
    });

    it('a changed form survives withdrawing the other sign-up, and typing while saving under another tab', async () => {
      const second: KvkSignup = { ...SIGNUP, id: 11, slot: 2, note: 'druhá' };
      const { fixture, el, form, click, withdraw, note, write } = await open({ ...STATE, signups: [SIGNUP, second, GARRISON] });
      await click('.kvk-card .icon-btn');
      await write('večer');
      await click('.slot-tabs button', 1);
      await withdraw();
      expect(note().value).toBe('večer');
      expect(form.dirty()).toBe(true);
      const http = TestBed.inject(HttpTestingController);
      void form['save'](new Event('submit'));
      await write('večer aj ráno');
      await click('.role-tabs button', 1);
      http.expectOne((r) => r.method === 'PUT').flush({ ...SIGNUP, note: 'večer' });
      await flushAll(fixture);
      expect(form.dirty()).toBe(true);
      await click('.role-tabs button', 0);
      expect(note().value).toBe('večer aj ráno');
      // the name retyped during a save, another tab before the answer
      form['ingameName'].set('Nelly II');
      void form['save'](new Event('submit'));
      form['ingameName'].set('Nelly III');
      await click('.role-tabs button', 1);
      http.expectOne((r) => r.method === 'PUT').flush({ ...SIGNUP, note: 'večer aj ráno' });
      await flushAll(fixture);
      expect(form['ingameName']()).toBe('Nelly III');
      expect(form.dirty()).toBe(true);
      await click('.role-tabs button', 0);
      // only the name changed: asked about under another tab too
      form['cancel']();
      await flushAll(fixture);
      await click('.kvk-card .icon-btn');
      const name = el.querySelector<HTMLInputElement>('#kvk-name')!;
      name.value = 'Nelly IV';
      name.dispatchEvent(new Event('input'));
      await click('.role-tabs button', 1);
      expect(form.dirty()).toBe(true);
    });

    it('the first form changed goes with its sign-up, the second one moves up with its changes', async () => {
      const second: KvkSignup = { ...SIGNUP, id: 11, slot: 2, note: 'druhá' };
      const { click, withdraw, note, write } = await open({ ...STATE, signups: [SIGNUP, second] });
      await click('.slot-tabs button', 1);
      await click('.kvk-card .icon-btn');
      await write('druhá večer');
      await click('.slot-tabs button', 0);
      await withdraw();
      expect(note().value).toBe('druhá večer');
    });

    it('the open role stays open when the state is asked again', async () => {
      const { fixture, click, note, write } = await open({ ...STATE, signups: [] });
      await click('.role-tabs button', 0);
      await write('večer');
      fixture.componentRef.setInput('state', { ...STATE, signups: [GARRISON] });
      await flushAll(fixture);
      expect(note().value).toBe('večer');
    });

    it('the state asked again keeps the typed name and note, and shows the newest sign-ups', async () => {
      const { fixture, el, click, note, write } = await open({ ...STATE, signups: [SIGNUP, GARRISON] });
      await click('.slot-tabs button', 1);
      const name = el.querySelector<HTMLInputElement>('#kvk-name')!;
      name.value = 'Nelly II';
      name.dispatchEvent(new Event('input'));
      await write('nová');
      fixture.componentRef.setInput('state', { ...STATE, signups: [{ ...SIGNUP, note: 'novšia' }] });
      await flushAll(fixture);
      expect(name.value).toBe('Nelly II');
      expect(note().value).toBe('nová');
      expect(el.querySelectorAll('.role-tabs__done').length).toBe(1);
      await click('.slot-tabs button', 0);
      expect(el.querySelector('.kvk-note')?.textContent).toBe('novšia');
    });

    it('the open question about withdrawing goes when another sign-up moves up to that place', async () => {
      const second: KvkSignup = { ...SIGNUP, id: 11, slot: 2 };
      const { fixture, el, click } = await open({ ...STATE, signups: [SIGNUP, second] });
      await click('.withdraw button');
      expect(el.querySelector('.withdraw__ask')).not.toBeNull();
      // the first one withdrawn on another device, the state asked again on coming back
      fixture.componentRef.setInput('state', { ...STATE, signups: [{ ...second, slot: 1 }] });
      await flushAll(fixture);
      expect(el.querySelector('.withdraw__ask')).toBeNull();
    });

    it('a new sign-up sent twice (the first answer lost) is saved; one from another device is not written over', async () => {
      const { fixture, form } = await open(STATE);
      const http = TestBed.inject(HttpTestingController);
      form['setArmy']({ ...form['army'](), kind: 'cavalry', primary: 'Attila', secondary: 'Takeda Shingen' });
      form['budgets'].update((all) => ({ ...all, 'rally-1': 'to100' as const }));
      form['onlines'].update((all) => ({ ...all, 'rally-1': ['evenings' as const] }));
      const send = async (there: KvkSignup, ingame_name = 'Nelly') => {
        void form['save'](new Event('submit'));
        const put = http.expectOne((r) => r.method === 'PUT');
        expect(put.request.body.id).toBeNull();
        put.flush({ detail: 'moved' }, { status: 409, statusText: 'Conflict' });
        await flushAll(fixture);
        http.expectOne('/api/kvk/').flush({ ...STATE, ingame_name, signups: [there] });
        await flushAll(fixture);
      };
      await send({ ...SIGNUP, primary: 'Leonidas I' });
      expect(form['formError']()).toBe('moved');
      expect(form['signup']()).toBeFalsy();
      // the name corrected before sending again: the server has the old one
      await send(SIGNUP, 'Nely');
      expect(form['formError']()).toBe('moved');
      await send(SIGNUP);
      expect(form['formError']()).toBeNull();
      expect(form['signup']()?.id).toBe(9);
    });

    it('typed while saving: it stays in the open form, a cancelled one stays closed', async () => {
      const { fixture, el, form, click, note, write } = await open({ ...STATE, signups: [SIGNUP] });
      const http = TestBed.inject(HttpTestingController);
      const send = () => {
        void form['save'](new Event('submit'));
        return http.expectOne((r) => r.method === 'PUT');
      };
      await click('.kvk-card .icon-btn');
      await write('večer ');
      let put = send();
      await write('večer aj ráno');
      form['ingameName'].set('Nelly II');
      put.flush({ ...SIGNUP, note: 'večer' });
      await flushAll(fixture);
      expect(note().value).toBe('večer aj ráno');
      expect(form['ingameName']()).toBe('Nelly II');
      expect(form['saved']()).toBe(false);
      expect(form.dirty()).toBe(true);

      put = send();
      expect(put.request.body.note).toBe('večer aj ráno');
      form['cancel']();
      put.flush({ ...SIGNUP, note: 'večer aj ráno' });
      await flushAll(fixture);
      expect(form['editing']()).toEqual([]);
      expect(form['ingameName']()).toBe('Nelly II');
      expect(form.dirty()).toBe(false);
      expect(el.querySelector('.kvk-note')?.textContent).toBe('večer aj ráno');
    });

    it('a first sign-up changed while being saved: the march picked meanwhile and the editor after the next save', async () => {
      const { fixture, form } = await open(STATE);
      const http = TestBed.inject(HttpTestingController);
      const editor = vi.spyOn(form['buildEditor'](), 'open').mockImplementation(() => undefined);
      const other = { id: 5, position: 1, kind: 'cavalry', primary: 'Attila', secondary: 'Takeda Shingen', primary_skills: '5555', secondary_skills: '5555' } as March;
      form['setArmy']({ ...form['army'](), kind: 'cavalry', primary: 'Attila', secondary: 'Takeda Shingen' });
      form['budgets'].update((all) => ({ ...all, 'rally-1': 'to100' as const }));
      form['onlines'].update((all) => ({ ...all, 'rally-1': ['evenings' as const] }));
      const send = async (answer: KvkSignup, meanwhile = () => {}) => {
        void form['save'](new Event('submit'));
        const put = http.expectOne((r) => r.method === 'PUT');
        meanwhile();
        put.flush(answer);
        await flushAll(fixture);
      };
      await send(SIGNUP, () => {
        form['copyMarch'](other);
        form['setNote']('nová');
      });
      expect(form['copy']()).toBe(other);
      expect(form['note']()).toBe('nová');
      expect(editor).not.toHaveBeenCalled();
      form['copies'].update((all) => ({ ...all, 'rally-1': null }));
      await send({ ...SIGNUP, note: 'nová' });
      expect(editor).toHaveBeenCalledOnce();
      form['edit']();
      form['setNote']('iná');
      await send({ ...SIGNUP, note: 'iná' });
      expect(editor).toHaveBeenCalledOnce();
    });

    it('a changed name is unsaved work, and on screen with the form only', async () => {
      const { el, form, click } = await open({ ...STATE, signups: [SIGNUP] });
      expect(el.querySelector('#kvk-name')).toBeNull();
      expect(form.idle()).toBe(true);
      await click('.kvk-card .icon-btn');
      const name = el.querySelector<HTMLInputElement>('#kvk-name')!;
      expect(form.dirty()).toBe(false);
      name.value = 'Nelly II';
      name.dispatchEvent(new Event('input'));
      expect(form.dirty()).toBe(true);
      form['cancel']();
      expect(form.dirty()).toBe(false);
      expect(form['ingameName']()).toBe('Nelly');
    });

    it('a player without Discord changes the in-game name on /account only', async () => {
      const user = { discord_id: null, local: true, name: 'Nelly', avatar_url: '', ingame_name: 'Nelly', approved: true, terms_accepted: true, is_staff: false, is_superuser: false };
      const local = await open(STATE, user);
      expect(local.el.querySelector<HTMLInputElement>('#kvk-name')!.readOnly).toBe(true);
      expect(local.el.querySelector('#kvk-name-hint a')?.getAttribute('href')).toBe('/account');
      TestBed.resetTestingModule();
      const discord = await open(STATE, { ...user, discord_id: '1', local: false });
      expect(discord.el.querySelector<HTMLInputElement>('#kvk-name')!.readOnly).toBe(false);
      expect(discord.el.querySelector('#kvk-name-hint')).toBeNull();
    });
  });
});

describe('KvkSignups', () => {
  it('a failed list shows its error text instead of breaking', async () => {
    const http = setup();
    const data = TestBed.runInInjectionContext(() => TestBed.inject(KvkApi).signups(() => true));
    const fixture = TestBed.createComponent(KvkSignups);
    fixture.componentRef.setInput('data', data);
    fixture.detectChanges();
    http.expectOne((r) => r.url === '/api/kvk/signups/').flush(null, { status: 502, statusText: 'Bad Gateway' });
    http.match('/api/commanders/marches/').forEach((req) => req.flush([]));
    await flushAll(fixture);
    expect((fixture.nativeElement as HTMLElement).querySelector('.is-error')?.textContent).toBeTruthy();
  });

  it('a reload without a signal keeps the list', async () => {
    const http = setup();
    const data = TestBed.runInInjectionContext(() => TestBed.inject(KvkApi).signups(() => true));
    const fixture = TestBed.createComponent(KvkSignups);
    fixture.componentRef.setInput('data', data);
    fixture.detectChanges();
    const list = () => http.expectOne((r) => r.url === '/api/kvk/signups/');
    list().flush({ signups: [{ ...SIGNUP, player: { id: 1, name: 'nelly', ingame_name: 'Nelly', avatar_url: '', discord_id: '1', marches: [] } }] });
    http.match('/api/commanders/marches/').forEach((req) => req.flush([]));
    await flushAll(fixture);
    data.reload();
    fixture.detectChanges();
    list().flush(null, { status: 502, statusText: 'Bad Gateway' });
    await flushAll(fixture);
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.is-error')).toBeNull();
    expect(el.textContent).toContain('Nelly');
  });

  it('lists every sign-up as a card, filters by role and lets the superuser withdraw one', async () => {
    const http = setup();
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
    const data = TestBed.runInInjectionContext(() => TestBed.inject(KvkApi).signups(() => true));
    const fixture = TestBed.createComponent(KvkSignups);
    fixture.componentRef.setInput('data', data);
    fixture.componentRef.setInput('superuser', true);
    let changed = 0;
    fixture.componentInstance.changed.subscribe(() => changed++);
    fixture.detectChanges();
    const player = { id: 1, name: 'nelly', ingame_name: 'Nelly', avatar_url: '', discord_id: '42' };
    http.expectOne((r) => r.url === '/api/kvk/signups/').flush({
      signups: [
        { ...SIGNUP, player, marches: [{ id: 5, position: 1, kind: 'cavalry', primary: 'Attila', secondary: '', attack: 12, defense: 9, health: 8, damage: 0, gold: 1, blue: 2, white: 3 }] },
        { ...SIGNUP, id: 10, role: 'garrison', kind: 'archer', attack: 8, defense: 7, health: 6, player: { ...player, id: 2, ingame_name: 'Bob' } },
      ],
      // who has not signed up yet (round of 2. 11. 2026): one with Discord, one without
      unsigned: [
        { id: 7, name: 'eve', ingame_name: 'Eve', discord_id: '77', avatar_url: '' },
        { id: 8, name: 'Ľubo', ingame_name: 'Ľubo', discord_id: null, avatar_url: '/img/avatar-local.svg' },
      ],
    });
    http.expectOne('/api/commanders/marches/').flush([{ name: 'Attila', icon: '/static/guides/commanders/attila.webp', pick: true }]);
    await flushAll(fixture);
    http.match('/api/armory/').forEach((r) => r.flush(ARMORY));
    await flushAll(fixture);
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('.signup').length).toBe(2);
    expect(el.querySelector('.signup__contact')?.getAttribute('href')).toBe('https://discord.com/users/42');
    const unsigned = el.querySelector('details.unsigned:not(.is-coverage)')!;
    expect(unsigned.hasAttribute('open')).toBe(false);
    expect(unsigned.querySelector('summary')?.textContent?.trim()).toBe('Bez prihlášky (2)');
    const rows = Array.from(unsigned.querySelectorAll('.unsigned__row'));
    expect(rows.map((r) => r.querySelector('.unsigned__name')?.textContent)).toEqual(['Eve', 'Ľubo']);
    expect(rows[0].querySelectorAll('a')[1].getAttribute('href')).toBe('https://discord.com/users/77');
    expect(rows[1].querySelectorAll('a').length).toBe(1);
    // closed at first like the players on /marches: the role and the portraits of the commanders only
    expect(el.querySelector('.signup__body')).toBeNull();
    expect(el.querySelector('.signup__preview .signup__mini')?.getAttribute('alt')).toBe('Attila');
    const expand = () => el.querySelector<HTMLButtonElement>('.list__expand')!;
    expect(expand().textContent?.trim()).toBe('Rozbaliť všetky');
    expand().click();
    await flushAll(fixture);
    // the cards of the marches ask for the armory once they are on screen
    http.match('/api/armory/').forEach((r) => r.flush(ARMORY));
    await flushAll(fixture);
    expect(el.querySelectorAll('.signup__body').length).toBe(2);
    expect(el.querySelector('.signup__preview')).toBeNull();
    expect(expand().textContent?.trim()).toBe('Zbaliť všetky');
    // the profile marches as cards, the bonuses of their troop type in the title
    expect(el.querySelector('.mini-marches .mb__primary')?.textContent?.trim()).toBe('Attila');
    el.querySelector<HTMLButtonElement>('.mini-marches .mb__detail')!.click();
    await flushAll(fixture);
    expect(el.querySelector('.mini-marches .mb__stats li')?.getAttribute('title')).toBe('Cav ATK');

    // the troops filter, combined with the role
    const troops = () => [...el.querySelectorAll<HTMLButtonElement>('.list__filter--troops button')];
    expect(troops().map((b) => b.textContent?.replace(/\s+/g, ' ').trim())).toEqual([
      'Všetci · 2',
      'Pechota · 0',
      'Jazda · 1',
      'Lukostrelci · 1',
    ]);
    troops()[2].click();
    await flushAll(fixture);
    expect(Array.from(el.querySelectorAll('.signup__name'), (n) => n.textContent)).toEqual(['Nelly']);
    troops()[0].click();
    await flushAll(fixture);

    el.querySelectorAll<HTMLButtonElement>('.list__filter button')[2].click();
    await flushAll(fixture);
    expect(Array.from(el.querySelectorAll('.signup__name'), (n) => n.textContent)).toEqual(['Bob']);
    expect(troops().map((b) => b.textContent?.replace(/\s+/g, ' ').trim())[3]).toBe('Lukostrelci · 1');

    // the sign-up is the card of a march: troops, commanders, the bonuses of its troops (no screenshots)
    el.querySelector<HTMLButtonElement>('.signup__army .mb__detail')!.click();
    await flushAll(fixture);
    expect(el.querySelector('.signup__army .mb__kind')?.getAttribute('alt')).toBe('Lukostrelci');
    expect(el.querySelector('.signup__army .mb__stats li')?.getAttribute('title')).toBe('Arch ATK');
    expect(el.querySelector('.signup__army .mb__stats li')?.textContent).toContain('8%');

    // the superuser withdraws it on the second click
    const remove = () => el.querySelector<HTMLButtonElement>('.signup__remove')!;
    remove().click();
    await flushAll(fixture);
    http.expectNone('/api/kvk/signups/10/');
    remove().click();
    http.expectOne((r) => r.method === 'DELETE' && r.url === '/api/kvk/signups/10/').flush(null, { status: 204, statusText: '' });
    await flushAll(fixture);
    expect(changed).toBe(1);
    http.verify();
  });

  it('shows a player signed up for rally and garrison as one card with both sign-ups', async () => {
    const http = setup();
    const data = TestBed.runInInjectionContext(() => TestBed.inject(KvkApi).signups(() => true));
    const fixture = TestBed.createComponent(KvkSignups);
    fixture.componentRef.setInput('data', data);
    fixture.detectChanges();
    const player = { id: 1, name: 'nelly', ingame_name: 'Nelly', avatar_url: '', discord_id: '42' };
    const marches = [{ id: 5, position: 1, kind: 'cavalry' as const, primary: 'Attila', secondary: '' }];
    http.expectOne((r) => r.url === '/api/kvk/signups/').flush({
      signups: [
        { ...SIGNUP, player, marches, note: 'rally note' },
        { ...SIGNUP, id: 11, role: 'garrison', kind: 'archer', player, marches, updated_at: '2026-10-12T08:00:00Z' },
      ],
    });
    http.expectOne('/api/commanders/marches/').flush(COMMANDERS);
    await flushAll(fixture);
    http.match('/api/armory/').forEach((r) => r.flush(ARMORY));
    await flushAll(fixture);
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('.signup').length).toBe(1);
    expect(el.querySelectorAll('.signup__contact').length).toBe(1);
    // the filters count players (cards), not sign-ups
    expect(el.querySelector('.list__filter button')?.textContent?.replace(/\s+/g, ' ').trim()).toBe('Všetci · 1');
    // closed: both roles at a glance; the head opens the card
    expect([...el.querySelectorAll('.signup__preview .tag')].map((t) => t.textContent?.trim())).toEqual(['Rally', 'Garrison']);
    const toggle = el.querySelector<HTMLButtonElement>('.signup__toggle')!;
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    toggle.click();
    await flushAll(fixture);
    http.match('/api/armory/').forEach((r) => r.flush(ARMORY));
    await flushAll(fixture);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(el.querySelector(`#${toggle.getAttribute('aria-controls')}`)).not.toBeNull();
    expect(el.querySelectorAll('.signup__marches').length).toBe(1);
    expect([...el.querySelectorAll('.signup__entry .tag:not(.tag--warn)')].map((t) => t.textContent?.trim())).toEqual(['Rally', 'Garrison']);
    // one survey for both sign-ups: shown once for the player
    expect(Array.from(el.querySelectorAll('.signup__survey .signup__line'), (l) => l.textContent?.trim())).toEqual([
      'Koľko dávam do KvK: do 100 € (≈ 2 500 Kč)',
      'Kedy som online: Večery',
    ]);
    // the newest change of the two
    expect(el.querySelector('.signup__meta')?.textContent).toContain('12. 10.');
    // a filter keeps only the matching sign-up in the card
    el.querySelectorAll<HTMLButtonElement>('.list__filter button')[2].click();
    await flushAll(fixture);
    expect([...el.querySelectorAll('.signup__entry .tag:not(.tag--warn)')].map((t) => t.textContent?.trim())).toEqual(['Garrison']);
    http.verify();
  });

  it('filters by commander (primary or secondary) together with the role, and the counts follow it', async () => {
    const http = setup();
    const data = TestBed.runInInjectionContext(() => TestBed.inject(KvkApi).signups(() => true));
    const fixture = TestBed.createComponent(KvkSignups);
    fixture.componentRef.setInput('data', data);
    fixture.detectChanges();
    const player = (id: number, ingame_name: string) => ({ id, name: ingame_name.toLowerCase(), ingame_name, avatar_url: '', discord_id: String(id) });
    http.expectOne((r) => r.url === '/api/kvk/signups/').flush({
      signups: [
        { ...SIGNUP, player: player(1, 'Nelly') },
        { ...SIGNUP, id: 11, role: 'garrison', kind: 'infantry', primary: 'Gorgo', secondary: 'Constantine I', player: player(2, 'Bob') },
        { ...SIGNUP, id: 12, kind: 'archer', primary: 'Yi Seong-Gye', secondary: 'Attila', player: player(3, 'Cara') },
      ],
    });
    http.expectOne('/api/commanders/marches/').flush(COMMANDERS);
    await flushAll(fixture);
    http.match('/api/armory/').forEach((r) => r.flush(ARMORY));
    await flushAll(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const text = (b: Element) => b.textContent?.replace(/\s+/g, ' ').trim();
    const names = () => Array.from(el.querySelectorAll('.signup__name'), (n) => n.textContent);
    const roles = () => [...el.querySelectorAll('.list__filter:not(.list__filter--troops) button')].map(text);
    const troops = () => [...el.querySelectorAll('.list__filter--troops button')].map(text);
    // only the commanders of the sign-ups are offered, alphabetically
    const select = el.querySelector<HTMLSelectElement>('#kvk-commander')!;
    expect(el.querySelector('label[for="kvk-commander"]')?.textContent).toBe('Commander');
    expect([...select.options].map((o) => o.textContent)).toEqual(['Všetci commanderi', 'Attila', 'Constantine I', 'Gorgo', 'Takeda Shingen', 'Yi Seong-Gye']);
    select.value = 'Attila';
    select.dispatchEvent(new Event('change'));
    await flushAll(fixture);
    expect(names()).toEqual(['Nelly', 'Cara']);
    expect(roles()).toEqual(['Všetci · 2', 'Rally · 2', 'Garrison · 0']);
    expect(troops()).toEqual(['Všetci · 2', 'Pechota · 0', 'Jazda · 1', 'Lukostrelci · 1']);
    // with the troops: an archer with Attila
    el.querySelectorAll<HTMLButtonElement>('.list__filter--troops button')[3].click();
    await flushAll(fixture);
    expect(names()).toEqual(['Cara']);
    select.value = '';
    select.dispatchEvent(new Event('change'));
    await flushAll(fixture);
    expect(roles()).toEqual(['Všetci · 3', 'Rally · 2', 'Garrison · 1']);
    http.match('/api/armory/').forEach((r) => r.flush(ARMORY));
    http.verify();
  });

  it('filters by when the players are online, counting players, together with the role and troops; ?online= in the address', async () => {
    const http = setup();
    const data = TestBed.runInInjectionContext(() => TestBed.inject(KvkApi).signups(() => true));
    const fixture = TestBed.createComponent(KvkSignups);
    fixture.componentRef.setInput('data', data);
    fixture.detectChanges();
    const player = (id: number, ingame_name: string) => ({ id, name: ingame_name.toLowerCase(), ingame_name, avatar_url: '', discord_id: String(id) });
    http.expectOne((r) => r.url === '/api/kvk/signups/').flush({
      signups: [
        // one survey for both sign-ups of Nelly: one player in the counts
        { ...SIGNUP, player: player(1, 'Nelly'), online: ['evenings', 'nights'] },
        { ...SIGNUP, id: 10, role: 'garrison', kind: 'infantry', player: player(1, 'Nelly'), online: ['evenings', 'nights'] },
        { ...SIGNUP, id: 11, role: 'garrison', kind: 'archer', player: player(2, 'Bob'), online: ['mornings', 'evenings'] },
        // a sign-up from before the survey: under no time
        { ...SIGNUP, id: 12, player: player(3, 'Cara'), budget: '', online: [] },
      ],
    });
    http.expectOne('/api/commanders/marches/').flush(COMMANDERS);
    await flushAll(fixture);
    http.match('/api/armory/').forEach((r) => r.flush(ARMORY));
    await flushAll(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const text = (b: Element) => b.textContent?.replace(/\s+/g, ' ').trim();
    const names = () => Array.from(el.querySelectorAll('.signup__name'), (n) => n.textContent);
    const roles = () => [...el.querySelectorAll('.list__filter:not(.list__filter--troops) button')].map(text);
    const select = el.querySelector<HTMLSelectElement>('#kvk-online')!;
    const options = () => [...select.options].map(text);
    expect(el.querySelector('label[for="kvk-online"]')?.textContent).toBe('Kedy je online');
    expect(options()).toEqual([
      'Online kedykoľvek · 3',
      'Pri otvorení prvej zóny (zvyčajne piatok okolo 15:00 UTC) · 0',
      'Rána · 1',
      'Poobedia · 0',
      'Večery · 2',
      'Noci · 1',
      'Cez víkend aj cez deň · 0',
      'Na zavolanie (ping na Discorde) · 0',
    ]);
    select.value = 'evenings';
    select.dispatchEvent(new Event('change'));
    await flushAll(fixture);
    expect(names()).toEqual(['Nelly', 'Bob']);
    expect(roles()).toEqual(['Všetci · 2', 'Rally · 1', 'Garrison · 2']);
    // in the address, the rest of the query stays
    expect(TestBed.inject(Router).url).toBe('/?online=evenings');
    // the role narrows the counts of the times: Rally = Nelly and Cara
    el.querySelectorAll<HTMLButtonElement>('.list__filter:not(.list__filter--troops) button')[1].click();
    await flushAll(fixture);
    expect(names()).toEqual(['Nelly']);
    expect(options().slice(0, 3)).toEqual(['Online kedykoľvek · 2', expect.stringContaining('· 0'), 'Rána · 0']);
    // the roster for Discord stays without the times (Gether decides)
    expect(el.querySelector('.list__copy')).not.toBeNull();
    select.value = 'all';
    select.dispatchEvent(new Event('change'));
    await flushAll(fixture);
    expect(names()).toEqual(['Nelly', 'Cara']);
    expect(TestBed.inject(Router).url).toBe('/');
    http.match('/api/armory/').forEach((r) => r.flush(ARMORY));
    http.verify();
  });

  it('"Kto je kedy online": players per time and role, a gap in words; a number sets both filters and clears them', async () => {
    const http = setup();
    const data = TestBed.runInInjectionContext(() => TestBed.inject(KvkApi).signups(() => true));
    const fixture = TestBed.createComponent(KvkSignups);
    fixture.componentRef.setInput('data', data);
    fixture.detectChanges();
    const player = (id: number, ingame_name: string) => ({ id, name: ingame_name.toLowerCase(), ingame_name, avatar_url: '', discord_id: String(id) });
    http.expectOne((r) => r.url === '/api/kvk/signups/').flush({
      signups: [
        // two rallies of one player are one player; the survey is on the second sign-up only
        { ...SIGNUP, kind: 'cavalry', player: player(1, 'Nelly'), budget: '', online: [] },
        { ...SIGNUP, id: 10, slot: 2, kind: 'cavalry', player: player(1, 'Nelly'), online: ['evenings', 'on_call'] },
        { ...SIGNUP, id: 11, role: 'garrison', kind: 'archer', player: player(2, 'Bob'), online: ['evenings'] },
        { ...SIGNUP, id: 12, role: 'garrison', kind: 'archer', player: player(3, 'Cara'), budget: '', online: [] },
      ],
    });
    http.expectOne('/api/commanders/marches/').flush(COMMANDERS);
    await flushAll(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const rows = () => [...el.querySelectorAll('.coverage tbody tr')].map((r) => [...r.querySelectorAll('td')].map((c) => c.textContent?.trim()));
    const names = () => Array.from(el.querySelectorAll('.signup__name'), (n) => n.textContent);
    const none = ['nikto', 'nikto'];
    const table = [none, none, none, ['1', '1'], none, none, ['1', '0']];
    expect(rows()).toEqual(table);
    expect(el.querySelector('.coverage__note')?.textContent).toBe('Bez dotazníka: 1 – v tabuľke nie sú.');
    const cell = () => el.querySelectorAll<HTMLButtonElement>('.coverage__cell')[1];
    expect(cell().getAttribute('aria-label')).toBe('Večery, Garrison: 1');
    cell().click();
    await flushAll(fixture);
    expect(names()).toEqual(['Bob']);
    expect(rows()).toEqual(table);
    expect(cell().getAttribute('aria-pressed')).toBe('true');
    expect(el.querySelector<HTMLSelectElement>('#kvk-online')!.value).toBe('evenings');
    expect(TestBed.inject(Router).url).toBe('/?online=evenings');
    cell().click();
    await flushAll(fixture);
    expect(names()).toEqual(['Nelly', 'Bob', 'Cara']);
    // the troops filter counts here too
    [...el.querySelectorAll<HTMLButtonElement>('.list__filter--troops button')].find((b) => b.textContent?.includes('Jazda'))!.click();
    await flushAll(fixture);
    expect(rows()[3]).toEqual(['1', 'nikto']);
    expect(el.querySelector('.coverage__note')).toBeNull();
    http.match('/api/armory/').forEach((r) => r.flush(ARMORY));
    http.verify();
  });

  it('?online= of the page filters at once; an unknown key shows everyone', async () => {
    const http = setup();
    const data = TestBed.runInInjectionContext(() => TestBed.inject(KvkApi).signups(() => true));
    const fixture = TestBed.createComponent(KvkSignups);
    fixture.componentRef.setInput('data', data);
    fixture.componentRef.setInput('online', 'mornings');
    fixture.detectChanges();
    const player = (id: number, ingame_name: string) => ({ id, name: ingame_name.toLowerCase(), ingame_name, avatar_url: '', discord_id: String(id) });
    http.expectOne((r) => r.url === '/api/kvk/signups/').flush({
      signups: [
        { ...SIGNUP, player: player(1, 'Nelly') },
        { ...SIGNUP, id: 11, player: player(2, 'Bob'), online: ['mornings'] },
      ],
    });
    http.expectOne('/api/commanders/marches/').flush(COMMANDERS);
    await flushAll(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const names = () => Array.from(el.querySelectorAll('.signup__name'), (n) => n.textContent);
    expect(names()).toEqual(['Bob']);
    expect(el.querySelector<HTMLSelectElement>('#kvk-online')!.value).toBe('mornings');
    fixture.componentRef.setInput('online', 'sometimes');
    await flushAll(fixture);
    expect(names()).toEqual(['Nelly', 'Bob']);
    http.match('/api/armory/').forEach((r) => r.flush(ARMORY));
    http.verify();
  });

  it("?player= opens and highlights that player's card; an open card links to the marches and, for evaluators, Top 5 equip", async () => {
    const http = setup();
    const data = TestBed.runInInjectionContext(() => TestBed.inject(KvkApi).signups(() => true));
    const fixture = TestBed.createComponent(KvkSignups);
    fixture.componentRef.setInput('data', data);
    fixture.componentRef.setInput('focus', 2);
    // no scrolling in the test (a back/forward visit)
    fixture.componentRef.setInput('scrollToFocus', false);
    fixture.detectChanges();
    const player = (id: number, ingame_name: string) => ({ id, name: ingame_name.toLowerCase(), ingame_name, avatar_url: '', discord_id: String(id) });
    http.expectOne((r) => r.url === '/api/kvk/signups/').flush({
      signups: [
        { ...SIGNUP, player: player(1, 'Nelly') },
        { ...SIGNUP, id: 11, player: player(2, 'Bob') },
      ],
    });
    http.expectOne('/api/commanders/marches/').flush(COMMANDERS);
    await flushAll(fixture);
    http.match('/api/armory/').forEach((r) => r.flush(ARMORY));
    await flushAll(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const card = el.querySelector('#kvk-player-2')!;
    expect(card.classList).toContain('is-focus');
    expect(card.classList).toContain('is-open');
    expect(el.querySelector('#kvk-player-1')?.classList).not.toContain('is-open');
    const links = () => Array.from(card.querySelectorAll<HTMLAnchorElement>('.signup__links a'), (a) => [a.getAttribute('href'), a.textContent?.trim()]);
    expect(links()).toEqual([['/marches?player=2', 'Marche hráča: Bob']]);
    fixture.componentRef.setInput('canEvaluate', true);
    await flushAll(fixture);
    expect(links()).toEqual([
      ['/marches?player=2', 'Marche hráča: Bob'],
      ['/evaluation?tab=equipment&player=2', 'Top 5 equip: Bob'],
    ]);
    // closed by hand, the card stays closed when the list is asked again
    card.querySelector<HTMLButtonElement>('.signup__toggle')!.click();
    await flushAll(fixture);
    data.reload();
    await flushAll(fixture);
    http.expectOne((r) => r.url === '/api/kvk/signups/').flush({
      signups: [
        { ...SIGNUP, player: player(1, 'Nelly') },
        { ...SIGNUP, id: 11, player: player(2, 'Bob'), note: 'new' },
      ],
    });
    await flushAll(fixture);
    expect(el.querySelector('#kvk-player-2')?.classList).not.toContain('is-open');
    http.match('/api/armory/').forEach((r) => r.flush(ARMORY));
    http.verify();
  });

  it('copies exactly the filtered sign-ups as a Discord roster, and shows the text to copy by hand when the clipboard is denied', async () => {
    const http = setup();
    const data = TestBed.runInInjectionContext(() => TestBed.inject(KvkApi).signups(() => true));
    const fixture = TestBed.createComponent(KvkSignups);
    fixture.componentRef.setInput('data', data);
    fixture.detectChanges();
    const player = (id: number, ingame_name: string) => ({ id, name: ingame_name.toLowerCase(), ingame_name, avatar_url: '', discord_id: String(900 + id) });
    http.expectOne((r) => r.url === '/api/kvk/signups/').flush({
      signups: [
        { ...SIGNUP, player: player(1, 'Nelly'), note: 'večer online' },
        { ...SIGNUP, id: 11, kind: 'infantry', primary: 'Gorgo', player: player(2, 'Bob') },
        { ...SIGNUP, id: 12, role: 'garrison', kind: 'cavalry', player: player(3, 'Cara') },
      ],
    });
    http.expectOne('/api/commanders/marches/').flush(COMMANDERS);
    await flushAll(fixture);
    http.match('/api/armory/').forEach((r) => r.flush(ARMORY));
    await flushAll(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
    try {
      // Rally + Jazda
      el.querySelectorAll<HTMLButtonElement>('.list__filter:not(.list__filter--troops) button')[1].click();
      el.querySelectorAll<HTMLButtonElement>('.list__filter--troops button')[2].click();
      await flushAll(fixture);
      const copy = () => el.querySelector<HTMLButtonElement>('.list__copy button')!;
      expect(el.querySelectorAll('.list__copy button').length).toBe(1);
      expect(copy().textContent?.trim()).toBe('Kopírovať pre Discord');
      copy().click();
      expect(writeText).toHaveBeenCalledWith('**Rally (1)**\n__Jazda__\n• Nelly – Attila / Takeda Shingen');
      await flushAll(fixture);
      expect(el.querySelector('.list__copied[role="status"]')?.textContent?.trim()).toBe('Skopírované – vlož to do Discordu.');
      expect(el.querySelector('.list__manual')).toBeNull();

      // denied: the text in a readonly field with the focus
      writeText.mockRejectedValue(new DOMException('denied', 'NotAllowedError'));
      el.querySelectorAll<HTMLButtonElement>('.list__filter:not(.list__filter--troops) button')[0].click();
      await flushAll(fixture);
      copy().click();
      await flushAll(fixture);
      const field = el.querySelector<HTMLTextAreaElement>('.list__manual textarea')!;
      expect(field.readOnly).toBe(true);
      expect(field.value).toContain('**Rally (1)**\n__Jazda__\n• Nelly');
      expect(field.value).toContain('**Garrison (1)**\n__Jazda__\n• Cara');
      expect(field.value).not.toContain('Bob');
      expect(field.value).not.toContain('večer');
      expect(document.activeElement).toBe(field);
      expect(el.querySelector('.list__copied')?.textContent?.trim()).toBe('');
      expect(el.querySelector('.list__manual .field__label')?.textContent).toContain('Kopírovanie nefunguje');
    } finally {
      delete (navigator as { clipboard?: unknown }).clipboard;
    }
    http.verify();
  });
});

describe('KvkPage', () => {
  it('keeps the form on screen after a sign-up changes (no reload of the whole tab)', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        // no parallax in the page header
        { provide: Scroll, useValue: { scrolled: signal(false), reducedMotion: true } },
      ],
    });
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(KvkPage);
    const user = { discord_id: '1', name: 'Nelly', avatar_url: '', ingame_name: 'Nelly', approved: true, terms_accepted: true, is_staff: false, is_superuser: false };
    const answers: Record<string, unknown> = {
      '/api/auth/me/': { login_enabled: true, user },
      '/api/kvk/': { ...STATE, reviewer: true },
      '/api/kvk/signups/': { signups: [] },
      '/api/commanders/marches/': COMMANDERS,
    };
    const requested: string[] = [];
    // answers every pending request (several rounds: a request can start once another one is answered)
    const settle = async () => {
      for (let round = 0; round < 5; round++) {
        fixture.detectChanges();
        TestBed.tick();
        for (const req of http.match(() => true)) {
          requested.push(req.request.url);
          req.flush(answers[req.request.url] ?? []);
        }
        await new Promise((resolve) => setTimeout(resolve));
      }
    };
    await settle();
    const form = fixture.debugElement.query(By.directive(KvkForm));
    expect(form).not.toBeNull();
    expect(requested.filter((url) => url === '/api/kvk/').length).toBe(1);

    // the first sign-up: only the reviewers' list asks again, the form stays the same instance
    requested.length = 0;
    form.componentInstance.changed.emit();
    await settle();
    expect(requested).toEqual(['/api/kvk/signups/']);
    expect(fixture.debugElement.query(By.directive(KvkForm)).componentInstance).toBe(form.componentInstance);

    // R4 switched off while the page is open: the list goes, the own form stays
    answers['/api/auth/me/'] = { login_enabled: true, user: { ...user, reviewer: false } };
    answers['/api/kvk/'] = STATE;
    requested.length = 0;
    TestBed.inject(Auth).checkSession();
    await settle();
    expect(requested).toEqual(['/api/auth/me/', '/api/kvk/']);
    expect(fixture.componentInstance['canReview']()).toBe(false);
    expect(fixture.debugElement.query(By.directive(KvkForm)).componentInstance).toBe(form.componentInstance);
  });

  it('back on the tab: no signal keeps the sign-ups, an answer older than a save here is dropped, signing out forgets them', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: Scroll, useValue: { scrolled: signal(false), reducedMotion: true } },
        { provide: CommanderIndex, useValue: { commanders: signal(null), load: () => {} } },
      ],
    });
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(KvkPage);
    const user = { discord_id: '1', name: 'Nelly', avatar_url: '', ingame_name: 'Nelly', approved: true, terms_accepted: true, is_staff: false, is_superuser: false };
    const answers: Record<string, unknown> = {
      '/api/auth/me/': { login_enabled: true, user },
      '/api/kvk/': { ...STATE, signups: [SIGNUP] },
      '/api/commanders/marches/': COMMANDERS,
      '/api/armory/': ARMORY,
      '/api/me/marches/': { marches: [], max: 10, public: false },
      '/api/links/': [],
      '/api/alliances/': [],
    };
    const settle = async () => {
      for (let round = 0; round < 4; round++) {
        fixture.detectChanges();
        http.match((r) => r.url !== '/api/kvk/' || !fixture.componentInstance['current']()).forEach((req) => req.flush(answers[req.request.url] ?? {}));
        await new Promise((resolve) => setTimeout(resolve));
      }
      fixture.detectChanges();
    };
    await settle();
    const page = fixture.componentInstance;
    const note = () => page['current']()?.signups[0]?.note;
    const now = vi.spyOn(Date, 'now');
    let minutes = 1;
    const back = () => {
      now.mockReturnValue(new Date().getTime() + minutes++ * 60_000);
      document.dispatchEvent(new Event('visibilitychange'));
      return http.expectOne('/api/kvk/');
    };
    back().flush({ ...STATE, signups: [{ ...SIGNUP, note: 'novšia' }] });
    await settle();
    expect(note()).toBe('novšia');
    back().flush('down', { status: 502, statusText: 'Bad Gateway' });
    await settle();
    expect(note()).toBe('novšia');
    // the build saved here while the answer was on its way
    const slow = back();
    const form = fixture.debugElement.query(By.directive(KvkForm)).componentInstance as KvkForm;
    form['store']({ ...SIGNUP, note: 'novšia', formation: 'delta' });
    slow.flush({ ...STATE, signups: [SIGNUP] });
    await settle();
    expect(note()).toBe('novšia');
    expect(form['signup']()?.formation).toBe('delta');
    // something being filled in: not asked at all
    form['editing'].set(['rally-1']);
    now.mockReturnValue(new Date().getTime() + minutes++ * 60_000);
    document.dispatchEvent(new Event('visibilitychange'));
    http.expectNone('/api/kvk/');
    now.mockRestore();

    answers['/api/auth/logout/'] = {};
    answers['/api/auth/me/'] = { login_enabled: true, user: null };
    void TestBed.inject(Auth).logout();
    await settle();
    expect(page['current']()).toBeUndefined();
  });

  it('a player approved while the page is open gets the form on coming back', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: Scroll, useValue: { scrolled: signal(false), reducedMotion: true } },
      ],
    });
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(KvkPage);
    const user = { discord_id: '1', name: 'Nelly', avatar_url: '', ingame_name: 'Nelly', approved: false, terms_accepted: true, is_staff: false, is_superuser: false };
    const answers: Record<string, unknown> = {
      '/api/auth/me/': { login_enabled: true, user },
      '/api/kvk/': { ...STATE, approved: false },
      '/api/commanders/marches/': COMMANDERS,
      '/api/me/marches/': { marches: [], max: 10, public: false },
      '/api/links/': [],
      '/api/alliances/': [],
    };
    const settle = async () => {
      for (let round = 0; round < 5; round++) {
        fixture.detectChanges();
        http.match(() => true).forEach((req) => req.flush(answers[req.request.url] ?? {}));
        await new Promise((resolve) => setTimeout(resolve));
      }
      fixture.detectChanges();
    };
    await settle();
    expect(fixture.debugElement.query(By.directive(KvkForm))).toBeNull();
    answers['/api/auth/me/'] = { login_enabled: true, user: { ...user, approved: true } };
    answers['/api/kvk/'] = STATE;
    TestBed.inject(Auth).reload(); // PendingApproval does it when the player comes back to the tab
    await settle();
    expect(fixture.debugElement.query(By.directive(KvkForm))).not.toBeNull();
  });

  it('the reviewers\' list only hides the own form: unsaved input and the last saved sign-up are there on return', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: Scroll, useValue: { scrolled: signal(false), reducedMotion: true } },
      ],
    });
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(KvkPage);
    const user = { discord_id: '1', name: 'Nelly', avatar_url: '', ingame_name: 'Nelly', approved: true, terms_accepted: true, is_staff: true, is_superuser: true };
    const answers: Record<string, unknown> = {
      '/api/auth/me/': { login_enabled: true, user },
      '/api/kvk/': { ...STATE, reviewer: true, superuser: true },
      '/api/kvk/signups/': { signups: [] },
      '/api/commanders/marches/': COMMANDERS,
      '/api/armory/': ARMORY,
    };
    const requested: string[] = [];
    const settle = async () => {
      for (let round = 0; round < 5; round++) {
        fixture.detectChanges();
        TestBed.tick();
        for (const req of http.match(() => true)) {
          requested.push(req.request.url);
          // a new object every time, like a parsed answer
          req.flush(structuredClone(answers[req.request.url] ?? []));
        }
        await new Promise((resolve) => setTimeout(resolve));
      }
    };
    await settle();
    const el = fixture.nativeElement as HTMLElement;
    const own = () => el.querySelector<HTMLElement>('app-kvk-form')!;
    const showTab = async (index: number) => {
      el.querySelectorAll<HTMLButtonElement>('.kvk-tabs button')[index].click();
      await settle();
    };
    const note = el.querySelector<HTMLTextAreaElement>('#kvk-note')!;
    note.value = 'rozpísané';
    note.dispatchEvent(new Event('input'));
    await showTab(1);
    expect(own().hidden).toBe(true);
    expect(el.querySelector('app-kvk-signups')).not.toBeNull();
    // leaving the page from the list asks too
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    expect(fixture.componentInstance.canLeave()).toBe(false);
    confirm.mockRestore();
    await showTab(0);
    expect(own().hidden).toBe(false);
    expect(el.querySelector('app-kvk-signups')).toBeNull();
    expect(el.querySelector<HTMLTextAreaElement>('#kvk-note')!.value).toBe('rozpísané');

    // a sign-up saved here is still there after the list
    const form = fixture.debugElement.query(By.directive(KvkForm)).componentInstance as KvkForm;
    form['store'](SIGNUP);
    await showTab(1);
    await showTab(0);
    expect(el.querySelector('.kvk-card .mb__primary')?.textContent?.trim()).toBe('Attila');

    // …until the superadmin withdraws it in the list
    await showTab(1);
    requested.length = 0;
    fixture.debugElement.query(By.directive(KvkSignups)).componentInstance.changed.emit();
    await settle();
    expect([...requested].sort()).toEqual(['/api/kvk/', '/api/kvk/signups/']);
    await showTab(0);
    expect(el.querySelector('.kvk-card')).toBeNull();
  });

  it('?tab=signups opens the reviewers\' list; a tab click writes the address; a player keeps the own sign-up', async () => {
    const open = async (reviewer: boolean) => {
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        providers: [
          provideRouter([]),
          provideHttpClient(),
          provideHttpClientTesting(),
          { provide: Scroll, useValue: { scrolled: signal(false), reducedMotion: true } },
        ],
      });
      const http = TestBed.inject(HttpTestingController);
      const fixture = TestBed.createComponent(KvkPage);
      fixture.componentRef.setInput('tab', 'signups');
      const user = { discord_id: '1', name: 'Nelly', avatar_url: '', ingame_name: 'Nelly', approved: true, terms_accepted: true, is_staff: false, is_superuser: false, reviewer };
      const answers: Record<string, unknown> = {
        '/api/auth/me/': { login_enabled: true, user },
        '/api/kvk/': { ...STATE, reviewer },
        '/api/kvk/signups/': { signups: [] },
        '/api/commanders/marches/': COMMANDERS,
        '/api/armory/': ARMORY,
      };
      const settle = async () => {
        for (let round = 0; round < 5; round++) {
          fixture.detectChanges();
          TestBed.tick();
          for (const req of http.match(() => true)) req.flush(answers[req.request.url] ?? []);
          await new Promise((resolve) => setTimeout(resolve));
        }
      };
      await settle();
      return { el: fixture.nativeElement as HTMLElement, settle };
    };

    const r4 = await open(true);
    expect(r4.el.querySelector('app-kvk-signups')).not.toBeNull();
    expect(r4.el.querySelectorAll('.kvk-tabs button')[1].getAttribute('aria-pressed')).toBe('true');
    r4.el.querySelectorAll<HTMLButtonElement>('.kvk-tabs button')[0].click();
    await r4.settle();
    expect(r4.el.querySelector('app-kvk-form')).not.toBeNull();
    expect(TestBed.inject(Router).url).toBe('/');
    r4.el.querySelectorAll<HTMLButtonElement>('.kvk-tabs button')[1].click();
    await r4.settle();
    expect(TestBed.inject(Router).url).toBe('/?tab=signups');

    // only the reviewers have the list
    const player = await open(false);
    expect(player.el.querySelector('app-kvk-signups')).toBeNull();
    expect(player.el.querySelector('app-kvk-form')).not.toBeNull();
  });

  it('offers "Kopírovať pre Discord" only on the list of the reviewers, never to a player', async () => {
    const open = async (reviewer: boolean) => {
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        providers: [
          provideRouter([]),
          provideHttpClient(),
          provideHttpClientTesting(),
          { provide: Scroll, useValue: { scrolled: signal(false), reducedMotion: true } },
        ],
      });
      const http = TestBed.inject(HttpTestingController);
      const fixture = TestBed.createComponent(KvkPage);
      const user = { discord_id: '1', name: 'Nelly', avatar_url: '', ingame_name: 'Nelly', approved: true, terms_accepted: true, is_staff: false, is_superuser: false };
      const answers: Record<string, unknown> = {
        '/api/auth/me/': { login_enabled: true, user },
        '/api/kvk/': { ...STATE, reviewer },
        '/api/kvk/signups/': { signups: [{ ...SIGNUP, player: { id: 2, name: 'bob', ingame_name: 'Bob', avatar_url: '', discord_id: '2' } }] },
        '/api/commanders/marches/': COMMANDERS,
        '/api/armory/': ARMORY,
      };
      const requested: string[] = [];
      const settle = async () => {
        for (let round = 0; round < 5; round++) {
          fixture.detectChanges();
          TestBed.tick();
          for (const req of http.match(() => true)) {
            requested.push(req.request.url);
            req.flush(answers[req.request.url] ?? []);
          }
          await new Promise((resolve) => setTimeout(resolve));
        }
      };
      await settle();
      const el = fixture.nativeElement as HTMLElement;
      // the reviewers open the list
      el.querySelectorAll<HTMLButtonElement>('.kvk-tabs button')[1]?.click();
      await settle();
      return { el, requested };
    };

    const player = await open(false);
    expect(player.el.querySelector('.kvk-tabs')).toBeNull();
    expect(player.el.querySelector('app-kvk-signups')).toBeNull();
    expect(player.el.querySelector('.list__copy')).toBeNull();
    expect(player.requested).not.toContain('/api/kvk/signups/');

    const r4 = await open(true);
    expect(r4.el.querySelector('.list__copy button')?.textContent?.trim()).toBe('Kopírovať pre Discord');
  });

  it('an un-approved player waits for the approval: no form, no "Zrušiť prihlášku", no "Vyplniť z marchu"', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: Scroll, useValue: { scrolled: signal(false), reducedMotion: true } },
      ],
    });
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(KvkPage);
    const user = { discord_id: '1', name: 'Nelly', avatar_url: '', ingame_name: 'Nelly', approved: false, terms_accepted: true, is_staff: false, is_superuser: false };
    const answers: Record<string, unknown> = {
      '/api/auth/me/': { login_enabled: true, user },
      // the API keeps the sign-ups of an un-approved player to itself (signups: [])
      '/api/kvk/': { ...STATE, approved: false },
      '/api/commanders/marches/': COMMANDERS,
    };
    const requested: string[] = [];
    for (let round = 0; round < 5; round++) {
      fixture.detectChanges();
      TestBed.tick();
      for (const req of http.match(() => true)) {
        requested.push(req.request.url);
        req.flush(answers[req.request.url] ?? []);
      }
      await new Promise((resolve) => setTimeout(resolve));
    }
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('app-pending-approval')).not.toBeNull();
    expect(el.querySelector('app-kvk-form')).toBeNull();
    expect(el.querySelector('.withdraw')).toBeNull();
    expect(el.querySelector('.from-march')).toBeNull();
    expect(requested).not.toContain('/api/me/marches/');
  });
});
