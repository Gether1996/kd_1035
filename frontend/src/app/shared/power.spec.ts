import { parsePower, powerMillions } from './power';

describe('power', () => {
  it('reads millions or the whole number', () => {
    expect(parsePower('42,5')).toBe(42_500_000);
    expect(parsePower('42.5')).toBe(42_500_000);
    expect(parsePower('42 500 000')).toBe(42_500_000);
    expect(parsePower('9')).toBe(9_000_000);
    expect(parsePower('42,500,000')).toBe(42_500_000);
    expect(parsePower('42.500.000')).toBe(42_500_000);
    expect(parsePower('42,500')).toBe(42_500_000); // one group = a decimal comma (42,5 mil.)
    expect(parsePower('950,000')).toBe(950_000);
    expect(parsePower('950.000')).toBe(950_000);
    for (const [text, millions] of [['101,512', 101.512], ['101,000', 101], ['105.000', 105], ['101.000 mil.', 101], ['950,000 M', 950]] as const)
      expect(parsePower(text), text).toBe(millions * 1_000_000);
    for (const bad of ['', '0', 'abc', '-5', '1,2,3']) expect(parsePower(bad), bad).toBeNull();
  });

  it('gives millions with one decimal for the evaluation, empty = not written down', () => {
    expect(powerMillions('101,5')).toBe(101.5);
    expect(powerMillions('101 549 999')).toBe(101.5);
    expect(powerMillions('101,500,000')).toBe(101.5);
    expect(powerMillions(' 98.46 ')).toBe(98.5);
    expect(powerMillions('101,5 M')).toBe(101.5);
    expect(powerMillions('101.5mil.')).toBe(101.5);
    expect(powerMillions('')).toBeNull();
    expect(powerMillions('   ')).toBeNull();
    for (const bad of ['abc', '0', '-5', '10000']) expect(powerMillions(bad), bad).toBeUndefined();
  });
});
