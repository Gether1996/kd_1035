import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { I18n } from '../../core/i18n/i18n';
import { MarchesApi } from '../../core/marches-api';
import { Icon } from '../../shared/icon';
import { PageHeader } from '../../shared/page-header';
import { typedEarly } from '../../shared/typed-early';
import { ResultBar } from '../tools/result-bar';
import { ToolGate, toolsOpen } from '../tools/tool-gate';
import { toolPage } from '../tools/tool-page';
import { ToolShare } from '../tools/tool-share';
import {
  ARMIES,
  Army,
  DEFAULT_LINEUP,
  MAX_MARCHES,
  PAIRS,
  Pair,
  SKINS,
  SKIN_TROOPS,
  Skin,
  improvement,
  overall,
  pairFor,
  pairOf,
  skinOf,
  troopFor,
} from './model';
import { SKIN_TEXTS } from './texts';

/** no skin at all, in the address and in the selects */
const NONE = 'none';
/** the skin most players have against the one of the coming Zenith of Power */
const DEFAULT_A = 'd8';
const DEFAULT_B = 'ch20';
/** a smaller change of a march (0.25 of a point) is within the error of the estimate */
const SAME = 0.0025;
/** a full bar; the biggest differences between two skins are around 14% */
const FULL_BAR = 0.12;
/** rows of the ranking before "show all" */
const SHORT_RANKING = 8;

const known = (id: string | undefined, fallback: string) => (id === NONE || skinOf(id) ? id! : fallback);

/**
 * /tools/skins – two city skins compared for the player's marches (Gether 23. 12. 2026: "potrebujem ten tool na porovnanie
 * zenith skinov zapracovať ku nám na web", after Davor's City Skin Comparator). The arithmetic is in model.ts; the
 * choice is in the address (?a=d8&b=ch20&m=arthur-ivan.qin-yiss; without m= everyone's own marches), the copied link has
 * all of it for a friend.
 */
@Component({
  selector: 'app-skins-page',
  imports: [NgTemplateOutlet, RouterLink, Icon, PageHeader, ToolShare, ResultBar, ToolGate],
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
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  /** the own marches – only of who sees the tool (the API gives them to approved players) */
  private readonly own = inject(MarchesApi).list(() => this.open());

  protected readonly x = computed(() => SKIN_TEXTS[this.i18n.lang()]);
  protected readonly none = NONE;
  protected readonly max = MAX_MARCHES;

  // set at once, the address follows (like the filter of the glossary)
  private readonly earlyA = typedEarly('skin-a', DEFAULT_A);
  private readonly earlyB = typedEarly('skin-b', DEFAULT_B);
  private readonly earlyMarches = DEFAULT_LINEUP.map((id, i) => typedEarly(`skin-march-${i}`, id));
  protected readonly idA = linkedSignal(() => {
    const shared = known(this.a(), DEFAULT_A); // read first: a later address has to change the select
    return known(this.earlyA() || undefined, shared);
  });
  protected readonly idB = linkedSignal(() => {
    const shared = known(this.b(), DEFAULT_B);
    return known(this.earlyB() || undefined, shared);
  });
  protected readonly lineup = linkedSignal<readonly string[]>(() => {
    const ids = String(this.m() ?? '').split(/[.,]/).filter((id) => pairOf(id));
    // no marches in the address: the player's own, a sample until they are known and for who has none
    const own = this.ownLineup();
    const shared = ids.length ? ids.slice(0, MAX_MARCHES) : own.length ? own : DEFAULT_LINEUP;
    const early = this.earlyMarches.map((read) => read());
    return shared.map((id, i) => (early[i] && pairOf(early[i]) ? early[i] : id));
  });

  /** the line-up was chosen (or came in a link): only then it is in the address, a sample shown while the own marches
   * load must not stay there instead of them */
  private readonly chosen = linkedSignal(() => !!this.m());

  protected readonly skinA = computed(() => skinOf(this.idA()));
  protected readonly skinB = computed(() => skinOf(this.idB()));
  private readonly pairs = computed(() => this.lineup().map((id) => pairOf(id)!));

  /** the options of both selects, by the troops they help */
  protected readonly skinGroups = computed(() =>
    ([null, ...SKIN_TROOPS] as const).map((troop) => ({
      name: this.x().skins.groups[troop ?? 'all'],
      skins: SKINS.filter((s) => s.troop === troop),
    })),
  );
  /** the usual pairs, and those of the player's own marches that are not among them */
  protected readonly pairGroups = computed(() => {
    const extra = new Map(this.pairs().filter((p) => !PAIRS.includes(p)).map((p) => [p.id, p]));
    const all = [...extra.values(), ...PAIRS];
    return ARMIES.map((troop) => ({ troop, pairs: all.filter((p) => p.troop === troop) }));
  });

  protected readonly marches = computed(() =>
    this.pairs().map((pair) => ({ pair, gain: improvement(pair, this.skinA(), this.skinB()) })),
  );
  /** a skin was tapped in the ranking */
  protected readonly fromRanking = signal(false);
  protected readonly total = computed(() => overall(this.pairs(), this.skinA(), this.skinB()));

  /** the result is of the usual marches, not of the player's */
  protected readonly sample = computed(() => String(this.lineup()) === String(DEFAULT_LINEUP));
  protected readonly isOwn = computed(() => String(this.lineup()) === String(this.ownLineup()));

  protected readonly verdict = computed(() => {
    const r = this.x().result;
    const gain = this.total();
    if (this.idA() === this.idB()) return r.same;
    if (this.marches().every((march) => Math.abs(march.gain) < 0.005)) return r.equal;
    if (Math.abs(gain) < 0.005) return r.even;
    if (gain > 0) return gain < 0.02 ? r.better : r.muchBetter;
    return gain > -0.02 ? r.worse : r.muchWorse;
  });
  /** how many marches get stronger and weaker, when it is not the same for all of them; a difference our estimate cannot tell
   * from its own error (0.25 of a point) is neither */
  protected readonly split = computed(() => {
    const { split } = this.x().result;
    const tones = this.marches().map((march) => (Math.abs(march.gain) < SAME ? 'zero' : this.tone(march.gain)));
    const counts = (['plus', 'minus', 'zero'] as const)
      .map((tone) => ({ tone, n: tones.filter((t) => t === tone).length }))
      .filter(({ n }) => n);
    return counts.length < 2 ? '' : this.fill(split.all, { list: counts.map(({ tone, n }) => `${split[tone]} ${n}`).join(', ') });
  });

  protected readonly allSkins = signal(false);
  private readonly list = viewChild<ElementRef<HTMLElement>>('list');

  /** the new rows come above the button: on to the first of them, or the keyboard would have to go back */
  protected toggleAll(): void {
    this.allSkins.set(!this.allSkins());
    if (!this.allSkins()) return;
    afterNextRender(() => this.list()?.nativeElement.querySelectorAll('button')[SHORT_RANKING]?.focus({ preventScroll: true }), { injector: this.injector });
  }

  private readonly ranked = computed(() =>
    SKINS.map((skin) => ({ skin, gain: overall(this.pairs(), this.skinA(), skin) })).sort(
      // a skin nobody can get yet is not an answer: last
      (p, q) => Number(!!p.skin.future) - Number(!!q.skin.future) || q.gain - p.gain,
    ),
  );
  /** the answer to "which one" next to the result: the best skin against the one the player has, null = none is better */
  protected readonly best = computed(() => {
    const first = this.ranked()[0];
    return first.gain > SAME ? first : null;
  });
  protected readonly ranking = computed(() => (this.allSkins() ? this.ranked() : this.ranked().slice(0, SHORT_RANKING)));

  /** the player's own marches as pairs of this page, all of them whatever their type (Gether 24. 12. 2026) */
  private readonly ownMarches = computed(() => (this.own.hasValue() ? this.own.value().marches : []));
  protected readonly ownLineup = computed(() =>
    this.ownMarches()
      .slice(0, MAX_MARCHES)
      .map(({ kind, primary, secondary }) => pairFor(troopFor(kind, primary, secondary), primary, secondary).id),
  );

  protected readonly crumbs = toolPage('skins', this.x);
  protected readonly open = toolsOpen();
  protected readonly params = computed(() => ({ a: this.idA(), b: this.idB(), m: this.lineup().join('.') }));

  protected pick(side: 'a' | 'b', id: string): void {
    (side === 'a' ? this.idA : this.idB).set(id);
    this.save();
  }

  /** the button of the best skin turns into a sentence: the focus goes to what it changed */
  protected pickBest(id: string): void {
    this.pick('b', id);
    this.host.nativeElement.querySelector<HTMLElement>('#skin-b')?.focus();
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
    this.focusMarch(0); // the button is gone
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
    if (!skin.from || Date.now() >= Date.parse(skin.from) + 86_400_000) return '';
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

  protected troopIcon(troop: Army): string {
    return `/static/guides/specialties/${troop === 'mixed' ? 'leadership' : troop}.webp`;
  }

  protected fill(text: string, values: Record<string, string | number>): string {
    return text.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key]));
  }

  private setLineup(ids: readonly string[]): void {
    this.lineup.set(ids);
    this.chosen.set(true);
    this.save();
  }

  private save(): void {
    const { a, b, m } = this.params();
    void this.router.navigate([], { queryParams: { a, b, m: this.chosen() ? m : null }, queryParamsHandling: 'merge', replaceUrl: true });
  }

  private focusMarch(index: number): void {
    afterNextRender(
      () => this.host.nativeElement.querySelectorAll<HTMLElement>('.march select')[index]?.focus(),
      { injector: this.injector },
    );
  }
}
