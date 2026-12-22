import { Dict } from '../core/i18n/sk';
import { ARMAMENT_CAPS, ARMAMENT_STATS, ArmamentStat, MarchKind, overCaps } from '../core/kvk-api';

/** "Cav ATK" for a cavalry march (Gether 11. 10. 2026); plain "ATK" when the type names no troop (rally, garrison, mix) */
export function statLabel(t: Dict['marches'], kind: MarchKind | '', stat: (typeof ARMAMENT_STATS)[number]): string {
  const troops: Partial<Record<MarchKind, string>> = t.troops;
  const troop = kind ? troops[kind] : undefined;
  return stat === 'damage' || !troop ? t.stats[stat] : `${troop} ${t.stats[stat]}`;
}

/** the highest armament bonus: two digits and one decimal */
export const BONUS_MAX = 99.9;

/**
 * An armament bonus as it is typed (Gether 12. 10. 2026: one decimal allowed): digits, a comma or a dot and one more
 * digit; anything else is dropped from the field at once. null = empty. `mark` = the language's decimal mark.
 */
export function readBonus(input: HTMLInputElement, mark = ','): number | null {
  const [typed, ...rest] = input.value.replace(/[^\d.,]/g, '').split(/[.,]/);
  const whole = typed.slice(0, 2);
  const fraction = rest.join('').slice(0, 1);
  const clean = whole + (rest.length ? mark + fraction : '');
  if (input.value !== clean) input.value = clean;
  if (!whole && !fraction) return null;
  return Math.min(Number(`${whole || 0}.${fraction || 0}`), BONUS_MAX);
}

/** 12.5 → "12,5" (English "12.5"), 12 → "12"; one decimal at most, `mark` = marches.decimal of the dictionary */
export function formatBonus(value: number | null | undefined, mark = ','): string {
  if (value == null) return '';
  return (Math.round(value * 10) / 10).toString().replace('.', mark);
}

/** "All DMG 24 % (max 8 %), HP 15 % (max 14 %)" – the armament bonuses over their cap, HP and All DMG that cannot be at
 * once as one part; '' = none */
export function overCapText(
  t: Dict['marches'],
  army: Partial<Record<ArmamentStat, number | null>>,
  stats: readonly ArmamentStat[] = overCaps(army),
): string {
  const own = stats.filter((stat) => (army[stat] ?? 0) > ARMAMENT_CAPS[stat]);
  const parts = own.map((stat) =>
    t.statsOver
      .replace('{stat}', t.stats[stat])
      .replace('{value}', formatBonus(army[stat], t.decimal))
      .replace('{max}', formatBonus(ARMAMENT_CAPS[stat], t.decimal)),
  );
  if (stats.length > own.length) {
    parts.push(
      t.statsShared.replace('{hp}', formatBonus(army.health, t.decimal)).replace('{damage}', formatBonus(army.damage, t.decimal)),
    );
  }
  return parts.join(', ');
}
