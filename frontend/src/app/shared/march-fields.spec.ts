import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { MarchCommander } from '../core/marches-api';
import { MarchFields, armyDraft, pickerGroups } from './march-fields';

const c = (name: string, troop: string, meta: MarchCommander['meta'] = {}): MarchCommander => ({
  name,
  icon: `/static/guides/commanders/${name}.webp`,
  pick: true,
  troop,
  meta,
});

// alphabetical, like the API sends them
const COMMANDERS = [
  c('Achilles', 'cavalry', { cavalry: 1 }),
  c('Alexander Nevsky', 'cavalry'),
  c('Bai Qi', 'infantry', { infantry: 2 }),
  c('Charlemagne', 'leadership'),
  c('Hector', 'leadership', { cavalry: 7, infantry: 4 }),
  c('Ivan IV', 'cavalry', { cavalry: 0 }),
  c('Qin Shi Huang', 'archer', { archer: 0 }),
  c('Saladin', 'cavalry'),
];

const names = (kind: Parameters<typeof pickerGroups>[1]) =>
  pickerGroups(COMMANDERS, kind).map((g) => [g.key, g.commanders.map((x) => x.name)]);

describe('pickerGroups', () => {
  it('puts the meta of the type first, then the rest of that type, leadership and the others', () => {
    expect(names('cavalry')).toEqual([
      ['meta', ['Ivan IV', 'Achilles']],
      ['troop', ['Alexander Nevsky', 'Saladin']],
      // the leadership commanders of the cavalry guide first
      ['leadership', ['Hector', 'Charlemagne']],
      ['rest', ['Bai Qi', 'Qin Shi Huang']],
    ]);
  });

  it('leaves out empty groups', () => {
    expect(names('archer').map(([key]) => key)).toEqual(['meta', 'leadership', 'rest']);
    expect(pickerGroups([c('Saladin', 'cavalry')], 'cavalry').map((g) => g.key)).toEqual(['troop']);
  });

  it('keeps one alphabetical list for the other types and no type', () => {
    for (const kind of ['', 'garrison', 'conquering', 'leadership'] as const) {
      expect(names(kind)).toEqual([['all', COMMANDERS.map((x) => x.name)]]);
    }
  });
});

describe('MarchFields', () => {
  it('the commander of the other place changes places with this one, with the skills', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()] });
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
    HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
      this.removeAttribute('open');
    };
    const fixture = TestBed.createComponent(MarchFields);
    const commanders = ['Attila', 'Takeda'].map((name) => ({ name, icon: '', pick: true }));
    fixture.componentRef.setInput('commanders', commanders);
    fixture.componentRef.setInput(
      'value',
      armyDraft({ kind: 'garrison', primary: 'Attila', secondary: 'Takeda', primary_skills: '5111', secondary_skills: '5555' }),
    );
    const changes: unknown[] = [];
    fixture.componentInstance.valueChange.subscribe((v) => changes.push(v));
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    el.querySelector<HTMLButtonElement>('.tile')!.click(); // the primary
    fixture.detectChanges();
    [...el.querySelectorAll<HTMLButtonElement>('.picker-tile')].find((t) => t.textContent?.includes('Takeda'))!.click();
    expect(changes).toEqual([
      { kind: 'garrison', primary: 'Takeda', secondary: 'Attila', skills: { primary: '5555', secondary: '5111' } },
    ]);
  });
});
