import { March } from '../../core/kvk-api';
import { MarchCommander } from '../../core/marches-api';
import { pairUp } from './model';
import { mySkills, takeOver } from './my-skills';

const march = (primary: string, primary_skills: string, secondary = '', secondary_skills = '5555') =>
  ({ primary, primary_skills, secondary, secondary_skills }) as March;
const commanders = ['Edward', 'Scipio', 'Attila'].map((name) => ({ name, icon: '', pick: true }) as MarchCommander);
const PRESETS = ['5111', '5511', '5551', '5555'];

describe('skills of the own marches', () => {
  it('lists every unfinished commander once with the highest levels, in the order of the marches', () => {
    const marches = [march('Attila', '5555', 'Scipio', '5111'), march('Edward', '5511', 'Attila', '5551'), march('Scipio', '5511')];
    // Attila is finished in one of the marches
    expect(mySkills(marches, commanders)).toEqual([
      { name: 'Scipio', levels: '5511' },
      { name: 'Edward', levels: '5511' },
    ]);
  });

  it('leaves out who takes no gold heads and marches without skills', () => {
    const epic = { name: 'Sun Tzu', icon: '', pick: false } as MarchCommander;
    expect(mySkills([march('Sun Tzu', '5511'), march('Edward', ''), march('', '5511')], [...commanders, epic])).toEqual([]);
    expect(mySkills([march('Edward', '5511')], [])).toEqual([]);
  });

  it('keeps the targets, never under the levels; with nothing left it goes for the next usual target', () => {
    const levels = (skills: { now: number; target: number }[]) => [skills.map((s) => s.now).join(''), skills.map((s) => s.target).join('')];
    expect(levels(takeOver('5211', pairUp([1, 1, 1, 1], [5, 5, 1, 1]), PRESETS))).toEqual(['5211', '5511']);
    expect(levels(takeOver('5511', pairUp([1, 1, 0, 0], [5, 5, 0, 0]), PRESETS))).toEqual(['5511', '5551']);
    expect(levels(takeOver('5554', pairUp([1, 1, 0, 0], [5, 5, 0, 0]), PRESETS))).toEqual(['5554', '5555']);
  });
});
