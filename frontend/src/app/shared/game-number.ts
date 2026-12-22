/**
 * The big numbers of the game – kill points, deads (Gether 10. 11. 2026, the account overview) – typed as the game shows
 * them ("8.8B", "24M", "350K") or whole ("8 800 000 000", "8,800,000,000", "8.800.000.000").
 * '' = not written down (null); undefined = not such a number.
 * `bare`: what a small number without a unit means – kill points in billions ("9" = 9B), the acclaim in millions
 * ("79,5" = 79.5M; Smrťák 16. 11. 2026: "acclaimy jsou v milionech"); without it such a number is taken as it is.
 */
export function parseGameNumber(text: string, bare?: number): number | null | undefined {
  const plain = text.trim().replace(/[\s ]/g, '').toLowerCase();
  if (!plain) return null;
  const suffix = /^(\d+(?:[.,]\d+)?)(k|tis\.?|m|mil\.?|b|mld\.?)$/.exec(plain);
  if (suffix) {
    const value = Number(suffix[1].replace(',', '.'));
    const unit = suffix[2][0] === 'k' || suffix[2].startsWith('t') ? 1e3 : suffix[2][0] === 'b' || suffix[2].startsWith('mld') ? 1e9 : 1e6;
    return Math.round(value * unit);
  }
  // "8,812" kill points are 8.812 billion, "79,512" acclaim 79.512 million – but "850,000" is a whole number
  if (bare && /^\d{1,2}[.,]\d{3}$/.test(plain) && !plain.endsWith('000')) return Math.round(Number(plain.replace(',', '.')) * bare);
  // thousands separators – groups of three digits
  if (/^\d{1,3}([.,])\d{3}(\1\d{3})*$/.test(plain)) return Number(plain.replace(/[.,]/g, ''));
  // under a thousand, also with decimals: in the field's unit; a lone "8.8" without one is not taken
  if (bare && /^\d{1,3}(?:[.,]\d+)?$/.test(plain)) return Math.round(Number(plain.replace(',', '.')) * bare);
  return /^\d+$/.test(plain) ? Number(plain) : undefined;
}

/** "8.8B", "101.5M", "24M", "350K", "999" – short like the game */
export function shortGameNumber(n: number): string {
  // the limits a rounding step lower: 999 960 000 is "1B", not "1000M"
  const [value, unit] = n >= 999.95e6 ? [n / 1e9, 'B'] : n >= 999.95e3 ? [n / 1e6, 'M'] : n >= 1e4 ? [n / 1e3, 'K'] : [n, ''];
  return unit ? value.toFixed(1).replace(/\.0$/, '') + unit : String(value);
}
