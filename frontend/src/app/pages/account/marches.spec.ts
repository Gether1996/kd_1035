import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { ARMORY } from '../../core/armory-testing';
import { CommanderIndex } from '../../core/commander-index';
import { cs } from '../../core/i18n/cs';
import { sk } from '../../core/i18n/sk';
import { March } from '../../core/kvk-api';
import { PLAYERS_TEXTS } from '../players/texts';
import { UnsavedWork } from '../../core/unsaved';
import { Marches } from './marches';
import { PlayersAdmin } from '../players/players-admin';

const MARCH: March = { id: 1, position: 1, kind: '', primary: '', secondary: '' };
const COMMANDERS = [
  { name: 'Attila', icon: '/static/guides/commanders/attila.webp', pick: true },
  // a golden-key commander: only for the portrait of an old march, not offered
  { name: 'Cao Cao', icon: '/static/guides/commanders/cao-cao.webp', pick: false },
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

// the save chain (march, then each screenshot) continues in plain promises after each response
const settle = async (fixture: { whenStable(): Promise<unknown> }) => {
  await fixture.whenStable();
  await new Promise((resolve) => setTimeout(resolve));
  await fixture.whenStable();
};

const tick = async (fixture: { detectChanges(): void }) => {
  await new Promise((resolve) => setTimeout(resolve));
  fixture.detectChanges();
};

describe('Marches', () => {
  beforeEach(() => {
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
    HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
      this.removeAttribute('open');
      this.dispatchEvent(new Event('close'));
    };
  });

  it('saves a march with its type and commander, then goes on to its equipment and armaments', async () => {
    const http = setup();
    const fixture = TestBed.createComponent(Marches);
    fixture.detectChanges();
    http.expectOne('/api/me/marches/').flush({ marches: [], max: 7 });
    http.expectOne('/api/commanders/marches/').flush(COMMANDERS);
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.add-march')?.textContent).toContain('Pridať prvý march');

    el.querySelector<HTMLButtonElement>('.add-march')!.click();
    await fixture.whenStable();
    // nothing is sent before "Uložiť"; the next march waits
    expect(el.querySelector('.add-march')).toBeNull();
    expect(el.textContent).toContain('Ďalší march pridáš, keď tento uložíš.');
    const save = () => el.querySelector<HTMLButtonElement>('.march--editing .form__actions .pill-btn')!;
    expect(save().textContent?.trim()).toBe('Uložiť a naklikať výbavu');
    save().click();
    await fixture.whenStable();
    expect(el.textContent).toContain('Vyber typ marchu.');
    // the type comes first (Gether 13. 10. 2026): no commander before it
    expect(el.querySelector('.march--editing .tile')).toBeNull();
    expect(el.querySelector('.kind-first')?.textContent?.trim()).toBe('Najprv vyber typ marchu.');

    el.querySelectorAll<HTMLButtonElement>('.kind')[1].click();
    await fixture.whenStable();
    // a second click keeps the type
    el.querySelectorAll<HTMLButtonElement>('.kind')[1].click();
    await fixture.whenStable();
    expect(el.querySelectorAll('.kind')[1].getAttribute('aria-pressed')).toBe('true');
    expect(el.querySelector('.kind-first')).toBeNull();
    // only the type and the commanders: no screenshot, the bonuses are typed in the build editor
    expect(el.querySelector('.march--editing input[type="file"]')).toBeNull();
    expect(el.querySelector('.march--editing .stat-field')).toBeNull();
    el.querySelector<HTMLButtonElement>('.tile')!.click();
    await fixture.whenStable();
    const tiles = Array.from(el.querySelectorAll<HTMLButtonElement>('.picker-tile'));
    expect(tiles.map((t) => t.textContent?.trim())).toEqual(['Attila', 'Takeda Shingen']);
    tiles[0].click();
    await fixture.whenStable();
    // the commander is expertise by default; switched off it starts at 5111, every level 1–5
    const expertise = el.querySelector<HTMLInputElement>('.skills__expertise input')!;
    expect(expertise.checked).toBe(true);
    expect(el.querySelector('.skills__level')).toBeNull();
    expertise.click();
    await fixture.whenStable();
    const levels = () => Array.from(el.querySelectorAll<HTMLSelectElement>('.skills__level'));
    expect(levels().map((s) => s.value)).toEqual(['5', '1', '1', '1']);
    levels()[1].value = '3';
    levels()[1].dispatchEvent(new Event('change'));
    await fixture.whenStable();
    save().click();
    const req = http.expectOne((r) => r.method === 'POST' && r.url === '/api/me/marches/');
    expect(req.request.body).toEqual({ kind: 'cavalry', primary: 'Attila', secondary: '', primary_skills: '5311', secondary_skills: '5555' });
    req.flush({ ...MARCH, kind: 'cavalry', primary: 'Attila', attack: null, defense: null, health: null, damage: null, gold: 0, blue: 0, white: 0 });
    // the card loads the catalog of items and inscriptions
    await tick(fixture);
    http.expectOne('/api/armory/').flush(ARMORY);
    await settle(fixture);
    // the new march is a card, its editor opens right away
    expect(el.querySelector('.march--editing')).toBeNull();
    expect(el.querySelector('.mb__primary')?.textContent?.trim()).toBe('Attila');
    const dialog = el.querySelector('dialog.be')!;
    expect(dialog.hasAttribute('open')).toBe(true);
    dialog.querySelector<HTMLButtonElement>('.be__item')!.click();
    await settle(fixture);
    // ATK, DEF and HP are required: "Uložiť" shows the Armamenty tab with them marked
    const saveBuild = () => dialog.querySelector<HTMLButtonElement>('.be__actions .pill-btn')!;
    saveBuild().click();
    await settle(fixture);
    http.expectNone('/api/me/marches/1/');
    expect(dialog.textContent).toContain('Vyplň ATK, DEF a HP');
    const labels = Array.from(dialog.querySelectorAll('.be__stat-label'), (l) => l.textContent?.trim());
    expect(labels).toEqual(['Cav ATK', 'Cav DEF', 'Cav HP', 'All DMG']);
    const stat = (i: number, value: string) => {
      const input = dialog.querySelectorAll<HTMLInputElement>('.be__stat-input')[i];
      input.value = value;
      input.dispatchEvent(new Event('input'));
      return input;
    };
    expect(dialog.querySelectorAll('.be__stat-input[aria-invalid="true"]').length).toBe(3);
    // two digits and one decimal (Gether 12. 10. 2026): anything else is dropped as it is typed; All DMG may stay empty = 0
    expect(stat(0, 'x12,55%').value).toBe('12,5');
    expect(stat(0, '12.5').value).toBe('12,5');
    stat(1, '8');
    stat(2, '0');
    // over the cap (Gether 19. 10. 2026): red and said under the fields, but nothing stops saving
    const dmg = stat(3, '9');
    await settle(fixture);
    expect(dmg.getAttribute('aria-invalid')).toBe('true');
    const over = dialog.querySelector(`#${dmg.getAttribute('aria-describedby')}`)!;
    expect(over.textContent).toContain('Bonusy armamentov nad maximum: All DMG 9 % (max 8 %)');
    stat(3, '');
    await settle(fixture);
    expect(dmg.hasAttribute('aria-invalid')).toBe(false);
    expect(dialog.querySelector('.be__bonuses .field__error')).toBeNull();
    saveBuild().click();
    const build = http.expectOne((r) => r.method === 'PATCH' && r.url === '/api/me/marches/1/');
    expect(build.request.body).toEqual({
      // a new gold item starts at iconic I (Gether 13. 10. 2026); only the slots changed here
      gear_slots: { weapon: { item: 'sacred-dominion', crit: false, iconic: 1 } },
      attack: 12.5,
      defense: 8,
      health: 0,
      damage: 0,
    });
    build.flush({ ...MARCH, kind: 'cavalry', primary: 'Attila', gold: 0, blue: 0, white: 0, ...build.request.body, gear: build.request.body.gear_slots });
    await settle(fixture);
    expect(el.querySelector('app-march-build .gear__icon')?.getAttribute('src')).toBe('/static/guides/gear/sacred-dominion.webp');
    // no headings (as little text as possible) – the columns are named for screen readers; the full "Cav ATK" in the title
    expect(el.querySelector('.mb__label')).toBeNull();
    expect(Array.from(el.querySelectorAll('.mb__part'), (p) => p.getAttribute('aria-label'))).toEqual(['Výbava', 'Armamenty']);
    // compact: no bonuses of the equipment until "Detail" (Gether 13. 10. 2026)
    expect(el.querySelector('.mb__stats')).toBeNull();
    const detail = el.querySelector<HTMLButtonElement>('.mb__detail')!;
    expect([detail.textContent?.trim(), detail.getAttribute('aria-expanded')]).toEqual(['Detail', 'false']);
    detail.click();
    await settle(fixture);
    expect([detail.textContent?.trim(), detail.getAttribute('aria-expanded')]).toEqual(['Skryť detail', 'true']);
    expect(el.querySelector('app-march-build')?.classList).toContain('is-detail');
    // the armaments' own as bars, with a decimal comma, not twice
    const text = (e: Element | null) => e?.textContent?.trim();
    const bars = Array.from(el.querySelectorAll('.mb__part:last-child .bars li'), (s) => [text(s.querySelector('.bars__label')), text(s.querySelector('.bars__value'))]);
    expect(bars.map(([label]) => label).slice(0, 3)).toEqual(['Cav ATK', 'Cav DEF', 'Cav HP']);
    expect(bars[0][1]).toBe('+12,5%');
    expect(el.querySelector('.mb__part:last-child .mb__stats')).toBeNull();
    expect(el.querySelector('.march__build')?.textContent?.trim()).toBe('Upraviť výbavu');
    expect(el.querySelector('.add-march')?.textContent).toContain('Pridať druhý march');
    http.verify();
  });

  it('clicks the equipment and armaments of a march together and saves them', async () => {
    const BUILT = { ...MARCH, id: 3, kind: 'cavalry' as const, primary: 'Attila', secondary: 'Takeda Shingen', attack: 12, defense: 8, health: 6, gear: {}, formation: '', inscriptions: [] };
    const http = setup();
    const fixture = TestBed.createComponent(Marches);
    fixture.detectChanges();
    http.expectOne('/api/me/marches/').flush({ marches: [BUILT], max: 7, public: false });
    http.expectOne('/api/commanders/marches/').flush(COMMANDERS);
    await tick(fixture);
    await tick(fixture);
    http.expectOne('/api/armory/').flush(ARMORY);
    await tick(fixture);
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.mb__primary')?.textContent?.trim()).toBe('Attila');
    // an own march without equipment shows its empty slots as buttons – a tile opens the editor on its slot
    expect(el.querySelectorAll('app-march-build button.gear__tile').length).toBe(8);
    expect(el.querySelectorAll('app-march-build button.mb__missing').length).toBe(2);

    el.querySelector<HTMLButtonElement>('.march__build')!.click();
    await tick(fixture);
    const dialog = el.querySelector('dialog.be')!;
    expect(dialog.hasAttribute('open')).toBe(true);
    const tiles = () => [...dialog.querySelectorAll<HTMLButtonElement>('.gear__tile')];
    expect(tiles()[0].getAttribute('aria-pressed')).toBe('true');
    // only the weapons of the catalog
    const items = () => [...dialog.querySelectorAll<HTMLButtonElement>('.be__item')];
    expect(items().map((b) => b.textContent?.trim())).toEqual(['Sacred Dominion']);
    items()[0].click();
    await tick(fixture);
    // the slot stays chosen (crit and iconic right below, the focus on the item), the tile shows its icon
    expect(tiles()[0].getAttribute('aria-pressed')).toBe('true');
    expect(items()[0].getAttribute('aria-pressed')).toBe('true');
    expect(tiles()[0].querySelector('img')?.getAttribute('src')).toBe('/static/guides/gear/sacred-dominion.webp');
    // unsaved changes: Zrušiť, X and Esc ask first (the dialog stays open), "Pokračovať v úprave" keeps every change
    const cancel = dialog.querySelector<HTMLButtonElement>('.be__actions > .pill-btn--quiet')!;
    const question = () => dialog.querySelector('.be__discard [role="alert"]');
    const answer = (n: number) => dialog.querySelectorAll<HTMLButtonElement>('.be__discard button')[n];
    cancel.focus();
    cancel.click();
    await tick(fixture);
    expect(dialog.hasAttribute('open')).toBe(true);
    expect(question()?.textContent?.trim()).toBe('Máš neuložené zmeny výbavy. Zahodiť ich?');
    expect([answer(0), answer(1)].map((b) => b.textContent?.trim())).toEqual(['Zahodiť zmeny', 'Pokračovať v úprave']);
    // the focus on the harmless answer
    expect(document.activeElement).toBe(answer(1));
    answer(1).click();
    await tick(fixture);
    expect(question()).toBeNull();
    expect(items()[0].getAttribute('aria-pressed')).toBe('true');
    // back where the player was
    expect(document.activeElement).toBe(cancel);
    const esc = new Event('cancel', { cancelable: true });
    dialog.dispatchEvent(esc);
    await tick(fixture);
    expect(esc.defaultPrevented).toBe(true);
    expect(dialog.hasAttribute('open')).toBe(true);
    expect(question()).not.toBeNull();
    // closed without a cancel (Chrome's second Esc, the Android back gesture): open again, nothing lost, still asking
    dialog.removeAttribute('open');
    dialog.dispatchEvent(new Event('close'));
    await tick(fixture);
    expect(dialog.hasAttribute('open')).toBe(true);
    expect(question()).not.toBeNull();
    expect(items()[0].getAttribute('aria-pressed')).toBe('true');
    // the tab asks before a reload too
    const unload = () => {
      const event = new Event('beforeunload', { cancelable: true });
      dispatchEvent(event);
      return event.defaultPrevented;
    };
    expect(unload()).toBe(true);
    // "Zahodiť zmeny" leaves the march as it was, the focus back on the button that opened the editor
    answer(0).click();
    await tick(fixture);
    expect(dialog.hasAttribute('open')).toBe(false);
    expect(document.activeElement).toBe(el.querySelector('.march__build'));
    expect(unload()).toBe(false);
    expect(el.querySelector('app-march-build .gear__icon')).toBeNull();
    el.querySelector<HTMLButtonElement>('.march__build')!.click();
    await tick(fixture);
    expect(tiles()[0].querySelector('img')).toBeNull();
    items()[0].click();
    await tick(fixture);
    dialog.querySelector<HTMLInputElement>('.be__crit input')!.click();
    await tick(fixture);
    [...dialog.querySelectorAll<HTMLButtonElement>('.be__iconic button')].find((b) => b.textContent?.trim() === 'III')!.click();
    await tick(fixture);
    // Cav ATK of the crit
    expect(dialog.querySelector('.be__stats')?.textContent).toContain('32,5%');

    dialog.querySelectorAll<HTMLButtonElement>('.be__tabs button')[1].click();
    await tick(fixture);
    // like the game's Armament screen (Gether 1. 11. 2026): scroll and instrument above, emblem and flag below, the
    // formation in the middle – a tap opens one below
    const slots = () => [...dialog.querySelectorAll<HTMLButtonElement>('.be__wheel .be__slot')];
    const slot = (piece: string) => dialog.querySelector<HTMLButtonElement>(`.be__slot--${piece}`)!;
    const text = (node: Element | null | undefined) => node?.textContent?.replace(/\s+/g, ' ').trim();
    const formations = () => [...dialog.querySelectorAll<HTMLButtonElement>('.be__formation')];
    const inscriptions = () => [...dialog.querySelectorAll<HTMLButtonElement>('button.insc')];
    const names = () => inscriptions().map(text);
    expect(slots().map((s) => text(s.querySelector('.be__slot-name')))).toEqual([
      'Scroll 0/2',
      'Instrument 0/2',
      'Emblem 0/2',
      'Flag 0/2',
      'Formácia',
    ]);
    // no formation yet: it is open first
    expect(slot('formation').getAttribute('aria-pressed')).toBe('true');
    expect(inscriptions()).toEqual([]);
    // an armament without a formation: only the common ones
    slot('emblem').click();
    await tick(fixture);
    expect(names()).toEqual(['Enduring', 'Watchmen']);
    // a formation picked: on to its first armament not full, the scroll
    slot('formation').click();
    await tick(fixture);
    // a double tap does not pick the inscription that came under the finger
    const tap = (button: Element) => button.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, clientX: 40, clientY: 40 }));
    tap(formations()[0]);
    await tick(fixture);
    tap(inscriptions()[0]);
    await tick(fixture);
    expect(inscriptions()[0].getAttribute('aria-pressed')).toBe('false');
    expect(slot('scroll').getAttribute('aria-pressed')).toBe('true');
    expect(text(slot('formation').querySelector('.be__slot-name'))).toBe('Delta');
    expect(names()).toEqual(['Thrasher']);
    // two of each armament at most: the third emblem one is blocked
    slot('emblem').click();
    await tick(fixture);
    expect(names()).toEqual(['Relentless', 'Enduring', 'Watchmen']);
    inscriptions()[0].click();
    inscriptions()[1].click();
    await tick(fixture);
    expect(text(slot('emblem').querySelector('.be__piece-count'))).toBe('2/2');
    // the chosen ones under their armament, gold first
    expect([...slot('emblem').querySelectorAll('.be__slot-insc')].map(text)).toEqual(['Relentless', 'Enduring']);
    expect(inscriptions()[2].getAttribute('aria-disabled')).toBe('true');
    inscriptions()[2].click();
    await tick(fixture);
    expect(inscriptions()[2].getAttribute('aria-pressed')).toBe('false');
    // picking keeps the armament open
    expect(slot('emblem').getAttribute('aria-pressed')).toBe('true');
    inscriptions()[0].click();
    inscriptions()[1].click();
    slot('instrument').click();
    await tick(fixture);
    inscriptions()[0].click();
    slot('scroll').click();
    await tick(fixture);
    inscriptions()[0].click();
    await tick(fixture);
    // gold where something is chosen (the formation picked)
    expect(slots().map((s) => s.classList.contains('is-some') || s.classList.contains('is-full'))).toEqual([true, true, false, false, true]);
    // the chosen formation tapped again: nothing is lost, on to an armament not full yet
    slot('formation').click();
    await tick(fixture);
    formations()[0].click();
    await tick(fixture);
    expect(text(slot('formation').querySelector('.be__slot-name'))).toBe('Delta');
    expect(text(slot('instrument').querySelector('.be__piece-count'))).toBe('1/2');
    // another formation: its own inscriptions instead, the common one stays
    slot('formation').click();
    await tick(fixture);
    formations()[1].click();
    await tick(fixture);
    expect(slot('scroll').getAttribute('aria-pressed')).toBe('true');
    expect(text(slot('instrument').querySelector('.be__slot-insc'))).toBe('Patronage');
    expect(slot('scroll').querySelector('.be__slot-insc')).toBeNull();
    // one gold or blue of each armament (Gether 3. 11. 2026): another gold takes the place of the first one
    expect(text(dialog.querySelector('.be__arm-panel .field__hint'))).toBe('Najviac jedna zlatá alebo modrá, ďalšia len biela.');
    inscriptions().find((b) => text(b) === 'Dominate')!.click();
    await tick(fixture);
    inscriptions().find((b) => text(b) === 'Toppler')!.click();
    await tick(fixture);
    expect([...slot('scroll').querySelectorAll('.be__slot-insc')].map(text)).toEqual(['Toppler']);
    expect(inscriptions().find((b) => text(b) === 'Dominate')!.getAttribute('aria-pressed')).toBe('false');

    dialog.querySelector<HTMLButtonElement>('.be__actions .pill-btn')!.click();
    const saved = http.expectOne((r) => r.method === 'PATCH' && r.url === '/api/me/marches/3/');
    expect(saved.request.method).toBe('PATCH');
    expect(saved.request.body).toEqual({
      gear_slots: { weapon: { item: 'sacred-dominion', crit: true, iconic: 3 } },
      formation: 'pincer',
      inscriptions: ['u-instrument-patronage', 'pincer-scroll-toppler'],
      damage: 0,
    });
    saved.flush({ ...BUILT, ...saved.request.body, gear: saved.request.body.gear_slots });
    await tick(fixture);
    await tick(fixture);
    // saved: closed without asking, the tab no longer asks before a reload
    expect(dialog.hasAttribute('open')).toBe(false);
    expect(unload()).toBe(false);
    // the card shows the build
    // the formation as its icon only, the inscriptions armament by armament, each with its armament's icon
    expect(el.querySelector('.mb__formation img')?.getAttribute('alt')).toBe('Pincer');
    expect([...el.querySelectorAll('.mb__inscs .insc')].map((i) => i.textContent?.replace(/\s+/g, ' ').trim())).toEqual([
      'Scroll: Toppler',
      'Instrument: Patronage',
    ]);
    expect([...el.querySelectorAll('.mb__inscs .insc__piece use')].map((u) => u.getAttribute('href')?.split('#')[1])).toEqual([
      'scroll-text',
      'horn',
    ]);
    expect(el.querySelector('app-march-build .gear__iconic')?.textContent).toBe('III');
    // the crit badge red as in the game, whatever colour the troop tags have (Gether 11. 11. 2026)
    expect(el.querySelector('app-march-build .gear__crit')?.getAttribute('src')).toMatch(/^\/static\/guides\/crit\/[a-z]+\.webp$/);
    // nothing empty any more: no red link, no hint
    expect(el.querySelector('app-march-build button.mb__missing')).toBeNull();
    expect(el.querySelector('.march-hint--alert')).toBeNull();
    http.verify();
  });

  it('an untouched editor closes on Esc at once, also for a march without bonuses or with a build from the server', async () => {
    const http = setup();
    const fixture = TestBed.createComponent(Marches);
    fixture.detectChanges();
    const marches: March[] = [
      // nothing filled in: no bonuses, no build
      { ...MARCH, id: 1, position: 1, kind: 'cavalry', primary: 'Attila' },
      // keys in another order, All DMG empty, an inscription the catalog no longer knows
      {
        ...MARCH,
        id: 2,
        position: 2,
        kind: 'cavalry',
        primary: 'Attila',
        attack: 1,
        defense: 2,
        health: 3,
        damage: null,
        gear: { weapon: { iconic: 2, crit: true, item: 'sacred-dominion' } },
        formation: 'pincer',
        inscriptions: ['u-instrument-patronage', 'gone-from-the-catalog', 'pincer-scroll-toppler'],
      },
    ];
    http.expectOne('/api/me/marches/').flush({ marches, max: 10, public: false });
    http.expectOne('/api/commanders/marches/').flush(COMMANDERS);
    await tick(fixture);
    http.expectOne('/api/armory/').flush(ARMORY);
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const dialog = el.querySelector('dialog.be')!;
    for (const id of [1, 2]) {
      el.querySelector<HTMLButtonElement>(`[data-march="${id}"] .march__build`)!.click();
      await tick(fixture);
      expect(dialog.hasAttribute('open')).toBe(true);
      const esc = new Event('cancel', { cancelable: true });
      dialog.dispatchEvent(esc);
      await tick(fixture);
      expect(dialog.hasAttribute('open')).toBe(false);
      expect(dialog.querySelector('.be__discard')).toBeNull();
    }
    http.verify();
  });

  it('the focus goes with the pencil into the form and back', async () => {
    const http = setup();
    const fixture = TestBed.createComponent(Marches);
    fixture.detectChanges();
    http.expectOne('/api/me/marches/').flush({ marches: [MARCH, { ...MARCH, id: 5, position: 2 }], max: 7 });
    http.expectOne('/api/commanders/marches/').flush(COMMANDERS);
    await tick(fixture);
    http.expectOne('/api/armory/').flush(ARMORY);
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    document.body.appendChild(el);
    const pencil = () => el.querySelector<HTMLElement>('[data-march="5"] .march__edit')!;
    pencil().focus();
    pencil().click();
    await tick(fixture);
    expect(document.activeElement?.classList.contains('march__title')).toBe(true);
    // leaving the page asks only once something is changed in the form
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    const work = TestBed.inject(UnsavedWork);
    expect(work.canLeave()).toBe(true);
    fixture.componentInstance['update']({ ...fixture.componentInstance['draft']()!, primary: 'Attila' });
    await tick(fixture);
    expect(work.canLeave()).toBe(false);
    confirm.mockRestore();
    el.querySelector<HTMLElement>('.march--editing .form__actions .pill-btn--quiet')!.click();
    await tick(fixture);
    expect(document.activeElement).toBe(pencil());
    el.remove();
  });

  it('stops at seven and removes a march from its editor only on the second click', async () => {
    const http = setup();
    const fixture = TestBed.createComponent(Marches);
    fixture.detectChanges();
    const seven = Array.from({ length: 7 }, (_, i) => ({ ...MARCH, id: i + 1, position: i + 1 }));
    // the second one has its formation, only the bonuses are missing
    seven[1] = { ...seven[1], formation: 'pincer', gear_problem: ['gear', 'armaments'] } as (typeof seven)[number];
    http.expectOne('/api/me/marches/').flush({ marches: seven, max: 7 });
    http.expectOne('/api/commanders/marches/').flush(COMMANDERS);
    await tick(fixture);
    http.expectOne('/api/armory/').flush(ARMORY);
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.add-march')).toBeNull();
    // empty equipment, empty armaments or missing bonuses: red links, each opens the editor on its tab
    expect(el.textContent).toContain('Neúplné marche: 7');
    // … and said once: no red sentence to look for
    expect(el.querySelector('.march-fix')).toBeNull();
    const links = (card: number) => [...el.querySelectorAll('app-march-build')[card].querySelectorAll<HTMLButtonElement>('button.mb__missing')];
    expect(links(0).map((b) => b.textContent?.trim())).toEqual(['Doplň výbavu', 'Doplň armamenty']);
    expect(links(1).map((b) => b.textContent?.trim())).toEqual(['Doplň výbavu', 'Doplň bonusy armamentov']);
    const pressedTab = () => el.querySelector('dialog.be .be__tabs button[aria-pressed="true"]');
    const closeEditor = async () => {
      el.querySelector<HTMLButtonElement>('dialog.be .be__actions .pill-btn--quiet')!.click();
      await tick(fixture);
    };
    links(0)[1].click();
    await tick(fixture);
    expect(pressedTab()?.textContent).toContain('Armamenty');
    // both tabs red while empty
    expect([...el.querySelectorAll('dialog.be .be__tab.is-empty')].length).toBe(2);
    await closeEditor();
    links(0)[0].click();
    await tick(fixture);
    expect(pressedTab()?.textContent).toContain('Výbava');
    await closeEditor();
    links(1)[1].click();
    await tick(fixture);
    expect(pressedTab()?.textContent).toContain('Armamenty');
    // the formation is there: only the Výbava tab is red
    const red = [...el.querySelectorAll('dialog.be .be__tab.is-empty')];
    expect(red.length).toBe(1);
    expect(red[0].textContent).toContain('Výbava');
    await closeEditor();

    // removing is in the editor of the march
    el.querySelector<HTMLButtonElement>('.march__edit')!.click();
    await fixture.whenStable();
    const remove = () => el.querySelector<HTMLButtonElement>('.march__remove')!;
    remove().click();
    await fixture.whenStable();
    http.expectNone('/api/me/marches/1/');
    remove().click();
    http.expectOne((r) => r.method === 'DELETE' && r.url === '/api/me/marches/1/').flush(null, { status: 204, statusText: '' });
    await settle(fixture);
    expect(Array.from(el.querySelectorAll('.mb__num'), (t) => t.textContent?.trim())).toEqual([
      '1.',
      '2.',
      '3.',
      '4.',
      '5.',
      '6.',
    ]);
    expect(el.querySelector('.add-march')?.textContent).toContain('siedmy');
    http.verify();
  });

  it('sends only what was changed: the rest may be newer from another tab', async () => {
    const http = setup();
    const fixture = TestBed.createComponent(Marches);
    fixture.detectChanges();
    const march: March = { ...MARCH, kind: 'cavalry', primary: 'Attila', primary_skills: '5511' };
    http.expectOne('/api/me/marches/').flush({ marches: [march], max: 10, public: false });
    http.expectOne('/api/commanders/marches/').flush(COMMANDERS);
    await tick(fixture);
    http.expectOne('/api/armory/').flush(ARMORY);
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const page = fixture.componentInstance;
    const press = async (selector: string) => {
      el.querySelector<HTMLButtonElement>(selector)!.click();
      await tick(fixture);
    };
    const send = async () => {
      await press('.march--editing .form__actions .pill-btn');
      return http.expectOne((r) => r.method === 'PATCH');
    };
    await press('.march__edit');
    page['update']({ ...page['draft']()!, secondary: 'Takeda Shingen' });
    const lost = await send();
    expect(Object.keys(lost.request.body)).toEqual(['secondary', 'secondary_skills']);
    // refused: nothing was saved, the same again
    lost.flush('no', { status: 429, statusText: 'Too Many Requests' });
    await settle(fixture);
    const same = await send();
    expect(Object.keys(same.request.body)).toEqual(['secondary', 'secondary_skills']);
    // no answer: the server may have it or not, so all of it goes
    same.error(new ProgressEvent('error'));
    await settle(fixture);
    const again = await send();
    expect(Object.keys(again.request.body)).toHaveLength(5);
    again.flush({ ...march, ...again.request.body });
    await settle(fixture);
    http.verify();
  });

  describe('an answer that comes late', () => {
    const open = async () => {
      const http = setup();
      const fixture = TestBed.createComponent(Marches);
      fixture.detectChanges();
      const full = { kind: 'cavalry' as const, primary: 'Attila', attack: 1, defense: 2, health: 3, damage: 0 };
      const marches: March[] = [1, 2].map((id) => ({ ...MARCH, id, position: id, ...full }));
      http.expectOne('/api/me/marches/').flush({ marches, max: 10, public: false });
      http.expectOne('/api/commanders/marches/').flush(COMMANDERS);
      await tick(fixture);
      http.expectOne('/api/armory/').flush(ARMORY);
      await settle(fixture);
      const el = fixture.nativeElement as HTMLElement;
      const click = async (selector: string) => {
        el.querySelector<HTMLButtonElement>(selector)!.click();
        await tick(fixture);
      };
      return { http, fixture, el, marches, click };
    };

    it('does not close the equipment of another march nor take its changes for saved', async () => {
      const { http, fixture, el, marches, click } = await open();
      const dialog = el.querySelector('dialog.be')!;
      const attack = async (value: string) => {
        await click('.be__tabs button:last-child');
        const field = dialog.querySelector<HTMLInputElement>('.be__stats input, input[inputmode="decimal"]')!;
        field.value = value;
        field.dispatchEvent(new Event('input'));
        await tick(fixture);
      };
      await click('[data-march="1"] .march__build');
      await attack('9');
      await click('.be__actions .pill-btn');
      const save = http.expectOne((r) => r.method === 'PATCH' && r.url === '/api/me/marches/1/');
      await click('.be .modal__close');
      await click('.be__discard .danger');
      expect(dialog.hasAttribute('open')).toBe(false);

      await click('[data-march="2"] .march__build');
      await attack('7');
      save.flush({ ...marches[0], attack: 9 });
      await settle(fixture);
      await tick(fixture);
      expect(dialog.hasAttribute('open')).toBe(true);
      // still unsaved: closing asks
      await click('.be .modal__close');
      expect(dialog.querySelector('.be__discard')).not.toBeNull();
      http.verify();
    });

    it('does not close the form of another march', async () => {
      const { http, fixture, el, marches, click } = await open();
      await click('[data-march="1"] .march__edit');
      fixture.componentInstance['update']({ ...fixture.componentInstance['draft']()!, secondary: 'Takeda Shingen' });
      await click('.march--editing .form__actions .pill-btn');
      const save = http.expectOne((r) => r.method === 'PATCH' && r.url === '/api/me/marches/1/');
      await click('.march--editing .form__actions .pill-btn--quiet');
      await click('[data-march="2"] .march__edit');
      save.flush(marches[0]);
      await settle(fixture);
      await tick(fixture);
      expect(el.querySelector('.march--editing .march__title')?.textContent).toContain('2');
      http.verify();
    });

    it('a new march whose answer got lost is found, not added twice', async () => {
      const { http, fixture, el, click } = await open();
      await click('.add-march');
      const page = fixture.componentInstance;
      page['update']({ kind: 'cavalry', primary: 'Attila', secondary: '', skills: { primary: '5555', secondary: '' } } as never);
      await tick(fixture);
      await click('.march--editing .form__actions .pill-btn');
      const post = http.expectOne((r) => r.method === 'POST');
      const saved = { ...MARCH, ...post.request.body, id: 9, position: 9 };
      post.error(new ProgressEvent('error'));
      await tick(fixture);
      http.expectOne((r) => r.method === 'GET' && r.url === '/api/me/marches/').flush({ marches: [...page['marches'](), saved], max: 9 });
      await settle(fixture);
      await tick(fixture);
      expect(el.querySelector('[data-march="9"]')).toBeTruthy();
      expect(el.querySelector('.march--editing')).toBeNull();
      expect(http.match((r) => r.method === 'POST').length).toBe(0);
    });

    it('a failed save says so in the form', async () => {
      const { http, fixture, el, click } = await open();
      await click('[data-march="1"] .march__edit');
      fixture.componentInstance['update']({ ...fixture.componentInstance['draft']()!, secondary: 'Takeda Shingen' });
      await click('.march--editing .form__actions .pill-btn');
      http.expectOne((r) => r.method === 'PATCH').flush('x', { status: 500, statusText: 'Server Error' });
      await settle(fixture);
      await tick(fixture);
      expect(el.querySelector('.march--editing .form__state')?.textContent).toContain('Nepodarilo sa uložiť');
      http.verify();
    });
  });

  describe('the list asked for again on coming back', () => {
    const open = async () => {
      const http = setup();
      const fixture = TestBed.createComponent(Marches);
      fixture.detectChanges();
      const full = { kind: 'cavalry' as const, primary: 'Attila', attack: 1, defense: 2, health: 3, damage: 0 };
      const marches: March[] = [1, 2].map((id) => ({ ...MARCH, id, position: id, ...full }));
      http.expectOne('/api/me/marches/').flush({ marches, max: 3, public: true });
      http.expectOne('/api/commanders/marches/').flush(COMMANDERS);
      await tick(fixture);
      http.expectOne('/api/armory/').flush(ARMORY);
      await settle(fixture);
      const later = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 60_000);
      window.dispatchEvent(new Event('focus'));
      later.mockRestore();
      await tick(fixture);
      const el = fixture.nativeElement as HTMLElement;
      const click = async (selector: string) => {
        el.querySelector<HTMLButtonElement>(selector)!.click();
        await tick(fixture);
      };
      const list = () => http.expectOne((r) => r.method === 'GET' && r.url === '/api/me/marches/');
      const attack = () => el.querySelector<HTMLInputElement>('dialog.be input[inputmode="decimal"]')!;
      return { http, fixture, el, marches, click, list, attack };
    };

    it('does not put back what was changed meanwhile', async () => {
      const { http, fixture, el, marches, click, list } = await open();
      const old = list();
      await click('.visibility button:first-child');
      http.expectOne((r) => r.method === 'PATCH').flush({ public: false });
      await tick(fixture);
      await tick(fixture);
      old.flush({ marches, max: 3, public: true });
      await tick(fixture);
      expect(el.querySelector('.visibility button:first-child')?.getAttribute('aria-pressed')).toBe('true');
      // asked once more instead
      list().flush({ marches: marches.slice(0, 1), max: 3, public: false });
      await tick(fixture);
      expect(el.querySelectorAll('[data-march]')).toHaveLength(1);
      http.verify();
    });

    it('the switch ends at what was saved, also when an older list comes in between', async () => {
      const { http, fixture, el, marches, click, list } = await open();
      const old = list();
      await click('.visibility button:first-child');
      const patch = http.expectOne((r) => r.method === 'PATCH');
      old.flush({ marches, max: 3, public: true });
      await tick(fixture);
      list().flush({ marches, max: 3, public: true }); // answered before the PATCH
      await tick(fixture);
      patch.flush({ public: false });
      await tick(fixture);
      await tick(fixture);
      expect(el.querySelector('.visibility button:first-child')?.getAttribute('aria-pressed')).toBe('true');
    });

    it('closes the form of a march that is not there any more', async () => {
      const { http, fixture, el, marches, click, list } = await open();
      const answer = list();
      await click('[data-march="1"] .march__edit');
      answer.flush({ marches: [marches[1]], max: 3, public: true });
      await tick(fixture);
      expect(el.querySelector('.march--editing')).toBeNull();
      expect(el.querySelector('.add-march')).not.toBeNull();
      expect(el.textContent).toContain(sk.marches.gone);
      http.verify();
    });

    it('gives the open, untouched equipment what another device saved', async () => {
      const { http, fixture, marches, click, list, attack } = await open();
      const answer = list();
      await click('[data-march="1"] .march__build');
      await click('.be__tabs button:last-child');
      expect(attack().value).toBe('1');
      answer.flush({ marches: [{ ...marches[0], attack: 9 }, marches[1]], max: 3, public: true });
      await tick(fixture);
      expect(attack().value).toBe('9');
      http.verify();
    });

    it('closes the untouched equipment of a march removed on another device', async () => {
      const { http, fixture, el, marches, click, list } = await open();
      const answer = list();
      await click('[data-march="1"] .march__build');
      answer.flush({ marches: [marches[1]], max: 3, public: true });
      await tick(fixture);
      expect(el.querySelector('dialog.be')!.hasAttribute('open')).toBe(false);
      expect(el.textContent).toContain(sk.marches.gone);
      http.verify();
    });

    it('saves only what was changed here, the rest of the build may be newer on the server', async () => {
      const { http, fixture, marches, click, list, attack } = await open();
      list().flush({ marches, max: 3, public: true });
      await tick(fixture);
      await click('[data-march="1"] .march__build');
      await click('.be__tabs button:last-child');
      attack().value = '5';
      attack().dispatchEvent(new Event('input'));
      await tick(fixture);
      await click('.be__actions .pill-btn');
      const save = http.expectOne((r) => r.method === 'PATCH');
      expect(save.request.body).toEqual({ attack: 5 });
      save.flush({ ...marches[0], attack: 5 });
      await tick(fixture);
      http.verify();
    });

    it('coming back with an untouched equipment open asks for the newest one', async () => {
      const { http, fixture, marches, click, list, attack } = await open();
      list().flush({ marches, max: 3, public: true });
      await tick(fixture);
      await click('[data-march="1"] .march__build');
      await click('.be__tabs button:last-child');
      const later = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 180_000);
      window.dispatchEvent(new Event('focus'));
      later.mockRestore();
      await tick(fixture);
      list().flush({ marches: [{ ...marches[0], attack: 9 }, marches[1]], max: 3, public: true });
      await tick(fixture);
      expect(attack().value).toBe('9');
      http.verify();
    });

    it('keeps what is being changed, asks before leaving the page with it', async () => {
      const { http, fixture, marches, click, list, attack } = await open();
      const answer = list();
      await click('[data-march="1"] .march__build');
      await click('.be__tabs button:last-child');
      attack().value = '5';
      attack().dispatchEvent(new Event('input'));
      answer.flush({ marches: [{ ...marches[0], attack: 9 }, marches[1]], max: 3, public: true });
      await tick(fixture);
      expect(attack().value).toBe('5');
      const ask = vi.spyOn(window, 'confirm').mockReturnValue(false);
      expect(TestBed.inject(UnsavedWork).canLeave()).toBe(false);
      expect(ask).toHaveBeenCalledOnce();
      ask.mockRestore();
      http.verify();
    });

    it('closes the equipment of a march removed on another device', async () => {
      const { http, fixture, el, marches, click, list, attack } = await open();
      list().flush({ marches, max: 3, public: true });
      await tick(fixture);
      await click('[data-march="1"] .march__build');
      await click('.be__tabs button:last-child');
      attack().value = '5';
      attack().dispatchEvent(new Event('input'));
      await tick(fixture);
      await click('.be__actions .pill-btn');
      http.expectOne((r) => r.method === 'PATCH').flush({}, { status: 404, statusText: 'Not Found' });
      await tick(fixture);
      await tick(fixture);
      expect(el.querySelector('dialog.be')!.hasAttribute('open')).toBe(false);
      list().flush({ marches: [marches[1]], max: 3, public: true });
      await tick(fixture);
      expect(el.querySelectorAll('[data-march]')).toHaveLength(1);
      expect(el.textContent).toContain(sk.marches.gone);
      // the card with the button is gone, the focus is not
      expect(document.activeElement).toBe(el.querySelector('.add-march'));
      http.verify();
    });
  });

  it('"Odstrániť" clicked once is forgotten when the march is saved or the form changed', async () => {
    const http = setup();
    const fixture = TestBed.createComponent(Marches);
    fixture.detectChanges();
    const march: March = { ...MARCH, kind: 'cavalry', primary: 'Attila' };
    http.expectOne('/api/me/marches/').flush({ marches: [march], max: 10, public: false });
    http.expectOne('/api/commanders/marches/').flush(COMMANDERS);
    await tick(fixture);
    http.expectOne('/api/armory/').flush(ARMORY);
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const click = async (selector: string) => {
      el.querySelector<HTMLButtonElement>(selector)!.click();
      await tick(fixture);
    };
    await click('.march__edit');
    await click('.march__remove');
    expect(el.querySelector('.march__remove')?.textContent).toContain('Naozaj');
    // nothing changed: nothing to send, the form just closes
    await click('.march--editing .form__actions .pill-btn');
    http.expectNone((r) => r.method === 'PATCH');
    await settle(fixture);
    await tick(fixture);
    await click('.march__edit');
    expect(el.querySelector('.march__remove')?.textContent).not.toContain('Naozaj');
    http.verify();
  });

  it('moves a march up and down, keeps the focus on the arrow and goes back when saving fails', async () => {
    const counting = { count: 5, kinds: ['infantry', 'cavalry', 'archer', 'leadership', 'engineering'] };
    const three = [1, 2, 3].map((id) => ({ ...MARCH, id, position: id, kind: 'cavalry' as const, primary: 'Attila' }));
    const http = setup();
    const fixture = TestBed.createComponent(Marches);
    fixture.detectChanges();
    http.expectOne('/api/me/marches/').flush({ marches: three, max: 10, public: false, counting });
    http.expectOne('/api/commanders/marches/').flush(COMMANDERS);
    await tick(fixture);
    http.expectOne('/api/armory/').flush(ARMORY);
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    // the evaluation counts the five strongest
    expect(el.querySelector('.march-order')?.textContent?.trim()).toBe(
      'Do vyhodnocovania KvK sa počíta 5 najsilnejších marchov typu pechota, jazda, lukostrelci, mix (leadership) a siege. March s párom, ktorý sa nehodnotí, sa nepočíta.',
    );
    const card = (id: number) => el.querySelector(`[data-march="${id}"]`)!;
    const ids = () => Array.from(el.querySelectorAll('app-march-build'), (c) => Number(c.getAttribute('data-march')));
    const labels = (id: number) => Array.from(card(id).querySelectorAll('.march__up, .march__down'), (b) => b.getAttribute('aria-label'));
    // the first has no "up", the last no "down"
    expect(labels(1)).toEqual(['Posunúť 1. march nižšie']);
    expect(labels(2)).toEqual(['Posunúť 2. march vyššie', 'Posunúť 2. march nižšie']);
    expect(labels(3)).toEqual(['Posunúť 3. march vyššie']);

    card(1).querySelector<HTMLButtonElement>('.march__down')!.focus();
    card(1).querySelector<HTMLButtonElement>('.march__down')!.click();
    await tick(fixture);
    // at once, before the server answers
    expect(ids()).toEqual([2, 1, 3]);
    expect(document.activeElement).toBe(card(1).querySelector('.march__down'));
    // tapped again meanwhile: moved at once, sent after the first answer
    card(1).querySelector<HTMLButtonElement>('.march__down')!.click();
    await tick(fixture);
    expect(ids()).toEqual([2, 3, 1]);
    card(1).querySelector<HTMLButtonElement>('.march__up')!.click();
    card(3).querySelector<HTMLButtonElement>('.march__down')!.click();
    await tick(fixture);
    expect(ids()).toEqual([2, 1, 3]);
    card(3).querySelector<HTMLButtonElement>('.march__up')!.click();
    card(3).querySelector<HTMLButtonElement>('.march__up')!.click();
    await tick(fixture);
    expect(ids()).toEqual([3, 2, 1]);
    http.expectOne((r) => r.method === 'PUT').flush({ marches: [three[1], three[0], three[2]], max: 10, public: false, counting });
    await tick(fixture);
    expect(ids()).toEqual([3, 2, 1]);
    const second = http.expectOne((r) => r.method === 'PUT');
    expect(second.request.body).toEqual({ ids: [3, 2, 1] });
    second.flush({ marches: three, max: 10, public: false, counting });
    await settle(fixture);
    card(1).querySelector<HTMLButtonElement>('.march__down')!.focus();
    card(1).querySelector<HTMLButtonElement>('.march__down')!.click();
    await tick(fixture);
    const req = http.expectOne((r) => r.method === 'PUT' && r.url === '/api/me/marches/order/');
    expect(req.request.body).toEqual({ ids: [2, 1, 3] });
    const moved = [three[1], three[0], three[2]].map((m, i) => ({ ...m, position: i + 1 }));
    req.flush({ marches: moved, max: 10, public: false, counting });
    await settle(fixture);
    expect(Array.from(el.querySelectorAll('.mb__num'), (n) => n.textContent?.trim())).toEqual(['1.', '2.', '3.']);
    expect(labels(1)).toEqual(['Posunúť 2. march vyššie', 'Posunúť 2. march nižšie']);

    // up to the first place: no "up" any more, the focus goes to its "down"
    card(1).querySelector<HTMLButtonElement>('.march__up')!.focus();
    card(1).querySelector<HTMLButtonElement>('.march__up')!.click();
    await tick(fixture);
    expect(ids()).toEqual([1, 2, 3]);
    expect(document.activeElement).toBe(card(1).querySelector('.march__down'));
    http.expectOne((r) => r.method === 'PUT').flush('x', { status: 500, statusText: 'Server Error' });
    await settle(fixture);
    // the order the server has, the "up" back and focused
    expect(ids()).toEqual([2, 1, 3]);
    expect(document.activeElement).toBe(card(1).querySelector('.march__up'));
    expect(el.querySelector('.form__state.is-error')?.textContent).toContain('Nepodarilo sa uložiť');

    // not while a march is being edited
    el.querySelector<HTMLButtonElement>('.march__edit')!.click();
    await fixture.whenStable();
    el.querySelector<HTMLButtonElement>('.march__down')!.click();
    await settle(fixture);
    http.expectNone((r) => r.method === 'PUT');
    expect(ids()).toEqual([1, 3]);
    http.verify();
  });

  it('says which marches the evaluation counts: the strongest ones', async () => {
    const http = setup();
    const fixture = TestBed.createComponent(Marches);
    fixture.detectChanges();
    http.expectOne('/api/me/marches/').flush({ marches: [], max: 10, public: false, counting: { count: 1, kinds: ['cavalry'] } });
    http.expectOne('/api/commanders/marches/').flush(COMMANDERS);
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('.march-order')?.textContent).toContain('sa počíta najsilnejší march typu jazda.');
    http.verify();

    TestBed.resetTestingModule();
    const again = setup();
    const five = TestBed.createComponent(Marches);
    five.detectChanges();
    again.expectOne('/api/me/marches/').flush({ marches: [], max: 10, public: false, counting: { count: 5, kinds: ['cavalry', 'archer'] } });
    again.expectOne('/api/commanders/marches/').flush(COMMANDERS);
    await settle(five);
    expect((five.nativeElement as HTMLElement).querySelector('.march-order')?.textContent).toContain('5 najsilnejších marchov typu jazda a lukostrelci');
    again.verify();
  });

  it('says how many marches the evaluation does not like and takes the player to the first one', async () => {
    const scrolled = vi.fn();
    Element.prototype.scrollIntoView = scrolled;
    const http = setup();
    const fixture = TestBed.createComponent(Marches);
    fixture.detectChanges();
    const marches: March[] = [
      { ...MARCH, id: 1, position: 1, kind: 'cavalry', primary: 'Attila', secondary: 'Takeda Shingen' },
      { ...MARCH, id: 2, position: 2, kind: 'cavalry', primary: 'Attila', secondary: '', pair_problem: 'solo' },
      { ...MARCH, id: 3, position: 3, kind: 'cavalry', primary: 'Attila', secondary: 'Cao Cao', formation_problem: ['Wedge'] },
      // an armament bonus over its cap (Gether 19. 10. 2026)
      { ...MARCH, id: 4, position: 4, kind: 'garrison', primary: 'Attila', damage: 24, health: 14.5, stats_problem: ['health', 'damage'] },
    ];
    http.expectOne('/api/me/marches/').flush({ marches, max: 10, public: false });
    http.expectOne('/api/commanders/marches/').flush(COMMANDERS);
    await tick(fixture);
    http.expectOne('/api/armory/').flush(ARMORY);
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    // one live region for both lines
    expect(el.querySelectorAll('[role="status"] .march-hint--alert').length).toBe(2);
    const fix = el.querySelector<HTMLButtonElement>('button.march-fix')!;
    expect(fix.textContent).toContain('Na opravu pre vyhodnocovanie KvK: 3');
    const over = el.querySelector('app-march-build[data-march="4"]')!;
    expect(over.classList).toContain('is-bad-pair');
    expect(over.querySelector('.mb__pair-problem')!.textContent).toContain(
      'Bonusy armamentov nad maximum: HP 14,5 % (max 14 %), All DMG 24 % (max 8 %)',
    );

    fix.click();
    const second = el.querySelector('[data-march="2"]')!;
    expect(scrolled.mock.contexts[0]).toBe(second);
    expect(document.activeElement).toBe(second.querySelector('.march__build'));
    http.verify();

    // nothing to fix: no line
    TestBed.resetTestingModule();
    const again = setup();
    const fine = TestBed.createComponent(Marches);
    fine.detectChanges();
    again.expectOne('/api/me/marches/').flush({ marches: [marches[0]], max: 10, public: false });
    again.expectOne('/api/commanders/marches/').flush(COMMANDERS);
    await tick(fine);
    again.expectOne('/api/armory/').flush(ARMORY);
    await settle(fine);
    expect((fine.nativeElement as HTMLElement).querySelector('.march-fix')).toBeNull();
    again.verify();
  });

  it('two gold or blue inscriptions on one armament: red, counted, and "Oprav armamenty" opens that armament', async () => {
    const http = setup();
    const fixture = TestBed.createComponent(Marches);
    fixture.detectChanges();
    const marches: March[] = [
      { ...MARCH, id: 1, position: 1, kind: 'cavalry', primary: 'Attila', secondary: 'Takeda Shingen', attack: 1, defense: 1, health: 1 },
      // saved before v1.56.6 (Gether 3. 11. 2026): Toppler and Dominate are both gold scroll inscriptions
      {
        ...MARCH,
        id: 2,
        position: 2,
        kind: 'cavalry',
        primary: 'Attila',
        secondary: 'Takeda Shingen',
        attack: 1,
        defense: 1,
        health: 1,
        formation: 'pincer',
        inscriptions: ['pincer-scroll-toppler', 'pincer-scroll-dominate', 'u-emblem-enduring'],
        inscription_problem: ['scroll'],
      },
    ];
    http.expectOne('/api/me/marches/').flush({ marches, max: 10, public: false });
    http.expectOne('/api/commanders/marches/').flush(COMMANDERS);
    await tick(fixture);
    http.expectOne('/api/armory/').flush(ARMORY);
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('button.march-fix')!.textContent).toContain('Na opravu pre vyhodnocovanie KvK: 1');
    const card = el.querySelector('app-march-build[data-march="2"]')!;
    expect(card.classList).toContain('is-bad-pair');
    expect(el.querySelector('app-march-build[data-march="1"]')!.classList).not.toContain('is-bad-pair');
    expect(card.querySelector('.mb__pair-problem')!.textContent).toContain(
      'Na armamente Scroll je viac zlatých či modrých inscriptions – nechaj na ňom len jednu.',
    );

    card.querySelector<HTMLButtonElement>('.mb__fix')!.click();
    await tick(fixture);
    const dialog = el.querySelector('dialog.be')!;
    expect(dialog.hasAttribute('open')).toBe(true);
    expect(dialog.querySelector('.be__tabs [aria-selected="true"], .be__tabs [aria-pressed="true"]')?.textContent).toContain('Armamenty');
    // the scroll open, with what to do about it
    expect(dialog.querySelector('.be__arm-title')?.textContent).toContain('Scroll');
    expect(dialog.querySelector('.be__arm-panel .field__error')?.textContent).toContain('len jedna zlatá alebo modrá');
    http.verify();
  });
});

describe('PlayersAdmin', () => {
  it('approves a new player and switches R4, filters both and puts a switch back when saving fails', async () => {
    const http = setup();
    const fixture = TestBed.createComponent(PlayersAdmin);
    fixture.detectChanges();
    const player = {
      avatar_url: '',
      reviewer: false,
      approved: true,
      superuser: false,
      created_at: '2026-10-01T12:00:00Z',
      last_login: null,
      marches: 0,
      issues: 0,
      kvk: [],
      evaluation_settings: false,
      inactive: false,
    };
    http.expectOne('/api/kvk/reviewers/').flush({
      players: [
        { ...player, id: 1, name: 'gether', ingame_name: 'Gether', superuser: true, last_login: '2026-10-13T07:05:00Z' },
        { ...player, id: 2, name: 'nelly', ingame_name: 'Nelly', created_at: '2026-10-05T12:00:00Z', marches: 3, issues: 2, kvk: ['garrison', 'rally'] },
        { ...player, id: 3, name: 'nova', ingame_name: '', approved: false, created_at: '2026-10-12T12:00:00Z' },
      ],
      auto_approve: false,
    });
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const names = () => Array.from(el.querySelectorAll('.reviewer__name strong'), (n) => n.childNodes[0].textContent?.trim());
    // the new player waits on top; the superuser has no switches
    expect(names()).toEqual(['nova', 'Gether', 'Nelly']);
    expect(el.querySelector('.reviewer.is-pending .tag--pending')?.textContent).toBe('Čaká');
    // the first sign-in with its time, the last one, marches and KvK sign-ups (Gether 13. 10. 2026)
    const details = () => Array.from(el.querySelectorAll('.reviewer__name > span'), (n) => n.textContent?.trim());
    expect(details()).toEqual([
      'od 12. 10. 2026 14:00',
      'gether · superadmin · od 1. 10. 2026 14:00 · naposledy 13. 10. 2026 9:05',
      'nelly · od 5. 10. 2026 14:00 · 3 marche · KvK rally, garrison · na opravu: 2 – nesprávny pár, formácia alebo bonusy armamentov pre vyhodnocovanie KvK',
    ]);
    // the marches red on /marches: red, with the reason for screen readers and in the title
    const issues = el.querySelectorAll('.reviewer__issues');
    expect(issues.length).toBe(1);
    expect(issues[0].getAttribute('title')).toBe('nesprávny pár, formácia alebo bonusy armamentov pre vyhodnocovanie KvK');
    expect(issues[0].querySelector('.sr-only')).not.toBeNull();
    // sorting keeps the waiting player on top; filters for marches and KvK
    const select = (id: string, value: string) => {
      const box = el.querySelector<HTMLSelectElement>(id)!;
      box.value = value;
      box.dispatchEvent(new Event('change'));
    };
    select('#players-sort', 'newest');
    await settle(fixture);
    expect(names()).toEqual(['nova', 'Nelly', 'Gether']);
    select('#players-sort', 'login');
    await settle(fixture);
    expect(names()).toEqual(['nova', 'Gether', 'Nelly']);
    select('#players-sort', 'marches');
    await settle(fixture);
    expect(names()).toEqual(['nova', 'Nelly', 'Gether']);
    select('#players-sort', 'name');
    select('#players-marches', 'with');
    await settle(fixture);
    expect(names()).toEqual(['Nelly']);
    select('#players-marches', 'without');
    select('#players-kvk', 'rally');
    await settle(fixture);
    expect(names()).toEqual([]);
    select('#players-kvk', 'all');
    select('#players-marches', 'fix');
    await settle(fixture);
    expect(names()).toEqual(['Nelly']);
    select('#players-marches', 'all');
    select('#players-kvk', 'none');
    await settle(fixture);
    expect(names()).toEqual(['nova', 'Gether']);
    select('#players-kvk', 'all');
    await settle(fixture);
    // approved, R4, the evaluation, "Priestupky" and "Neaktívny" for each player but the superuser, explained once
    // above (the published required acclaim comes with the approval since 23. 10. 2026)
    expect(el.querySelectorAll('.reviewer .switch').length).toBe(10);
    expect(el.querySelectorAll('.switch-legend li').length).toBe(5);
    expect(el.querySelectorAll('.switch-legend app-eval-tip').length).toBe(5);
    const filters = () => Array.from(el.querySelectorAll<HTMLButtonElement>('.list__filters button'));
    expect(filters().map((b) => b.textContent?.trim())).toEqual(['Všetci · 3', 'Čakajú · 1', 'Schválení · 2']);
    // by the switches; the superadmin is only under "všetci"
    const access = () => Array.from(el.querySelectorAll('#players-access option'), (o) => o.textContent?.trim());
    expect(access()).toEqual([
      'Prístup: všetci · 3',
      'R4 · 0',
      'Vyh. nastavenia · 0',
      'Priestupky · 0',
      'Bez prístupu · 2',
    ]);
    select('#players-access', 'none');
    await settle(fixture);
    expect(names()).toEqual(['nova', 'Nelly']);
    select('#players-access', 'all');
    filters()[1].click();
    await settle(fixture);
    expect(names()).toEqual(['nova']);

    // approve: the row stays until another filter is picked, the counts follow at once
    el.querySelector<HTMLInputElement>('.reviewer .switch')!.click();
    const req = http.expectOne('/api/kvk/reviewers/3/');
    expect(req.request.body).toEqual({ approved: true });
    req.flush({ id: 3, reviewer: false, approved: true });
    await settle(fixture);
    expect(names()).toEqual(['nova']);
    expect(filters()[1].textContent?.trim()).toBe('Čakajú · 0');
    filters()[0].click();
    await settle(fixture);
    expect(names()).toEqual(['nova', 'Gether', 'Nelly']);
    expect(el.querySelector('.tag--pending')).toBeNull();

    // R4 of Nelly under "Bez prístupu": her row stays until another filter is picked, the counts follow at once
    select('#players-access', 'none');
    await settle(fixture);
    expect(names()).toEqual(['nova', 'Nelly']);
    const r4 = () => el.querySelectorAll<HTMLInputElement>('.reviewer .switch')[6];
    r4().click();
    const flags = { reviewer: true, approved: true, evaluation_settings: false };
    http.expectOne('/api/kvk/reviewers/2/').flush({ id: 2, ...flags });
    await settle(fixture);
    expect(names()).toEqual(['nova', 'Nelly']);
    expect(access()[4]).toBe('Bez prístupu · 1');
    select('#players-access', 'all');
    await settle(fixture);
    // the evaluation of Nelly
    const settings = el.querySelectorAll<HTMLInputElement>('.reviewer .switch')[7];
    expect(settings.getAttribute('aria-label')).toBe('Nastavenia vyhodnocovania – odhad acclaimu a premenné: Nelly');
    settings.click();
    const ev = http.expectOne('/api/kvk/reviewers/2/');
    expect(ev.request.body).toEqual({ evaluation_settings: true });
    ev.flush({ id: 2, ...flags, evaluation_settings: true });
    await settle(fixture);
    expect(settings.checked).toBe(true);
    await settle(fixture);
    for (const f of ['r4', 'evaluation_settings']) {
      select('#players-access', f);
      await settle(fixture);
      expect(names()).toEqual(['Nelly']);
    }
    select('#players-access', 'none');
    await settle(fixture);
    expect(names()).toEqual(['nova']);
    select('#players-access', 'r4');
    await settle(fixture);

    el.querySelectorAll<HTMLInputElement>('.reviewer .switch')[1].click();
    http.expectOne('/api/kvk/reviewers/2/').flush('x', { status: 500, statusText: 'Server Error' });
    await settle(fixture);
    expect(el.querySelectorAll<HTMLInputElement>('.reviewer .switch')[1].checked).toBe(true);
    expect(el.querySelector('.form__state')?.textContent).toContain('nepodarilo');

    // auto-approve of new players: on, the hint follows; a failed save puts the switch back
    const auto = () => el.querySelector<HTMLInputElement>('.auto-approve .switch')!;
    const hint = () => el.querySelector('#auto-approve-hint')?.textContent;
    expect(auto().checked).toBe(false);
    expect(hint()).toContain('vidíš v menu účtu');
    auto().click();
    const on = http.expectOne('/api/kvk/reviewers/auto-approve/');
    expect([on.request.method, on.request.body]).toEqual(['PUT', { auto_approve: true }]);
    on.flush({ auto_approve: true });
    await settle(fixture);
    expect(auto().checked).toBe(true);
    expect(hint()).toContain('schválený hneď');
    auto().click();
    http.expectOne('/api/kvk/reviewers/auto-approve/').flush('x', { status: 500, statusText: 'Server Error' });
    await settle(fixture);
    expect(auto().checked).toBe(true);
    http.verify();
  });
});

describe('Marches visibility', () => {
  it('switches between R4 only and every player, and goes back when saving fails', async () => {
    const http = setup();
    const fixture = TestBed.createComponent(Marches);
    fixture.detectChanges();
    http.expectOne('/api/me/marches/').flush({ marches: [], max: 7, public: false });
    http.expectOne('/api/commanders/marches/').flush(COMMANDERS);
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const [r4, all] = Array.from(el.querySelectorAll<HTMLButtonElement>('.visibility button'));
    expect(r4.getAttribute('aria-pressed')).toBe('true');

    all.click();
    const req = http.expectOne((r) => r.method === 'PATCH' && r.url === '/api/me/marches/');
    expect(req.request.body).toEqual({ public: true });
    req.flush({ public: true });
    await settle(fixture);
    expect(all.getAttribute('aria-pressed')).toBe('true');

    r4.click();
    http.expectOne((r) => r.method === 'PATCH').flush('x', { status: 500, statusText: 'Server Error' });
    await settle(fixture);
    expect(all.getAttribute('aria-pressed')).toBe('true');
    expect(el.querySelector('.visibility__error')?.textContent).toContain('Nepodarilo');
    http.verify();
  });
});

describe('PlayersAdmin – Neaktívny', () => {
  it('the tip of the switch says it hides the player only in this list – not in the KvK sign-ups nor Top 5 equip', () => {
    expect(PLAYERS_TEXTS.sk.flags.inactive.tip).toContain('v prihláškach na KvK aj v Top 5 equip');
    expect(PLAYERS_TEXTS.cs.flags.inactive.tip).toContain('v přihláškách na KvK i v Top 5 equip');
  });

  it('hides the inactive players until "Zobraziť neaktívnych", a switched one keeps its row until a filter changes', async () => {
    const http = setup();
    const fixture = TestBed.createComponent(PlayersAdmin);
    fixture.detectChanges();
    const row = {
      avatar_url: '',
      reviewer: false,
      approved: true,
      superuser: false,
      created_at: '2026-10-01T12:00:00Z',
      last_login: null,
      marches: 0,
      issues: 0,
      kvk: [],
      evaluation_settings: false,
      inactive: false,
    };
    http.expectOne('/api/kvk/reviewers/').flush({
      players: [
        { ...row, id: 1, name: 'arno', ingame_name: 'Arno', inactive: true },
        { ...row, id: 2, name: 'bela', ingame_name: 'Bela' },
        { ...row, id: 3, name: 'cyril', ingame_name: 'Cyril' },
      ],
      auto_approve: false,
    });
    await settle(fixture);
    const el = fixture.nativeElement as HTMLElement;
    const names = () => Array.from(el.querySelectorAll('.reviewer__name strong'), (n) => n.childNodes[0].textContent?.trim());
    const show = () => el.querySelector<HTMLInputElement>('.show-inactive .switch')!;
    // off by default: the count of the heading and the filters leave the inactive player out
    expect(names()).toEqual(['Bela', 'Cyril']);
    expect(el.querySelector('#players-title .count')?.textContent).toBe('2');
    expect(el.querySelector('.show-inactive')?.textContent?.trim()).toBe('Zobraziť neaktívnych · 1');
    expect(el.querySelector('.list__filters button')?.textContent?.trim()).toBe('Všetci · 2');
    // shown: at the end, with its tag
    show().click();
    await settle(fixture);
    expect(names()).toEqual(['Bela', 'Cyril', 'Arno']);
    expect(el.querySelector('.reviewer.is-inactive .tag')?.textContent).toBe('neaktívny');
    show().click();
    await settle(fixture);

    // Bela marked inactive: the row stays (tagged) until a filter changes
    const bela = el.querySelectorAll('.reviewer')[0];
    bela.querySelectorAll<HTMLInputElement>('.switch')[4].click();
    const req = http.expectOne('/api/kvk/reviewers/2/');
    expect(req.request.body).toEqual({ inactive: true });
    req.flush({ id: 2, inactive: true });
    await settle(fixture);
    expect(names()).toEqual(['Bela', 'Cyril']);
    expect(el.querySelector('.show-inactive')?.textContent?.trim()).toBe('Zobraziť neaktívnych · 2');
    el.querySelectorAll<HTMLButtonElement>('.list__filters button')[2].click();
    await settle(fixture);
    expect(names()).toEqual(['Cyril']);
    http.verify();
  });
});

describe('PlayersAdmin – approval taken back', () => {
  const row = {
    avatar_url: '',
    reviewer: false,
    approved: true,
    superuser: false,
    created_at: '2026-10-01T12:00:00Z',
    last_login: null,
    marches: 0,
    issues: 0,
    kvk: [],
    evaluation_settings: false,
    inactive: false,
  };
  const players = [
    { ...row, id: 1, name: 'gether', ingame_name: 'Gether', superuser: true, approved: false, reviewer: true },
    { ...row, id: 2, name: 'nelly', ingame_name: 'Nelly', reviewer: true, evaluation_settings: true },
    { ...row, id: 3, name: 'odisiel', ingame_name: 'Odišiel', approved: false, evaluation_settings: true },
    { ...row, id: 4, name: 'nova', ingame_name: 'Nova', approved: false },
  ];

  for (const [url, hint] of [
    ['/account', 'Neplatí, kým nie je schválený'],
    ['/cz/account', 'Neplatí, dokud není schválený'],
  ]) {
    it(`says the switches of a player who is not approved count only once approved (${url})`, async () => {
      TestBed.configureTestingModule({
        providers: [provideRouter([{ path: '**', children: [] }]), provideHttpClient(), provideHttpClientTesting()],
      });
      const http = TestBed.inject(HttpTestingController);
      await TestBed.inject(Router).navigateByUrl(url);
      const fixture = TestBed.createComponent(PlayersAdmin);
      fixture.detectChanges();
      http.expectOne('/api/kvk/reviewers/').flush({ players, auto_approve: false });
      await settle(fixture);
      const el = fixture.nativeElement as HTMLElement;
      // only the row that is not approved and has R4 or the evaluation on – not the superadmin, not an approved one
      const hints = el.querySelectorAll('.reviewer__inactive');
      expect(hints.length).toBe(1);
      expect(hints[0].textContent?.trim()).toBe(hint);
      expect(hints[0].closest('.reviewer')?.querySelector('.reviewer__name strong')?.textContent).toContain('Odišiel');
      // the switches stay clickable and point screen readers at the hint (not the approval one)
      const boxes = Array.from(hints[0].closest('.reviewer')!.querySelectorAll<HTMLInputElement>('.switch'));
      expect(boxes.map((b) => b.disabled)).toEqual([false, false, false, false, false]);
      // "Neaktívny" is about the list only – it never points at the hint
      expect(boxes.map((b) => b.getAttribute('aria-describedby'))).toEqual([null, 'inactive-3', 'inactive-3', 'inactive-3', null]);
      http.verify();
    });
  }
});
