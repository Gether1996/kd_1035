import { httpResource } from '@angular/common/http';
import { isPlatformBrowser } from '@angular/common';
import { ChangeDetectionStrategy, Component, PLATFORM_ID, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  ArmoryApi,
  ArmoryIndex,
  ArmoryItem,
  Formation,
  Gear,
  INSCRIPTION_RARITIES,
  ITEM_RARITIES,
  Inscription,
  ItemTroop,
  buildOf,
  gearTotals,
  marchTroop,
  roman,
} from '../../core/armory';
import { Auth, SVIP } from '../../core/auth';
import { I18n } from '../../core/i18n/i18n';
import { monthStyle } from '../../core/i18n/dates';
import { ARMAMENT_STATS, DAMAGE_ICON, March, marchIcon, reachableCap } from '../../core/kvk-api';
import { MarchCommander, MarchesApi, marchCommandersUrl } from '../../core/marches-api';
import { FormationIcon } from '../../shared/formation-icon';
import { shortGameNumber } from '../../shared/game-number';
import { GearGrid } from '../../shared/gear-grid';
import { Icon, IconName } from '../../shared/icon';
import { Reveal } from '../../shared/reveal';
import { formatBonus, statLabel } from '../../shared/stat-label';

/** one march as a column of the overview */
interface Column {
  march: March;
  /** `lead` + `last` = the name: its last word and the crown or the skills stay on one line */
  commanders: { name: string; lead: string; last: string; skills: string; src: string | undefined }[];
  gear: Gear;
  formation: Formation | null;
  /** the crit badge of every item: the march's troops */
  crit: ItemTroop;
  inscriptions: Inscription[];
  /** `fill` 0–1: how close the bonus is to its cap (HP and All DMG share the armaments, reachableCap), `max` = there */
  stats: { key: string; label: string; value: string; fill: number; max: boolean }[];
}

/** one of the best items of the account: the item, how far it is awakened, its crit badge */
interface Piece {
  item: ArmoryItem;
  iconic: number;
  numeral: string;
  crit: ItemTroop | null;
}

/** the best items shown under the account */
const BEST_PIECES = 10;

/**
 * "Prehľad účtu" on /marche (?tab=ucet, Gether 10. 11. 2026 – Smrťák's idea: "aby ti tie stránky urobili taký report"):
 * the player's account at a glance – the name, VIP, power, kill points and the highest acclaim written down on /ucet,
 * the numbers of the whole collection, the commanders with expertise and the best items (Gether 22. 12. 2026: "taký
 * riadny showcase všetkého, čo mám"), then every march as a column side by side: the commanders, the equipment like the game's screen, the inscriptions
 * (gold first), the formation and the armament bonuses (All DMG only when not 0). As many columns as fit – up to seven
 * on an ultrawide screen, one or two on a phone; the parts line up across the columns of a row (CSS subgrid). The
 * player's own data only, read in the browser.
 */
@Component({
  selector: 'app-account-overview',
  imports: [RouterLink, FormationIcon, GearGrid, Icon, Reveal],
  templateUrl: './account-overview.html',
  styleUrl: './account-overview.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountOverview {
  protected readonly auth = inject(Auth);
  protected readonly i18n = inject(I18n);
  protected readonly t = computed(() => this.i18n.t().playersMarches.account);
  protected readonly m = computed(() => this.i18n.t().marches);
  private readonly armory = inject(ArmoryApi);
  protected readonly index = this.armory.index;
  protected readonly icon = marchIcon;
  protected readonly damageIcon = DAMAGE_ICON;
  protected readonly short = shortGameNumber;
  protected readonly svip = SVIP;

  private readonly data = inject(MarchesApi).list();
  protected readonly loaded = computed(() => this.data.hasValue() || !!this.data.error());
  protected readonly failed = computed(() => !!this.data.error());
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly commanderData = httpResource<MarchCommander[]>(() => (this.isBrowser ? marchCommandersUrl : undefined));
  private readonly portraits = computed(
    () => new Map((this.commanderData.hasValue() ? this.commanderData.value() : []).map((c) => [c.name, c.icon])),
  );

  /** "VIP 18" … the numbers the player wrote down; '' each when not */
  protected readonly user = computed(() => this.auth.user());
  /** Discord's avatar comes at 64 px; the showcase draws it twice as big */
  protected readonly avatar = computed(() => (this.user()?.avatar_url ?? '').replace(/\?size=64$/, '?size=256'));
  protected readonly updated = computed(() => {
    const at = this.user()?.stats_updated_at;
    if (!at) return '';
    const day = new Intl.DateTimeFormat(this.i18n.locale(), { day: 'numeric', month: monthStyle(this.i18n.locale()), year: 'numeric' });
    return this.t().updated.replace('{date}', day.format(new Date(at)));
  });

  protected readonly columns = computed<Column[]>(() => {
    if (!this.data.hasValue()) return [];
    const index = this.index();
    const portraits = this.portraits();
    return [...this.data.value().marches]
      .sort((a, b) => a.position - b.position)
      .map((march) => {
        const build = buildOf(march);
        return {
        march,
        gear: build.gear,
        formation: index?.formations.get(build.formation) ?? null,
        crit: marchTroop(march.kind, index ? gearTotals(index, build.gear).stats : {}),
        commanders: [
          { name: march.primary, skills: march.primary_skills ?? '' },
          { name: march.secondary, skills: march.secondary_skills ?? '' },
        ]
          .filter((c) => c.name)
          .map((c) => {
            const cut = c.name.lastIndexOf(' ') + 1;
            return { ...c, lead: c.name.slice(0, cut), last: c.name.slice(cut), src: portraits.get(c.name) };
          }),
        inscriptions: index ? this.inscriptionsOf(march, index) : [],
        // All DMG at 0 % is no bonus at all (Gether 11. 11. 2026: "all dmg pokiaľ je 0 % tak neukazuj")
        stats: ARMAMENT_STATS.filter((key) => march[key] != null && !(key === 'damage' && !march[key])).map((key) => ({
          key,
          label: statLabel(this.m(), march.kind, key),
          value: formatBonus(march[key]!, this.m().decimal),
          fill: Math.min(march[key]! / reachableCap(key, march), 1),
          max: march[key]! >= reachableCap(key, march),
        })),
        };
      });
  });

  /** the commanders with every skill at 5, each once, in the order of the marches */
  protected readonly experts = computed(() => {
    const all = this.columns().flatMap((c) => c.commanders).filter((c) => c.skills === '5555');
    return all.filter((c, i) => all.findIndex((other) => other.name === c.name) === i);
  });

  /** every worn item of every march */
  private readonly worn = computed<Piece[]>(() => {
    const index = this.index();
    if (!index) return [];
    return this.columns().flatMap((c) =>
      Object.values(c.gear).flatMap((piece) => {
        const item = index.items.get(piece.item);
        return item ? [{ item, iconic: piece.iconic, numeral: roman(piece.iconic), crit: piece.crit ? c.crit : null }] : [];
      }),
    );
  });

  /** the legendary items, the most awakened first, then those with a crit; an item worn by more marches once */
  protected readonly pieces = computed(() => {
    const best = this.worn()
      .filter((p) => p.item.rarity === ITEM_RARITIES[0])
      .sort((a, b) => b.iconic - a.iconic || +!!b.crit - +!!a.crit);
    return best.filter((p, i) => best.findIndex((other) => other.item.id === p.item.id) === i).slice(0, BEST_PIECES);
  });

  /** the numbers of the whole account; what the player has none of is left out */
  protected readonly trophies = computed(() => {
    const labels = this.t().trophies;
    const worn = this.worn();
    const list: { key: string; icon: IconName; label: string; count: number }[] = [
      { key: 'expertise', icon: 'crown', label: labels.expertise, count: this.experts().length },
      { key: 'legendary', icon: 'gem', label: labels.legendary, count: worn.filter((p) => p.item.rarity === ITEM_RARITIES[0]).length },
      { key: 'iconic', icon: 'flame', label: labels.iconic, count: worn.filter((p) => p.iconic).length },
      { key: 'crit', icon: 'swords', label: labels.crit, count: worn.filter((p) => p.crit).length },
      {
        key: 'gold',
        icon: 'scroll-text',
        label: labels.gold,
        count: this.columns().flatMap((c) => c.inscriptions).filter((i) => i.rarity === INSCRIPTION_RARITIES[0]).length,
      },
    ];
    return list.filter((entry) => entry.count);
  });

  constructor() {
    this.armory.load();
  }

  /** gold first, then blue and white, like the game's overview of a march */
  private inscriptionsOf(march: March, index: ArmoryIndex): Inscription[] {
    const order = (i: Inscription) => INSCRIPTION_RARITIES.indexOf(i.rarity);
    return buildOf(march)
      .inscriptions.map((id) => index.inscriptions.get(id))
      .filter((i): i is Inscription => !!i)
      .sort((a, b) => order(a) - order(b) || a.name.localeCompare(b.name));
  }

  protected initials(name: string): string {
    return name
      .split(/\s+/)
      .map((part) => part[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();
  }
}
