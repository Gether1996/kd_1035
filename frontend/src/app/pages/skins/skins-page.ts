import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { Auth } from '../../core/auth';
import { I18n } from '../../core/i18n/i18n';
import { INSTANCE } from '../../core/instance';
import { MarchesApi } from '../../core/marches-api';
import { Seo } from '../../core/seo';
import { CopyLinkStatus } from '../../shared/copy-link';
import { Icon } from '../../shared/icon';
import { PageHeader } from '../../shared/page-header';
import {
  DEFAULT_LINEUP,
  MAX_MARCHES,
  PAIRS,
  Pair,
  SKINS,
  Skin,
  TROOPS,
  Troop,
  improvement,
  overall,
  pairFor,
  pairOf,
  skinOf,
} from './model';
import { SKIN_TEXTS } from './texts';

/** no skin at all, in the address and in the selects */
const NONE = 'none';
/** the skin most players have against the one of the coming Zenith of Power */
const DEFAULT_A = 'd8';
const DEFAULT_B = 'ch20';
/** a full bar; the biggest differences between two skins are around 14% */
const FULL_BAR = 0.12;
/** rows of the ranking before "show all" */
const SHORT_RANKING = 8;

const known = (id: string | undefined, fallback: string) => (id === NONE || skinOf(id) ? id! : fallback);

/**
 * /nastroje/skiny – two city skins compared for the player's marches (Gether 23. 12. 2026: "potrebujem ten tool na porovnanie
 * zenith skinov zapracovať ku nám na web", after Davor's City Skin Comparator). The arithmetic is in model.ts; the
 * whole choice is in the address (?a=d8&b=ch20&m=arthur-ivan.qin-yiss), so it can be sent to a friend.
 */
@Component({
  selector: 'app-skins-page',
  imports: [NgTemplateOutlet, RouterLink, Icon, PageHeader],
  templateUrl: './skins-page.html',
  styleUrl: './skins-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SkinsPage {
  readonly a = input<string>();
  readonly b = input<string>();
  readonly m = input<string>();

  protected readonly i18n = inject(I18n);
  private readonly router = inject(Router);
  private readonly injector = inject(Injector);
  private readonly doc = inject(DOCUMENT);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly auth = inject(Auth);
  private readonly own = inject(MarchesApi).list(() => !!this.auth.user());

  protected readonly x = computed(() => SKIN_TEXTS[this.i18n.lang()]);
  protected readonly none = NONE;
  protected readonly max = MAX_MARCHES;
  protected readonly troops = TROOPS;

  // set at once, the address follows (like the filter of the glossary)
  protected readonly idA = linkedSignal(() => known(this.a(), DEFAULT_A));
  protected readonly idB = linkedSignal(() => known(this.b(), DEFAULT_B));
  protected readonly lineup = linkedSignal<readonly string[]>(() => {
    const ids = (this.m() ?? '').split('.').filter((id) => pairOf(id));
    return ids.length ? ids.slice(0, MAX_MARCHES) : DEFAULT_LINEUP;
  });

  protected readonly skinA = computed(() => skinOf(this.idA()));
  protected readonly skinB = computed(() => skinOf(this.idB()));
  private readonly pairs = computed(() => this.lineup().map((id) => pairOf(id)!));

  /** the options of both selects, by the troops they help */
  protected readonly skinGroups = computed(() =>
    ([null, ...TROOPS] as const).map((troop) => ({
      name: this.x().skins.groups[troop ?? 'all'],
      skins: SKINS.filter((s) => s.troop === troop),
    })),
  );
  protected readonly pairGroups = TROOPS.map((troop) => ({ troop, pairs: PAIRS.filter((p) => p.troop === troop) }));

  protected readonly marches = computed(() =>
    this.pairs().map((pair) => ({ pair, gain: improvement(pair, this.skinA(), this.skinB()) })),
  );
  protected readonly total = computed(() => overall(this.pairs(), this.skinA(), this.skinB()));

  protected readonly verdict = computed(() => {
    const r = this.x().result;
    const gain = this.total();
    if (this.idA() === this.idB()) return r.same;
    if (Math.abs(gain) < 0.005) return r.equal;
    if (gain > 0) return gain < 0.02 ? r.better : r.muchBetter;
    return gain > -0.02 ? r.worse : r.muchWorse;
  });
  /** a skin of one troop type: how many of the marches it helps */
  protected readonly partial = computed(() => {
    const troop = this.skinB()?.troop;
    if (!troop) return '';
    const pairs = this.pairs();
    const n = pairs.filter((pair) => pair.troop === troop).length;
    return n === pairs.length ? '' : this.fill(this.x().result.partial, { n, all: pairs.length });
  });

  protected readonly allSkins = signal(false);
  private readonly ranked = computed(() =>
    SKINS.map((skin) => ({ skin, gain: overall(this.pairs(), this.skinA(), skin) })).sort((p, q) => q.gain - p.gain),
  );
  protected readonly ranking = computed(() => (this.allSkins() ? this.ranked() : this.ranked().slice(0, SHORT_RANKING)));

  /** the player's own marches as pairs of this page; the comparator knows only the three troop types */
  protected readonly ownLineup = computed(() => {
    const marches = this.own.hasValue() ? this.own.value().marches : [];
    return marches
      .filter((march) => TROOPS.includes(march.kind as Troop))
      .slice(0, MAX_MARCHES)
      .map((march) => pairFor(march.kind as Troop, march.primary, march.secondary).id);
  });

  protected readonly crumbs = computed(() => [
    { label: this.i18n.t().nav.home, link: this.i18n.path('home') },
    { label: this.i18n.t().nav.tools, link: this.i18n.path('tools') },
    { label: this.x().title, link: this.i18n.path('skins') },
  ]);

  private readonly manual = viewChild<ElementRef<HTMLInputElement>>('manualField');
  protected readonly copyStatus = new CopyLinkStatus(() => this.manual()?.nativeElement);

  constructor() {
    const seo = inject(Seo);
    effect(() => {
      const { title, description } = this.x().seo;
      seo.set({ title: `${title} · ${INSTANCE.shortName}`, description, breadcrumbs: this.crumbs() });
    });
    inject(DestroyRef).onDestroy(() => seo.set(null));
  }

  protected pick(side: 'a' | 'b', id: string): void {
    (side === 'a' ? this.idA : this.idB).set(id);
    this.save();
  }

  protected swap(): void {
    const a = this.idA();
    this.idA.set(this.idB());
    this.idB.set(a);
    this.save();
  }

  protected setMarch(index: number, id: string): void {
    this.setLineup(this.lineup().map((old, i) => (i === index ? id : old)));
  }

  protected addMarch(): void {
    // the first of the usual pairs that is not there yet
    const next = PAIRS.find((pair) => pair.measured && !this.lineup().includes(pair.id)) ?? PAIRS[0];
    this.setLineup([...this.lineup(), next.id]);
    this.focusMarch(this.lineup().length - 1);
  }

  protected removeMarch(index: number): void {
    this.setLineup(this.lineup().filter((_, i) => i !== index));
    this.focusMarch(Math.min(index, this.lineup().length - 1));
  }

  protected reset(): void {
    this.setLineup(DEFAULT_LINEUP);
  }

  protected useOwn(): void {
    this.setLineup(this.ownLineup());
  }

  /** No `await` before this call: the clipboard needs the click's user activation. */
  protected copy(): void {
    const query = new URLSearchParams(this.params());
    this.copyStatus.copy(`${this.doc.location.origin}${this.i18n.path('skins')}?${query}`, this.x().title);
  }

  /** "+5,2 %", "−0,6 %" */
  protected percent(gain: number): string {
    const text = new Intl.NumberFormat(this.i18n.locale(), {
      style: 'percent',
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
      signDisplay: 'exceptZero',
    }).format(gain);
    return text.replace('-', '−');
  }

  /** the sign as it is shown: 0.04% reads as 0, so it is neither better nor worse */
  protected tone(gain: number): 'plus' | 'minus' | 'zero' {
    return Math.abs(gain) < 0.0005 ? 'zero' : gain > 0 ? 'plus' : 'minus';
  }

  protected bar(gain: number): number {
    return Math.min(Math.abs(gain) / FULL_BAR, 1);
  }

  /** "20 % zdravie jazdy", "20% cavalry health" */
  protected skinName(skin: Skin | undefined): string {
    const s = this.x().skins;
    if (!skin) return s.none;
    const value = new Intl.NumberFormat(this.i18n.locale(), { style: 'percent' }).format(skin.value / 100);
    const of = s.of[skin.troop ?? 'all'];
    return this.i18n.lang() === 'en' ? `${value} ${of} ${s.stats[skin.stat]}` : `${value} ${s.stats[skin.stat]} ${of}`;
  }

  /** when the skin comes, '' for one that is in the game */
  protected skinNote(skin: Skin): string {
    const s = this.x().skins;
    if (skin.future) return s.future;
    if (!skin.from) return '';
    const date = new Intl.DateTimeFormat(this.i18n.locale(), {
      day: 'numeric',
      month: this.i18n.lang() === 'en' ? 'short' : 'numeric',
      timeZone: 'UTC',
    }).format(new Date(skin.from));
    return this.fill(s.from, { date });
  }

  protected pairName(pair: Pair): string {
    if (!pair.commanders) return this.x().lineup.other[pair.troop];
    const name = pair.commanders.map((c) => c.name).join(' / ');
    return pair.measured ? name : `${name} ≈`;
  }

  protected portrait(slug: string): string {
    return `/static/guides/commanders/${slug}.webp`;
  }

  protected troopIcon(troop: Troop): string {
    return `/static/guides/specialties/${troop}.webp`;
  }

  protected fill(text: string, values: Record<string, string | number>): string {
    return text.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key]));
  }

  private setLineup(ids: readonly string[]): void {
    this.lineup.set(ids);
    this.save();
  }

  private params(): { a: string; b: string; m: string } {
    return { a: this.idA(), b: this.idB(), m: this.lineup().join('.') };
  }

  private save(): void {
    void this.router.navigate([], { queryParams: this.params(), queryParamsHandling: 'merge', replaceUrl: true });
  }

  private focusMarch(index: number): void {
    afterNextRender(
      () => this.host.nativeElement.querySelectorAll<HTMLElement>('.march select')[index]?.focus(),
      { injector: this.injector },
    );
  }
}
