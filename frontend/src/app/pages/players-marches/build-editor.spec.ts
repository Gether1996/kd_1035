import { HttpErrorResponse, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { ARMORY } from '../../core/armory-testing';
import { March } from '../../core/kvk-api';
import { sk } from '../../core/i18n/sk';
import { MarchChange } from '../../core/marches-api';
import { BuildEditor } from './build-editor';

describe('BuildEditor: Načítať z marchu (Gether 3. 11. 2026)', () => {
  it('copies an own march into the draft without saving it', () => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const fixture = TestBed.createComponent(BuildEditor);
    const source = {
      id: 9,
      position: 2,
      kind: 'cavalry',
      primary: 'Attila',
      secondary: 'Takeda Shingen',
      gear: { weapon: { item: 'sacred-dominion', crit: true, iconic: 5 } },
      formation: 'wedge',
      inscriptions: ['common-brave'],
      attack: 12,
      defense: 11,
      health: 13,
      damage: 4,
    } as unknown as March;
    fixture.componentRef.setInput('sources', [source]);
    const editor = fixture.componentInstance as unknown as {
      loadFrom(id: string): void;
      sourceLabel(m: March): string;
      draft(): { gear: Record<string, unknown>; formation: string; inscriptions: string[]; stats: Record<string, number | null> };
    };
    expect(editor.sourceLabel(source)).toBe('2. Attila + Takeda Shingen');
    editor.loadFrom('9');
    expect(editor.draft()).toMatchObject({
      formation: 'wedge',
      inscriptions: ['common-brave'],
      stats: { attack: 12, defense: 11, health: 13, damage: 4 },
    });
    expect(editor.draft().gear['weapon']).toEqual({ item: 'sacred-dominion', crit: true, iconic: 5 });
    // an unknown choice leaves the draft as it is
    editor.loadFrom('');
    expect(editor.draft().formation).toBe('wedge');
  });
});

describe('BuildEditor: Uložiť', () => {
  const open = async (build: Partial<March>) => {
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
    HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
      this.removeAttribute('open');
      this.dispatchEvent(new Event('close'));
    };
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    const fixture = TestBed.createComponent(BuildEditor);
    const sent: MarchChange[] = [];
    let error: (() => Error) | null = null;
    fixture.componentRef.setInput('saveWith', async (march: March, change: MarchChange) => {
      sent.push(change);
      if (error) throw error();
      return march;
    });
    const stats = { attack: 1, defense: 2, health: 3, damage: 0 };
    const march: March = { id: 1, position: 1, kind: 'cavalry', primary: 'Attila', secondary: '', ...stats, ...build };
    fixture.componentInstance.open(march);
    fixture.detectChanges();
    TestBed.inject(HttpTestingController).expectOne('/api/armory/').flush(ARMORY);
    await new Promise((resolve) => setTimeout(resolve));
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const save = async () => {
      el.querySelector<HTMLButtonElement>('.be__actions > .pill-btn:not(.pill-btn--quiet)')!.click();
      await new Promise((resolve) => setTimeout(resolve));
      fixture.detectChanges();
    };
    const load = async () => {
      fixture.componentRef.setInput('sources', [{ ...march, id: 2 }]);
      fixture.componentInstance.open(march);
      fixture.componentInstance['loadFrom']('2');
      fixture.detectChanges();
    };
    // the untouched save closes the editor
    const fail = async (with_: (() => Error) | null) => {
      error = with_;
      if (!el.querySelector('dialog')!.hasAttribute('open')) fixture.componentInstance.open(march);
      fixture.detectChanges();
      if (!el.querySelector('.be__stat-input')) el.querySelector<HTMLButtonElement>('.be__tabs button:last-child')!.click();
      fixture.detectChanges();
    };
    return { el, sent, save, load, fail };
  };

  it('neither counts nor sends what the catalog does not have any more', async () => {
    const { el, sent, save, load } = await open({
      gear: { weapon: { item: 'sacred-dominion', crit: false, iconic: 1 }, boots: { item: 'gone-boots', crit: true, iconic: 1 } },
      formation: 'delta',
      inscriptions: ['delta-scroll-thrasher', 'gone-inscription'],
    });
    expect([...el.querySelectorAll('.be__count')].map((c) => c.textContent)).toEqual(['1/8', '1/8']);
    // nothing changed: nothing to save
    await save();
    expect(sent).toEqual([]);
    // all of a loaded march goes, also what is the same here: the server may have another one by now
    await load();
    await save();
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ formation: 'delta', attack: 1, defense: 2, health: 3, damage: 0 });
    expect(Object.keys(sent[0].gear!)).toEqual(['weapon']);
    expect(sent[0].inscriptions).toEqual(['delta-scroll-thrasher']);
  });

  it('sends the changed slots only, an emptied one as null', async () => {
    const { el, sent, save } = await open({
      gear: { weapon: { item: 'sacred-dominion', crit: false, iconic: 1 }, boots: { item: 'gone-boots', crit: true, iconic: 1 } },
    });
    el.querySelector<HTMLButtonElement>('.be__tabs button')!.click();
    await new Promise((resolve) => setTimeout(resolve));
    el.querySelector<HTMLButtonElement>('.gear__tile')!.click();
    await new Promise((resolve) => setTimeout(resolve));
    el.querySelector<HTMLInputElement>('.be__crit input')!.click();
    await save();
    expect(sent).toEqual([{ gear_slots: { weapon: { item: 'sacred-dominion', crit: true, iconic: 1 } } }]);
  });

  it('a march loaded after a save without an answer sends its whole equipment only', async () => {
    const { el, sent, save, load, fail } = await open({ gear: { weapon: { item: 'sacred-dominion', crit: false, iconic: 1 } } });
    el.querySelector<HTMLButtonElement>('.be__tabs button')!.click();
    await new Promise((resolve) => setTimeout(resolve));
    el.querySelector<HTMLButtonElement>('.gear__tile')!.click();
    await new Promise((resolve) => setTimeout(resolve));
    el.querySelector<HTMLInputElement>('.be__crit input')!.click();
    await fail(() => new HttpErrorResponse({ status: 0 }));
    await save();
    await fail(null);
    await load();
    await save();
    expect(sent.map((change) => ['gear' in change, 'gear_slots' in change])).toEqual([[false, true], [true, false]]);
  });

  it('sends again what a save without an answer sent, also when it is the old value now', async () => {
    const { el, sent, save, fail } = await open({});
    el.querySelector<HTMLButtonElement>('.be__tabs button:last-child')!.click();
    await save(); // untouched
    expect(sent).toEqual([]);
    await fail(() => new HttpErrorResponse({ status: 0 }));
    const type = (value: string) => {
      const attack = el.querySelector<HTMLInputElement>('.be__stat-input')!;
      attack.value = value;
      attack.dispatchEvent(new Event('input'));
    };
    type('90');
    await save();
    await fail(null);
    type('1');
    await save();
    expect(sent).toEqual([{ attack: 90 }, { attack: 1 }]);
  });

  it('two gold inscriptions on one armament are not sent, the reason is said', async () => {
    const { el, sent, save } = await open({
      formation: 'pincer',
      inscriptions: ['pincer-scroll-toppler', 'pincer-scroll-dominate'],
    });
    await save();
    expect(sent).toEqual([]);
    expect(el.textContent).toContain(sk.marches.build.oneRare);
  });

  it('two gold inscriptions of a loaded march are shown right away', async () => {
    const { el, load } = await open({ formation: 'pincer', inscriptions: ['pincer-scroll-toppler', 'pincer-scroll-dominate'] });
    expect(el.textContent).not.toContain(sk.marches.build.oneRare);
    await load();
    expect(el.querySelector('.be__arm-title')?.textContent).toContain('Scroll');
    expect(el.textContent).toContain(sk.marches.build.oneRare);
  });
});
