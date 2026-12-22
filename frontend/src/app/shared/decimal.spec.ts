import { describe, expect, it } from 'vitest';
import { decimalText, percentText } from './decimal';

describe('decimalText', () => {
  it('a comma in Slovak and Czech, a point in English', () => {
    expect([decimalText(5.6, 'sk'), decimalText('0.83', 'cs'), decimalText(5.6, 'en')]).toEqual(['5,6', '0,83', '5.6']);
    expect([percentText(27, 'sk'), percentText(27, 'en')]).toEqual(['27\u00a0%', '27%']);
  });
});
