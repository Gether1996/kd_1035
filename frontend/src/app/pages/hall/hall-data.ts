import { Lang } from '../../core/i18n/langs';
import { IconName } from '../../shared/icon';

export type HallCategory = 'forts' | 'kp' | 'rally' | 'garrison' | 'helper' | 'diplomat' | 'equipment' | 'mascot' | 'zero';

/**
 * "Najlepšia výbava" (3. 11. 2026): the place is the troop type, not a rank – place 1 infantry, 2 cavalry, 3 archers,
 * the order of EQUIPMENT_KINDS of Top 5 equip (kept here, so the home teaser does not load the scoring)
 */
export const EQUIPMENT_TROOPS = ['infantry', 'cavalry', 'archer'] as const;
export type EquipmentTroop = (typeof EQUIPMENT_TROOPS)[number];

/** what the hall's data keep as the reason of a place of the best equipment (marches.build.troops of sk.ts and cs.ts –
 *  not imported: the page would load both whole dictionaries) */
export const TROOP_NOTES: Record<EquipmentTroop, { note_sk: string; note_cs: string }> = {
  infantry: { note_sk: 'pechota', note_cs: 'pěchota' },
  cavalry: { note_sk: 'jazda', note_cs: 'jízda' },
  archer: { note_sk: 'lukostrelci', note_cs: 'lukostřelci' },
};

/** the troop type of a place of the best equipment */
export const troopOfPlace = (place: number): EquipmentTroop | null => EQUIPMENT_TROOPS[place - 1] ?? null;

/** a filled place, as /api/hall/ sends it */
export interface HallEntry {
  id: number;
  category: HallCategory;
  place: number;
  name: string;
  /** the player's Discord avatar ('' for a name alone) */
  avatar_url: string;
  /** the uploaded photo ('' without one) */
  photo: string;
  note: { sk: string; cs: string };
  /** forts of the last week, kill points of the last KvK – as the superadmin wrote it ("250", "1.37B"), '' = none */
  count: string;
  // the superadmin's only – what the editor fills in again
  player?: number | null;
  custom_name?: string;
  note_sk?: string;
  note_cs?: string;
  /** changes with every save of the place – sent back as ?seen= */
  version?: string;
}

/** a place of an archived hall (Sieň legiend) – names and numbers as they were, no picture */
export interface HallArchiveEntry {
  category: HallCategory;
  place: number;
  name: string;
  count: string;
  note: { sk: string; cs: string };
}

/** "KvK 3", "Týždeň 44" – the hall copied before the superadmin rewrote it (3. 11. 2026) */
export interface HallArchive {
  id: number;
  label: string;
  /** the week of an archived fort ranking (YYYY-MM-DD), null otherwise */
  week_from?: string | null;
  week_to?: string | null;
  created_at: string;
  entries: HallArchiveEntry[];
}

/** the week of the fort destroyers (Gether 7. 11. 2026); the superadmin also whether it was posted to Discord */
export interface FortsWeek {
  from: string | null;
  to: string | null;
  published_at?: string | null;
  /** DISCORD_HALL_WEBHOOK_URL is set on the server */
  webhook?: boolean;
}

export interface HallData {
  entries: HallEntry[];
  forts_week?: FortsWeek;
  /** the archived halls, newest first */
  archive?: HallArchive[];
  /** the superadmin's only: how many places each category has */
  places?: Record<HallCategory, number>;
}

/**
 * the categories with a top 3 – the wide columns on the raised step (Gether 28. 10. 2026: "nech je to motivačné");
 * the best equipment has its three troop types there the same way
 */
export const TRIOS: HallCategory[] = ['forts', 'kp', 'equipment'];

/** the pedestals in the order of the hall (the mascots have their own corner) */
export const HONOURS: HallCategory[] = ['forts', 'kp', 'equipment', 'rally', 'garrison', 'helper', 'diplomat'];

/** every category in the order of the editor and the archive: the pedestals, then the two corners */
export const HALL_ORDER: HallCategory[] = [...HONOURS, 'zero', 'mascot'];

export const HALL_ICONS: Record<HallCategory, IconName> = {
  forts: 'castle',
  kp: 'swords',
  rally: 'flag',
  garrison: 'shield',
  helper: 'hand-helping',
  diplomat: 'handshake',
  equipment: 'gem',
  mascot: 'laugh',
  zero: 'skull',
};

/** the picture of a place: the uploaded photo, else the Discord avatar a size larger, else none (the initial shows) */
export function portrait(entry: HallEntry): string {
  return entry.photo || entry.avatar_url.replace('size=64', 'size=256');
}

/** "27. 10. – 2. 11. 2026", in English "27 Oct – 2 Nov 2026" – a week of the fort destroyers; '' without both days */
export function weekRange(from: string | null | undefined, to: string | null | undefined, lang: Lang = 'sk'): string {
  if (!from || !to) return '';
  if (lang === 'en') {
    const day = (iso: string, year: boolean) =>
      new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC', ...(year && { year: 'numeric' }) }).format(new Date(iso));
    return `${day(from, from.slice(0, 4) !== to.slice(0, 4))} – ${day(to, true)}`;
  }
  const [a, b] = [from, to].map((iso) => iso.split('-').map(Number));
  return `${a[2]}. ${a[1]}.${a[0] !== b[0] ? ` ${a[0]}` : ''} – ${b[2]}. ${b[1]}. ${b[0]}`;
}

/** "3. novembra 2026" – the day an archive was saved */
export function archiveDate(iso: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso));
}
