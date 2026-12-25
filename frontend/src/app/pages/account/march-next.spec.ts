import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { March } from '../../core/kvk-api';
import { MarchCommander } from '../../core/marches-api';
import { MarchNext, closestPiece, closestSkill } from './march-next';

const march = (values: object) => ({ id: 1, position: 1, kind: 'cavalry', primary: '', secondary: '', ...values }) as March;
const commanders = ['Attila', 'Hector'].map((name) => ({ name, icon: '', pick: true }) as MarchCommander);
const worn = (item: string, iconic: number) => ({ item, iconic });

describe('MarchNext', () => {
  function render(own: March, list: MarchCommander[] | null = commanders, back = false) {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(MarchNext);
    fixture.componentRef.setInput('march', own);
    fixture.componentRef.setInput('marches', [own]);
    fixture.componentRef.setInput('commanders', list);
    fixture.componentRef.setInput('back', back);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }
  const text = (el: Element | null) => el?.textContent!.replace(/\s+/g, ' ').trim();

  it('names the commander with the fewest heads to the next usual target, on a tie the primary one', () => {
    const cheap = march({ primary: 'Attila', primary_skills: '5551', secondary: 'Hector', secondary_skills: '5111' });
    // the first upgrades are the cheapest: 5111 → 5511 is four from the fifth, 5551 → 5555 four from the thirteenth
    expect(closestSkill(cheap, [cheap], commanders)).toMatchObject({ name: 'Hector', from: '5111', to: '5511' });
    const tie = march({ primary: 'Hector', primary_skills: '5511', secondary: 'Attila', secondary_skills: '5511' });
    expect(closestSkill(tie, [tie], commanders)?.name).toBe('Hector');
  });

  it('takes the highest levels of a commander from all marches and leaves out who takes no gold heads', () => {
    const old = march({ primary: 'Attila', primary_skills: '5111' });
    expect(closestSkill(old, [old, march({ id: 2, secondary: 'Attila', secondary_skills: '5555' })], commanders)).toBeUndefined();
    const epic = march({ primary: 'Sun Tzu', primary_skills: '5111' });
    expect(closestSkill(epic, [epic], commanders)).toBeUndefined();
  });

  it('names the awakened piece with the fewest materials', () => {
    const own = march({ gear: { chest: worn('hope-cloak', 4), gloves: worn('unknown', 1), helmet: worn('hope-cloak', 0), legs: worn('hope-cloak', 1) } });
    expect(closestPiece(own)).toMatchObject({ name: 'Hope Cloak', from: 'I', to: 'II', g: 'hope-cloak~12' });
    expect(closestPiece(march({ gear: { chest: worn('hope-cloak', 5) } }))).toBeUndefined();
    expect(closestPiece(march({}))).toBeUndefined();
  });

  it('is closed, with links that open both calculators filled in', () => {
    const el = render(march({ primary: 'Attila', primary_skills: '5511', gear: { chest: worn('hope-cloak', 1) } }));
    expect(el.querySelector('details')!.open).toBe(false);
    expect(text(el.querySelector('summary'))).toBe('Čo ďalej: 1. march');
    const [heads, materials] = Array.from(el.querySelectorAll('a'));
    expect(heads.getAttribute('href')).toBe('/tools/heads?n=5511&t=5551');
    expect(text(heads)).toContain('Attila 5511 → 5551');
    expect(text(heads)).toContain('ak máš odomknuté všetky skilly');
    expect(materials.getAttribute('href')).toBe('/tools/materials?g=hope-cloak~12');
    expect(text(materials)).toMatch(/\d+ zlatých materiálov \+ 1 blueprint/);
  });

  it('says only what it shows; open again only on the way back', () => {
    const own = march({ id: 7, gear: { chest: worn('hope-cloak', 1) } });
    const el = render(own);
    expect(text(el.querySelector('.next__hint'))).toBe('Najbližší kus výbavy. Je to celá cena, bez toho, čo už máš.');
    const details = el.querySelector('details')!;
    details.open = true;
    details.dispatchEvent(new Event('toggle'));
    TestBed.resetTestingModule();
    expect(render(own, commanders, true).querySelector('details')!.open).toBe(true);
    TestBed.resetTestingModule();
    expect(render(own).querySelector('details')!.open).toBe(false);
  });

  it('is not there with nothing to raise; keeps its place while the commanders load', () => {
    const own = march({ primary: 'Attila', primary_skills: '5551' });
    expect(render(own, null).querySelector('summary')).not.toBeNull();
    TestBed.resetTestingModule();
    expect(render(own, []).querySelector('details')).toBeNull();
    TestBed.resetTestingModule();
    expect(render(march({ primary: 'Attila', primary_skills: '5555' }), null).querySelector('details')).toBeNull();
  });
});
