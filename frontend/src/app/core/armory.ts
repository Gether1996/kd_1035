import { isPlatformBrowser } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { Injectable, PLATFORM_ID, computed, inject, signal } from '@angular/core';
import type { IconName } from '../shared/icon';
import { March, MarchKind } from './kvk-api';

/** the march's equipment slots in the order of the card and the editor (backend guides/armory.py MARCH_SLOTS) */
export const GEAR_SLOTS = ['weapon', 'helmet', 'chest', 'gloves', 'legs', 'boots', 'accessory1', 'accessory2'] as const;
export type GearSlot = (typeof GEAR_SLOTS)[number];
export type ItemSlot = Exclude<GearSlot, 'accessory1' | 'accessory2'> | 'accessory';
export const ITEM_RARITIES = ['legendary', 'epic', 'elite', 'advanced', 'common'] as const;
export type ItemRarity = (typeof ITEM_RARITIES)[number];
export const ICONIC_MAX = 5;
/** at most two inscriptions of each armament (Gether 12. 10. 2026) */
export const MAX_PER_PIECE = 2;
/**
 * of them at most one gold or blue – 2 white, gold + white or blue + white, never 2 gold or 2 blue (Gether 3. 11.
 * 2026; backend guides/armory.py MAX_RARE_PER_PIECE)
 */
export const MAX_RARE_PER_PIECE = 1;
export const isRareInscription = (i: { rarity: string }) => i.rarity !== 'common';

export const ARMAMENT_PIECES = ['emblem', 'flag', 'instrument', 'scroll'] as const;
export type ArmamentPiece = (typeof ARMAMENT_PIECES)[number];
/**
 * The armaments where the game's Armament screen has them around the formation (Gether 1. 11. 2026: "tak isto ako je
 * v hre"): scroll top left, instrument top right, emblem bottom left, flag bottom right – also the order they are listed in
 */
export const ARMAMENT_WHEEL: readonly ArmamentPiece[] = ['scroll', 'instrument', 'emblem', 'flag'];
/** each armament's icon of the sprite (our own drawings – the instrument is the war horn of the game) */
export const ARMAMENT_ICONS: Record<ArmamentPiece, IconName> = {
  scroll: 'scroll-text',
  instrument: 'horn',
  emblem: 'shield',
  flag: 'flag',
};
/** gold, blue and white in the game */
export const INSCRIPTION_RARITIES = ['special', 'rare', 'common'] as const;
export type InscriptionRarity = (typeof INSCRIPTION_RARITIES)[number];

/** inscriptions listed armament by armament in the game's places, gold first within one */
export const byArmament = (a: Pick<Inscription, 'piece' | 'rarity'>, b: Pick<Inscription, 'piece' | 'rarity'>): number =>
  ARMAMENT_WHEEL.indexOf(a.piece) - ARMAMENT_WHEEL.indexOf(b.piece) ||
  INSCRIPTION_RARITIES.indexOf(a.rarity) - INSCRIPTION_RARITIES.indexOf(b.rarity);

export interface ArmoryItem {
  id: string;
  name: string;
  slot: ItemSlot;
  rarity: ItemRarity;
  /** "cavalry_attack": 25 … in percent; troop_* counts for every troop type */
  stats: Record<string, number>;
  /** the stats with a crit (special talent) */
  crit: Record<string, number>;
  /** gathering speed and the like, the game's English text */
  extra?: string[];
  extra_crit?: string[];
  /** can be awakened (iconic I–V) */
  iconic?: boolean;
  set?: string;
  icon: string;
}

export interface ArmorySet {
  id: string;
  name: string;
  pieces: string[];
  bonuses: { count: number; text: string; stats: Record<string, number> }[];
}

export interface Inscription {
  id: string;
  name: string;
  rarity: InscriptionRarity;
  piece: ArmamentPiece;
}

export interface Formation {
  id: string;
  name: string;
  /** /static/guides/formations/<id>.webp, '' = none (the initials stand for it) */
  icon: string;
  inscriptions: Inscription[];
}

/** /api/armory/ (backend guides/armory.py) */
export interface ArmoryData {
  /** 'RRRR-MM' */
  verified: string;
  sources: string[];
  items: ArmoryItem[];
  sets: ArmorySet[];
  formations: Formation[];
  common: Inscription[];
}

export interface GearPiece {
  item: string;
  crit: boolean;
  /** 0 = not awakened */
  iconic: number;
}
export type Gear = Partial<Record<GearSlot, GearPiece>>;

/** the build of a march (March.gear, formation, inscriptions) */
export interface Build {
  gear: Gear;
  formation: string;
  inscriptions: string[];
}

export function buildOf(march: Pick<March, 'gear' | 'formation' | 'inscriptions'>): Build {
  return { gear: march.gear ?? {}, formation: march.formation ?? '', inscriptions: march.inscriptions ?? [] };
}

export function hasBuild(march: Pick<March, 'gear' | 'formation' | 'inscriptions'>): boolean {
  const build = buildOf(march);
  return Object.keys(build.gear).length > 0 || !!build.formation || build.inscriptions.length > 0;
}

/**
 * The parts of a march left completely empty – red on the own march and in the editor (Gether 12. 10. 2026): no item
 * at all, or no formation and no inscription (the counts typed in before the inscriptions were clicked do not count –
 * the editor shows 0/8 for them too).
 */
export function emptyParts(march: Pick<March, 'gear' | 'formation' | 'inscriptions'>): {
  gear: boolean;
  armaments: boolean;
} {
  const build = buildOf(march);
  return { gear: !Object.keys(build.gear).length, armaments: !build.formation && !build.inscriptions.length };
}

export function itemSlot(slot: GearSlot): ItemSlot {
  return slot.startsWith('accessory') ? 'accessory' : (slot as ItemSlot);
}

/** the catalog looked up by id */
export interface ArmoryIndex {
  data: ArmoryData;
  items: Map<string, ArmoryItem>;
  sets: Map<string, ArmorySet>;
  formations: Map<string, Formation>;
  inscriptions: Map<string, Inscription>;
}

export function armoryIndex(data: ArmoryData): ArmoryIndex {
  return {
    data,
    items: new Map(data.items.map((i) => [i.id, i])),
    sets: new Map(data.sets.map((s) => [s.id, s])),
    formations: new Map(data.formations.map((f) => [f.id, f])),
    inscriptions: new Map([...data.formations.flatMap((f) => f.inscriptions), ...data.common].map((i) => [i.id, i])),
  };
}

// ---------------------------------------------------------------- stats

export const TROOPS = ['infantry', 'cavalry', 'archer', 'siege'] as const;
export type Troop = (typeof TROOPS)[number];
export const TROOP_STATS = ['attack', 'defense', 'health', 'march_speed'] as const;
export type TroopStat = (typeof TROOP_STATS)[number];

export interface ActiveSet {
  set: ArmorySet;
  /** pieces worn */
  count: number;
  /** the bonuses it reached */
  bonuses: ArmorySet['bonuses'];
}

/** Every stat of the worn items (with their crits) and the set bonuses they reach, summed by key. */
export function gearTotals(index: ArmoryIndex, gear: Gear): { stats: Record<string, number>; sets: ActiveSet[] } {
  const stats: Record<string, number> = {};
  const add = (values: Record<string, number>) => {
    for (const [key, value] of Object.entries(values)) stats[key] = (stats[key] ?? 0) + value;
  };
  const worn = new Set<string>();
  for (const slot of GEAR_SLOTS) {
    const piece = gear[slot];
    const item = piece && index.items.get(piece.item);
    if (!item) continue;
    add(piece.crit ? item.crit : item.stats);
    worn.add(item.id);
  }
  const sets: ActiveSet[] = [];
  for (const set of index.data.sets) {
    const count = set.pieces.filter((id) => worn.has(id)).length;
    if (!count) continue;
    const bonuses = set.bonuses.filter((b) => b.count <= count);
    bonuses.forEach((b) => add(b.stats));
    sets.push({ set, count, bonuses });
  }
  return { stats, sets };
}

/** a stat of one troop type: its own and the troop_* one for every type, to one decimal */
export function troopStat(stats: Record<string, number>, troop: Troop, stat: TroopStat): number {
  return Math.round(((stats[`${troop}_${stat}`] ?? 0) + (stats[`troop_${stat}`] ?? 0)) * 10) / 10;
}

/** whose stats the card shows: the march type's troops, siege for siege; a rally, garrison or mix the strongest */
export function troopOf(kind: MarchKind | '', stats: Record<string, number>): Troop {
  if (kind === 'infantry' || kind === 'cavalry' || kind === 'archer') return kind;
  if (kind === 'engineering') return 'siege';
  const sum = (troop: Troop) => troopStat(stats, troop, 'attack') + troopStat(stats, troop, 'defense') + troopStat(stats, troop, 'health');
  return (['infantry', 'cavalry', 'archer'] as const).reduce((best, troop) => (sum(troop) > sum(best) ? troop : best));
}

/** the crit badge of an item: the troops of its march, red like in the game */
export function critIcon(troop: ItemTroop): string {
  return `/static/guides/crit/${troop}.webp`;
}

/** I–V */
export function roman(level: number): string {
  return ['', 'I', 'II', 'III', 'IV', 'V'][level] ?? '';
}

/** The catalog, loaded once on the first card or editor that needs it (browser only). */
@Injectable({ providedIn: 'root' })
export class ArmoryApi {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly wanted = signal(false);
  private readonly data = httpResource<ArmoryData>(() => (this.isBrowser && this.wanted() ? '/api/armory/' : undefined));
  readonly index = computed(() => (this.data.hasValue() ? armoryIndex(this.data.value()) : null));
  readonly failed = computed(() => !!this.data.error());

  load(): void {
    this.wanted.set(true);
    if (this.data.error()) this.data.reload();
  }
}

/** The sets whose bonuses are reached, with the game's text of each bonus ("Cavalry Attack +5%") */
export function reachedSets(sets: ActiveSet[]): { id: string; name: string; count: number; total: number; bonuses: string[] }[] {
  return sets
    .filter((s) => s.bonuses.length)
    .map((s) => ({
      id: s.set.id,
      name: s.set.name,
      count: s.count,
      total: s.set.pieces.length,
      bonuses: s.bonuses.map((b) => b.text),
    }));
}

/** the in-game tag of a march's troops – the crit badge of its items */
export type ItemTroop = 'infantry' | 'cavalry' | 'archer' | 'engineering' | 'leadership';

/**
 * The crit badge of the march's items: the tag of its troops (Gether 12. 10. 2026: "krity podľa typu marchu"); a rally
 * or garrison the troops its equipment raises most, a leadership march its own tag.
 */
export function marchTroop(kind: MarchKind | '', stats: Record<string, number>): ItemTroop {
  if (kind === 'infantry' || kind === 'cavalry' || kind === 'archer' || kind === 'engineering' || kind === 'leadership') {
    return kind;
  }
  const troop = troopOf(kind, stats);
  return troop === 'siege' ? 'engineering' : troop;
}

/** how much an item gives one troop type: its ATK, DEF and HP for it (with the troop_* ones) – the picker's order */
export function itemScore(item: ArmoryItem, troop: Troop): number {
  return troopStat(item.stats, troop, 'attack') + troopStat(item.stats, troop, 'defense') + troopStat(item.stats, troop, 'health');
}
