import { balancedColumns, centredLastRow } from './columns';

describe('the rows of the account overview', () => {
  it('no card is left alone while the row above it is full', () => {
    // 1470 px of a 1600 px window: six cards of 210 px would fit
    expect([1, 2, 3, 6, 7, 8, 9, 10].map((n) => balancedColumns(n, 1470, 210, 14))).toEqual([1, 2, 3, 6, 4, 4, 5, 5]);
    // a phone, two side by side; under 300 px one
    expect(balancedColumns(7, 362, 140, 10)).toBe(2);
    expect(balancedColumns(7, 280, 140, 10)).toBe(1);
    // all seven on an ultrawide screen
    expect(balancedColumns(7, 2200, 210, 14)).toBe(7);
  });

  it('a shorter last row starts so that it is in the middle', () => {
    expect(centredLastRow(7, 4)).toEqual({ index: 4, start: 2 });
    expect(centredLastRow(7, 2)).toEqual({ index: 6, start: 2 });
    expect(centredLastRow(8, 4)).toBeNull();
    expect(centredLastRow(3, 3)).toBeNull();
    expect(centredLastRow(2, 1)).toBeNull();
  });
});
