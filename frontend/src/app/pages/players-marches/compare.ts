import {
  ARMAMENT_WHEEL,
  ArmamentPiece,
  ArmoryIndex,
  ArmoryItem,
  Formation,
  GEAR_SLOTS,
  Gear,
  GearPiece,
  GearSlot,
  Inscription,
  Troop,
  buildOf,
  byArmament,
  gearTotals,
  troopOf,
  troopStat,
} from '../../core/armory';
import { ARMAMENT_STATS, ArmamentStat, March } from '../../core/kvk-api';

/** Two marches side by side: what each has in every place and whether it is the same. No points and no winner. */

/** a value of the visitor's march, of the other player's, and whether they are equal */
export interface Pair<T> {
  mine: T;
  other: T;
  same: boolean;
}
/** an item worn; null = an empty slot (or an item the catalog does not have) */
export type Worn = { item: ArmoryItem; crit: boolean; iconic: number } | null;

const pair = <T>(mine: T, other: T, key: (value: T) => unknown = (value) => value): Pair<T> => ({
  mine,
  other,
  same: JSON.stringify(key(mine)) === JSON.stringify(key(other)),
});

/** the own march to begin with: the same type and primary, then the same type, then the first one */
export function closest(marches: March[], other: March): March | undefined {
  return (
    marches.find((m) => m.kind === other.kind && m.primary === other.primary) ??
    marches.find((m) => m.kind === other.kind) ??
    marches[0]
  );
}

const pieceKey = (piece: GearPiece | undefined) => (piece ? `${piece.item} ${!!piece.crit} ${piece.iconic || 0}` : '');

/** the two accessories have no order: the own ones swapped when they then meet more of the other's */
export function alignAccessories(mine: Gear, other: Gear): Gear {
  const { accessory1: a, accessory2: b, ...rest } = mine;
  const meets = (x?: GearPiece, y?: GearPiece) => (x && x.item === y?.item ? (pieceKey(x) === pieceKey(y) ? 3 : 2) : 0);
  const asIs = meets(a, other.accessory1) + meets(b, other.accessory2);
  const swapped = meets(b, other.accessory1) + meets(a, other.accessory2);
  return swapped > asIs ? { ...rest, ...(b && { accessory1: b }), ...(a && { accessory2: a }) } : mine;
}

export interface CommanderCell {
  name: string;
  skills: string;
}

export function commanderRows(mine: March, other: March): { slot: 'primary' | 'secondary'; cells: Pair<CommanderCell> }[] {
  const cell = (m: March, slot: 'primary' | 'secondary') => ({ name: m[slot], skills: (m[slot] && m[`${slot}_skills`]) || '' });
  return (['primary', 'secondary'] as const).map((slot) => ({ slot, cells: pair(cell(mine, slot), cell(other, slot)) }));
}

export function statRowsOf(mine: March, other: March): { stat: ArmamentStat; cells: Pair<number | null> }[] {
  return ARMAMENT_STATS.map((stat) => ({ stat, cells: pair(mine[stat] ?? null, other[stat] ?? null) }));
}

export interface BuildRows {
  /** both are counted for these troops – those of the other player's march */
  troop: Troop;
  totals: { stat: 'attack' | 'defense' | 'health'; cells: Pair<number> }[];
  gear: { slot: GearSlot; cells: Pair<Worn> }[];
  formation: Pair<Formation | null>;
  inscriptions: { piece: ArmamentPiece; cells: Pair<Inscription[]> }[];
}

/** the equipment and armaments – needs the catalog */
export function buildRows(index: ArmoryIndex, mine: March, other: March): BuildRows {
  const theirs = buildOf(other);
  const own = buildOf(mine);
  const gear = alignAccessories(own.gear, theirs.gear);
  const [mineStats, otherStats] = [gearTotals(index, gear).stats, gearTotals(index, theirs.gear).stats];
  const troop = troopOf(other.kind, otherStats);
  const worn = (piece: GearPiece | undefined): Worn => {
    const item = piece && index.items.get(piece.item);
    return item ? { item, crit: !!piece.crit, iconic: piece.iconic || 0 } : null;
  };
  const inscribed = (ids: string[], piece: ArmamentPiece) =>
    ids
      .map((id) => index.inscriptions.get(id))
      .filter((i): i is Inscription => i?.piece === piece)
      .sort((a, b) => byArmament(a, b) || a.id.localeCompare(b.id));
  // an inscription the catalog does not know belongs to no armament, so no row may be called the same
  const known = [...own.inscriptions, ...theirs.inscriptions].every((id) => index.inscriptions.has(id));
  return {
    troop,
    totals: (['attack', 'defense', 'health'] as const).map((stat) => ({
      stat,
      cells: pair(troopStat(mineStats, troop, stat), troopStat(otherStats, troop, stat)),
    })),
    gear: GEAR_SLOTS.map((slot) => ({
      slot,
      cells: {
        mine: worn(gear[slot]),
        other: worn(theirs.gear[slot]),
        // by what the marches hold: an item the catalog does not know is not the same as an empty slot
        same: pieceKey(gear[slot]) === pieceKey(theirs.gear[slot]),
      },
    })),
    formation: {
      mine: index.formations.get(own.formation) ?? null,
      other: index.formations.get(theirs.formation) ?? null,
      same: own.formation === theirs.formation,
    },
    inscriptions: ARMAMENT_WHEEL.map((piece) => {
      const cells = pair(inscribed(own.inscriptions, piece), inscribed(theirs.inscriptions, piece), (list) => list.map((i) => i.id));
      return { piece, cells: { ...cells, same: cells.same && known } };
    }),
  };
}
