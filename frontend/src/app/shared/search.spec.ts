import { fold } from './search';

describe('fold', () => {
  it('drops diacritics, case and outer spaces', () => {
    expect(fold('  MGE – Pěchota ')).toBe('mge - pechota');
    expect(fold('Áčko Ľudo')).toBe('acko ludo');
  });

  it('takes any apostrophe and dash a phone or a keyboard writes', () => {
    for (const typed of ["Holy Knight's", 'Holy Knight’s', 'holy knights']) expect(fold('Holy Knight’s Treasure')).toContain(fold(typed));
    expect(fold('2025–2026')).toBe(fold('2025-2026'));
  });
});
