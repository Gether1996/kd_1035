import { httpResource } from '@angular/common/http';
import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  PLATFORM_ID,
  ViewContainerRef,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { SiteUpdate } from '../../core/site-update';
import {
  ArmoryApi,
  ArmoryIndex,
  Formation,
  Gear,
  INSCRIPTION_RARITIES,
  Inscription,
  ItemTroop,
  buildOf,
  critIcon,
  gearTotals,
  marchTroop,
} from '../../core/armory';
import { Auth, SVIP } from '../../core/auth';
import { I18n } from '../../core/i18n/i18n';
import { INSTANCE } from '../../core/instance';
import { monthStyle } from '../../core/i18n/dates';
import { March } from '../../core/kvk-api';
import { MarchCommander, MarchesApi, marchCommandersUrl } from '../../core/marches-api';
import { FormationIcon } from '../../shared/formation-icon';
import { shortGameNumber } from '../../shared/game-number';
import { GearGrid } from '../../shared/gear-grid';
import { Icon } from '../../shared/icon';
import { lastAnswer } from '../../shared/last-answer';
import { reloadOnReturn } from '../../shared/reload-on-return';
import { Reveal } from '../../shared/reveal';
import { StatBars } from '../../shared/stat-bars';
import { StatRow, statRows } from '../../shared/stat-label';
import { balancedColumns, centredLastRow } from './columns';
import type { Showcase } from './showcase-image';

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
  stats: StatRow[];
}

/**
 * "Prehľad účtu" on /marches (?tab=account, Gether 10. 11. 2026 – Smrťák's idea: "aby ti tie stránky urobili taký report"):
 * the player's account at a glance – the name, VIP, power, kill points and the highest acclaim written down on /account,
 * then every march as a column side by side: the commanders, the equipment like the game's screen, the inscriptions
 * (gold first), the formation and the armament bonuses (All DMG only when not 0). As many columns as fit – up to seven
 * on a wide screen, one or two on a phone –, the rows about equally long (seven are 4 + 3, not 6 + 1); the parts line up
 * across the columns of a row (CSS subgrid). "Obrázok na pochválenie" draws the same as a PNG for Discord. The player's
 * own data only, read in the browser.
 */
@Component({
  selector: 'app-account-overview',
  imports: [RouterLink, FormationIcon, GearGrid, Icon, Reveal, StatBars],
  templateUrl: './account-overview.html',
  styleUrl: './account-overview.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AccountOverview {
  protected readonly auth = inject(Auth);
  protected readonly i18n = inject(I18n);
  protected readonly t = computed(() => this.i18n.t().playersMarches.account);
  protected readonly m = computed(() => this.i18n.t().marches);
  private readonly update = inject(SiteUpdate);
  private readonly armory = inject(ArmoryApi);
  protected readonly index = this.armory.index;
  protected readonly short = shortGameNumber;

  private readonly data = inject(MarchesApi).list();
  /** asked again on the return without a signal: the showcase stays */
  private readonly answer = lastAnswer(this.data);
  protected readonly loaded = computed(() => !!this.answer() || !!this.data.error());
  protected readonly failed = computed(() => !this.answer() && !!this.data.error());
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly commanderData = httpResource<MarchCommander[]>(() => (this.isBrowser ? marchCommandersUrl : undefined));
  /** or they will not come: initials then */
  protected readonly portraitsReady = computed(() => this.commanderData.hasValue() || !!this.commanderData.error());
  private readonly portraits = computed(
    () => new Map((this.commanderData.hasValue() ? this.commanderData.value() : []).map((c) => [c.name, c.icon])),
  );

  /** "VIP 18" … the numbers the player wrote down; '' each when not */
  protected readonly user = computed(() => this.auth.user());
  protected readonly vip = computed(() => {
    const vip = this.user()?.vip;
    return vip == null ? '' : vip === SVIP ? 'SVIP' : `VIP ${vip}`;
  });
  /** Discord's avatar comes at 64 px; the showcase draws it twice as big */
  protected readonly avatar = computed(() => (this.user()?.avatar_url ?? '').replace(/\?size=64$/, '?size=256'));
  protected readonly updated = computed(() => {
    const at = this.user()?.stats_updated_at;
    if (!at) return '';
    const day = new Intl.DateTimeFormat(this.i18n.locale(), { day: 'numeric', month: monthStyle(this.i18n.locale()), year: 'numeric' });
    return this.t().updated.replace('{date}', day.format(new Date(at)));
  });

  protected readonly columns = computed<Column[]>(() => {
    const answer = this.answer();
    if (!answer) return [];
    const index = this.index();
    const portraits = this.portraits();
    return [...answer.marches]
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
        // a bonus over its cap is red on Prehľad marchov, where it is corrected; here it is full
        stats: statRows(this.m(), march).map((s) => ({ ...s, over: false })),
        };
      });
  });

  /** the width for the marches, null until measured */
  private readonly width = signal<number | null>(null);
  protected readonly cols = computed(() => {
    const width = this.width();
    if (!width) return null;
    // two side by side on a phone, from a tablet on 210 px each (account-overview.scss)
    return width < 560 ? balancedColumns(this.columns().length, width, 140, 10) : balancedColumns(this.columns().length, width, 210, 14);
  });
  /** a shorter last row in the middle */
  protected readonly lastRow = computed(() => {
    const cols = this.cols();
    return cols ? centredLastRow(this.columns().length, cols) : null;
  });

  private readonly pictureHost = viewChild.required('pictureHost', { read: ViewContainerRef });
  protected readonly pictureOpen = signal(false);

  constructor() {
    reloadOnReturn(() => this.data.reload()); // a march changed on another device
    this.armory.load();
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      // at once, so the rows do not regroup under the player's eyes
      this.width.set(host.clientWidth);
      if (typeof ResizeObserver === 'undefined') return;
      const observer = new ResizeObserver(([entry]) => this.width.set(entry.contentRect.width));
      observer.observe(host);
      destroyRef.onDestroy(() => observer.disconnect());
    });
  }

  /** the picture of the account to show off with; its code loads with the first click */
  protected async openPicture(event: Event): Promise<void> {
    if (this.pictureOpen()) return;
    const opener = event.currentTarget as HTMLElement;
    this.pictureOpen.set(true);
    try {
      const { ShowcaseDialog } = await import('./showcase-dialog');
      const data = this.showcase();
      const ref = this.pictureHost().createComponent(ShowcaseDialog);
      ref.setInput('data', data);
      ref.instance.closed.subscribe(() => {
        ref.destroy();
        this.pictureOpen.set(false);
        opener.focus();
      });
    } catch {
      // offline or a new build without the chunk: the button works again
      this.pictureOpen.set(false);
      this.update.partMissing();
    }
  }

  private showcase(): Showcase {
    const x = this.t();
    const user = this.user()!;
    const name = user.ingame_name || user.name;
    return {
      name,
      second: user.name === name ? '' : user.name,
      vip: this.vip(),
      avatar: this.avatar(),
      // a number not written down is nothing to show off with
      stats: [
        { label: x.power, value: user.power != null ? shortGameNumber(user.power * 1_000_000) : '' },
        { label: x.kp, value: user.kill_points != null ? shortGameNumber(user.kill_points) : '' },
        { label: x.acclaim, value: user.highest_acclaim != null ? shortGameNumber(user.highest_acclaim) : '' },
      ].filter((s) => s.value),
      marches: this.columns().map((c) => ({
        commanders: c.commanders,
        gear: c.gear,
        crit: critIcon(c.crit),
        formation: c.formation,
        inscriptions: c.inscriptions,
        stats: c.stats,
      })),
      items: this.index()!.items,
      footer: `${INSTANCE.siteName} · ${location.host}`,
    };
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
