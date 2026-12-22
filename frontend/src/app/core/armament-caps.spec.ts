import { describe, expect, it } from 'vitest';
import { overCapText } from '../shared/stat-label';
import { sk } from './i18n/sk';
import { overCaps, reachableCap } from './kvk-api';

describe('the caps of the armament bonuses (Gether 19. 10. and 22. 12. 2026)', () => {
  it('HP and All DMG share four armaments: up to 3.5 % HP or 2 % All DMG each', () => {
    for (const [health, damage] of [[14, 0], [10.5, 2], [7, 4], [3.5, 6], [0, 8], [7, 3.3], [null, 8]]) {
      expect(overCaps({ attack: 14, defense: 14, health, damage }), `${health} + ${damage}`).toEqual([]);
    }
    for (const [health, damage] of [[14, 8], [14, 0.1], [10.6, 2], [7, 4.1], [3.5, 6.1]]) {
      expect(overCaps({ health, damage }), `${health} + ${damage}`).toEqual(['health', 'damage']);
    }
    // one over its own cap already says it
    expect(overCaps({ attack: 15, health: 14, damage: 24 })).toEqual(['attack', 'damage']);
  });

  it('the most a bonus can be next to the other one', () => {
    expect(reachableCap('attack', { health: 14 })).toBe(14);
    expect(reachableCap('health', {})).toBe(14);
    expect(reachableCap('health', { damage: 2 })).toBe(10.5);
    expect(reachableCap('damage', { health: 7 })).toBe(4);
    // cannot be: never 0
    expect(reachableCap('damage', { health: 14, damage: 8 })).toBe(2);
  });

  it('says it in one part', () => {
    expect(overCapText(sk.marches, { attack: 15, health: 10.5, damage: 4 })).toBe(
      'ATK 15 % (max 14 %), HP 10,5 % + All DMG 4 % (každý zo 4 armamentov dá buď najviac 3,5 % HP, alebo 2 % All DMG)',
    );
  });
});
