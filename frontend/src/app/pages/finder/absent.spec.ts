import { absent } from './absent';

describe('a commander the tools do not offer', () => {
  it('knows them by the start of any word, without apostrophes', () => {
    expect(absent('pakal')).toEqual({ name: "K'inich Janaab' Pakal", hidden: false });
    expect(absent('kinich')?.name).toBe("K'inich Janaab' Pakal");
    expect(absent('richard')).toEqual({ name: 'Richard', hidden: true });
  });

  it('needs three letters; a typo or nothing is nobody', () => {
    expect(absent('pa')).toBeUndefined();
    expect(absent('zzzz')).toBeUndefined();
    expect(absent('')).toBeUndefined();
  });

  it('takes the key of the address without a text', () => {
    expect(absent('', 'richard')).toEqual({ name: 'Richard', hidden: true });
  });
});
