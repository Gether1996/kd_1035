import { isPlatformBrowser } from '@angular/common';
import { HttpClient, httpResource } from '@angular/common/http';
import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import type { ArmamentPiece, Gear } from './armory';
import type { MarchChange } from './marches-api';

/** a player signs up for rally and garrison separately, each with its own army (Gether 11. 10. 2026) */
export type KvkRole = 'rally' | 'garrison';
export const KVK_ROLES: KvkRole[] = ['rally', 'garrison'];
/** the troops of a sign-up's army – its bonuses are read as theirs (Gether 11. 10. 2026) */
export const KVK_KINDS: MarchKind[] = ['infantry', 'cavalry', 'archer'];

/** the survey of the sign-up form (Gether 20. 10. 2026): how much the player puts into the KvK – one, a rough guess */
export type KvkBudget = 'to50' | 'to100' | 'to200' | 'over200';
export const KVK_BUDGETS: KvkBudget[] = ['to50', 'to100', 'to200', 'over200'];
/** …and when they are online – any of them (backend models.KVK_ONLINE) */
export type KvkOnline = 'first_zone' | 'mornings' | 'afternoons' | 'evenings' | 'nights' | 'weekends' | 'on_call';
export const KVK_ONLINE: KvkOnline[] = ['first_zone', 'mornings', 'afternoons', 'evenings', 'nights', 'weekends', 'on_call'];
/** a sign-up from before the survey has neither */
export const surveyMissing = (signup: Pick<KvkSignup, 'budget' | 'online'>) => !signup.budget || !signup.online?.length;

/** filled in exactly like a march (Gether 11. and 12. 10. 2026): the army of March plus the role and a note */
export interface KvkSignup extends Omit<March, 'position'> {
  role: KvkRole;
  /** up to two sign-ups per role (Gether 22. 10. 2026): the first or the second */
  slot: 1 | 2;
  note: string;
  /** the survey ('' and [] for a sign-up from before it) */
  budget: KvkBudget | '';
  online: KvkOnline[];
  updated_at: string;
  /** for reviewers */
  player?: { id: number; name: string; ingame_name: string; avatar_url: string; discord_id: string | null };
  /** for reviewers: the player's marches from /account */
  marches?: March[];
}

export type MarchKind =
  | 'infantry'
  | 'cavalry'
  | 'archer'
  | 'leadership'
  | 'engineering'
  | 'garrison'
  | 'conquering';
export const MARCH_KINDS: MarchKind[] = [
  'infantry',
  'cavalry',
  'archer',
  'leadership',
  'engineering',
  'garrison',
  'conquering',
];
/** the specialty icons of the guides (backend guides/static/guides/specialties) – the troop tags in the colours of
 * their troops like the game's Armament Info: infantry blue, cavalry green, archers red (Gether 11. 11. 2026) */
export const marchIcon = (kind: MarchKind) => `/static/guides/specialties/${kind}.webp`;
/** All DMG – the orange burst of the game, next to the troop tags of the bonuses */
export const DAMAGE_ICON = '/img/stats/all-damage.svg';

/** the armament bonuses of a march (whole %, rounded up – Gether 11. 10. 2026), read as the bonuses of its troop type */
export const ARMAMENT_STATS = ['attack', 'defense', 'health', 'damage'] as const;
export type ArmamentStat = (typeof ARMAMENT_STATS)[number];
/**
 * The most an armament bonus can be (Gether 19. 10. 2026: "14 % atk, def, HP a 8 % all dmg"): more is a typo – red
 * like a wrong pair, and the KvK evaluation counts the cap. The same numbers as ARMAMENT_CAPS in backend
 * accounts/pair_check.py.
 */
export const ARMAMENT_CAPS: Record<ArmamentStat, number> = { attack: 14, defense: 14, health: 14, damage: 8 };
export type Bonuses = Partial<Record<ArmamentStat, number | null>>;
/**
 * HP and All DMG share the four armaments (Gether 22. 12. 2026: "maximálne 4 × 3,5 HP, ale jedno z toho môže nahradiť
 * all dmg … čiže tie maximá nie sú naraz 14 a 8"): each gives either up to 3.5 % HP or up to 2 % All DMG. The same
 * numbers as in backend accounts/pair_check.py.
 */
export const SHARED_ARMAMENTS = 4;
export const PER_ARMAMENT = { health: 3.5, damage: 2 } as const;
/** how many armaments a bonus needs at least; a hair less, so 10.5 / 3.5 never becomes four */
const armamentsFor = (stat: keyof typeof PER_ARMAMENT, army: Bonuses) => Math.ceil((army[stat] ?? 0) / PER_ARMAMENT[stat] - 1e-9);
/** the armament bonuses of a march or a sign-up over their cap; HP and All DMG each within it but not both at once:
 * the two of them */
export function overCaps(army: Bonuses): ArmamentStat[] {
  const over = ARMAMENT_STATS.filter((stat) => (army[stat] ?? 0) > ARMAMENT_CAPS[stat]);
  if (over.includes('health') || over.includes('damage')) return over;
  const needed = armamentsFor('health', army) + armamentsFor('damage', army);
  return needed > SHARED_ARMAMENTS ? [...over, 'health', 'damage'] : over;
}
/** the most a bonus can still be next to the other one that shares its armaments */
export function reachableCap(stat: ArmamentStat, army: Bonuses): number {
  if (stat !== 'health' && stat !== 'damage') return ARMAMENT_CAPS[stat];
  const taken = armamentsFor(stat === 'health' ? 'damage' : 'health', army);
  // one at least: a pair that cannot be is told in red elsewhere (overCaps)
  return Math.max(1, SHARED_ARMAMENTS - taken) * PER_ARMAMENT[stat];
}
/** the inscriptions of the armaments by colour, the rarest first */
export const INSCRIPTIONS = ['gold', 'blue', 'white'] as const;
export type MarchStat = (typeof ARMAMENT_STATS)[number] | (typeof INSCRIPTIONS)[number];
export const MARCH_STATS: MarchStat[] = [...ARMAMENT_STATS, ...INSCRIPTIONS];
/** All DMG may stay empty in a march: it is saved as 0 (Gether 11. 10. 2026) */
export const OPTIONAL_STATS: MarchStat[] = ['damage'];
/** required in a march (0 counts) – marches saved before they were required may still lack them; the inscription
 * counts come from the inscriptions clicked together (Gether 12. 10. 2026) */
export const REQUIRED_STATS: MarchStat[] = ['attack', 'defense', 'health'];
/** at most two digits */
export const STAT_MAX = 99;

export interface March extends Partial<Record<MarchStat, number | null>> {
  id: number;
  position: number;
  kind: MarchKind | '';
  /** commander names (backend guides/roster.py), '' = not chosen; the stats are null when not filled in */
  primary: string;
  secondary: string;
  /** the commanders' skill levels, four digits 1–5 (5555 = expertise) – a march only */
  primary_skills?: string;
  secondary_skills?: string;
  /** the build clicked together on /marches (core/armory.ts); missing in an older response */
  gear?: Gear;
  formation?: string;
  inscriptions?: string[];
  /**
   * The KvK evaluation does not score its pair: 'solo' = no secondary commander, 'unknown' = the pair (in this order)
   * is not in its table. Sent to the player and the superuser only (Gether 14. 10. 2026), missing for anyone else.
   */
  pair_problem?: 'solo' | 'unknown' | null;
  /** how to fix an 'unknown' pair: swap = the other order is scored (no points are ever sent) – the same people only */
  pair_hint?: { swap: boolean } | null;
  /** the formations its primary commander should lead with, when the march uses another one – the same people only */
  formation_problem?: string[] | null;
  /** the armament bonuses over their cap (ARMAMENT_CAPS, any type) – the same people only; a sign-up: its player, R4 */
  stats_problem?: ArmamentStat[] | null;
  /** not filled in: 'gear' = no item, 'armaments' = no formation and inscription or no ATK/DEF/HP (any type, Gether
   *  30. 10. 2026) – the same people only */
  gear_problem?: ('gear' | 'armaments')[] | null;
  /** the armaments with two gold or blue inscriptions, saved before v1.56.6 allowed one (any type, Gether 3. 11. 2026) –
   *  the same people only */
  inscription_problem?: ArmamentPiece[] | null;
}

/**
 * A march with a pair, a formation or an armament bonus the KvK evaluation does not like – the server says so to the
 * superuser and to the player about their own (Gether 14. and 19. 10. 2026); for anyone else the fields are missing
 */
export const marchHasProblem = (march: March): boolean =>
  !!march.pair_problem ||
  !!march.formation_problem?.length ||
  !!march.stats_problem?.length ||
  !!march.gear_problem?.length ||
  !!march.inscription_problem?.length;

/** a sign-up shown and edited like a march (MarchBuild, BuildEditor) */
export const asMarch = (signup: KvkSignup): March => ({ ...signup, position: 0 });

/** every sign-up for the reviewers, with what scores the equipment ("Top 3" per troop type, Gether 23. 10. 2026) */
export interface KvkSignupList {
  signups: KvkSignup[];
  /** the equipment and armament variables of the KvK evaluation; missing in an older response */
  settings?: Record<string, unknown>;
  /** approved, active players without a sign-up (round of 2. 11. 2026); missing in an older response */
  unsigned?: UnsignedPlayer[];
}

export interface UnsignedPlayer {
  id: number;
  name: string;
  ingame_name: string;
  /** null = a player without Discord, written to in the game */
  discord_id: string | null;
  avatar_url: string;
}

/** No rounds: a sign-up stays until the player or the superuser withdraws it (Gether 11. 10. 2026). */
export interface KvkState {
  /** the player's sign-ups: rally before garrison, the first before the second (up to two per role) */
  signups: KvkSignup[];
  /** signed in with Discord */
  player: boolean;
  ingame_name: string;
  /** may sign up – a new player waits for the superadmin */
  approved: boolean;
  reviewer: boolean;
  superuser: boolean;
}

/** the form of a sign-up (PUT); its build goes with saveBuild (PATCH) */
export interface SignupForm {
  /** the sign-up being changed (409 when another one took its place); null = a new one – 409 when one is there already,
   * from another device */
  id: number | null;
  ingame_name: string;
  role: KvkRole;
  slot: 1 | 2;
  kind: MarchKind | '';
  primary: string;
  secondary: string;
  primary_skills: string;
  secondary_skills: string;
  note: string;
  budget: KvkBudget;
  online: KvkOnline[];
}

/** the switches of a player in Hráči (/players) */
export type PlayerFlag = 'reviewer' | 'approved' | 'evaluation_settings' | 'violations_manager' | 'inactive';

export interface ReviewerRow {
  id: number;
  name: string;
  ingame_name: string;
  avatar_url: string;
  /** R4: sees every KvK sign-up and every player's marches */
  reviewer: boolean;
  /** adds marches and KvK sign-ups */
  approved: boolean;
  /** hidden in the superadmin's list until "Zobraziť neaktívnych" (Gether 20. 10. 2026) – nothing else */
  inactive: boolean;
  /** /evaluation (Gether 13. and 14. 10. 2026): the estimate with the variables (the published required acclaim
   * every approved player sees, 23. 10. 2026) */
  evaluation_settings: boolean;
  /** /violations – sees, adds and deletes yellow cards (Gether 18. 11. 2026) */
  violations_manager: boolean;
  superuser: boolean;
  /** without Discord – the superadmin gives a code for a new password and deletes one waiting (Gether 17. 10. 2026) */
  local?: boolean;
  /** the first sign-in */
  created_at: string;
  /** the last sign-in (null = never recorded) */
  last_login: string | null;
  /** how many marches the player has */
  marches: number;
  /** how many of them are red on /marches – a wrong pair or formation for the KvK evaluation */
  issues: number;
  /** the KvK sign-ups: 'garrison', 'rally' */
  kvk: string[];
}

/** KvK sign-ups (backend accounts/kvk_views.py); browser only, session + CSRF. */
@Injectable({ providedIn: 'root' })
export class KvkApi {
  private readonly http = inject(HttpClient);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  /** must run in an injection context; asked only for a signed-in player – `.reload()` after a change keeps the shown
   * value while it loads (a changed request would drop it and the page would remount its forms) */
  state(signedIn: () => boolean) {
    return httpResource<KvkState>(() => (this.isBrowser && signedIn() ? '/api/kvk/' : undefined));
  }

  /** the state once more, without touching what the page shows */
  loadState(): Promise<KvkState> {
    return firstValueFrom(this.http.get<KvkState>('/api/kvk/'));
  }

  saveSignup(form: SignupForm): Promise<KvkSignup> {
    return firstValueFrom(this.http.put<KvkSignup>('/api/kvk/signup/', form));
  }

  /** the player's sign-up of that role and slot – by its id too: the second one moves up to the place of a withdrawn first */
  withdraw(role: KvkRole, slot: 1 | 2, id: number): Promise<unknown> {
    return firstValueFrom(this.http.delete('/api/kvk/signup/', { params: { role, slot, id } }));
  }

  /** the build of the player's sign-up of that role and slot: equipment, formation, inscriptions, armament bonuses */
  saveBuild(role: KvkRole, slot: 1 | 2, change: MarchChange, id?: number): Promise<KvkSignup> {
    return firstValueFrom(this.http.patch<KvkSignup>('/api/kvk/signup/', { id, role, slot, ...change }));
  }

  /** every sign-up (reviewers and the superuser); must run in an injection context – `.reload()` after a change */
  signups(when: () => boolean) {
    return httpResource<KvkSignupList>(() => (this.isBrowser && when() ? '/api/kvk/signups/' : undefined));
  }

  /** the superuser withdraws someone's sign-up */
  deleteSignup(id: number): Promise<unknown> {
    return firstValueFrom(this.http.delete(`/api/kvk/signups/${id}/`));
  }

  reviewers(when: () => boolean) {
    return httpResource<{ players: ReviewerRow[]; auto_approve: boolean; power_locked: boolean }>(() =>
      this.isBrowser && when() ? '/api/kvk/reviewers/' : undefined,
    );
  }

  /** new players approved at their first sign-in, no Discord message to the superuser (superuser) */
  setAutoApprove(value: boolean): Promise<{ auto_approve: boolean }> {
    return firstValueFrom(
      this.http.put<{ auto_approve: boolean }>('/api/kvk/reviewers/auto-approve/', { auto_approve: value }),
    );
  }

  /** players cannot change their power on /account (superuser, Gether 18. 11. 2026) */
  setPowerLock(value: boolean): Promise<{ power_locked: boolean }> {
    return firstValueFrom(
      this.http.put<{ power_locked: boolean }>('/api/kvk/reviewers/power-lock/', { power_locked: value }),
    );
  }

  /** A one-off code for a new password of a player without Discord, valid 3 days (superuser). */
  resetCode(id: number): Promise<{ code: string; until: string }> {
    return firstValueFrom(this.http.post<{ code: string; until: string }>(`/api/kvk/reviewers/${id}/reset-code/`, null));
  }

  /** Deletes a player without Discord waiting for the approval – a bot or someone unknown (superuser). */
  deleteLocal(id: number): Promise<unknown> {
    return firstValueFrom(this.http.delete(`/api/kvk/reviewers/${id}/delete/`));
  }

  /** R4, the approval and the evaluation switches of a player (superuser) */
  setPlayer(id: number, change: Partial<Pick<ReviewerRow, PlayerFlag>>): Promise<{ id: number } & Record<PlayerFlag, boolean>> {
    return firstValueFrom(this.http.patch<{ id: number } & Record<PlayerFlag, boolean>>(`/api/kvk/reviewers/${id}/`, change));
  }
}
