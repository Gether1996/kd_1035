import { isPlatformBrowser } from '@angular/common';
import { httpResource } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  PLATFORM_ID,
  afterNextRender,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { I18n } from '../../core/i18n/i18n';
import { MarchesApi } from '../../core/marches-api';
import { storageKey } from '../../core/storage';
import { Announce } from '../../shared/announce';
import { Icon } from '../../shared/icon';
import { PageHeader } from '../../shared/page-header';
import { fold } from '../../shared/search';
import { typedEarly } from '../../shared/typed-early';
import { CommanderRef, IndexedCommander, Pair, commanderKey, pairsOf } from '../../core/commander-index';
import { shownCommander } from '../../core/hidden-commanders';
import { pick } from '../../core/i18n/pick';
import { TOOL_TEXTS } from '../tools/texts';
import { toolAddress } from '../tools/tool-address';
import { ToolGate, toolsOpen } from '../tools/tool-gate';
import { toolPage } from '../tools/tool-page';
import { absent } from '../finder/absent';
import { LineUp } from './line-up';
import { FieldGuide, Mix, parseMix, writeMix } from './solve';
import { BUILDER_TEXTS } from './texts';

/** The owned commanders (their keys) – only in this browser, never sent anywhere (privacy page). */
export const OWNED_KEY = storageKey('commanders');
/** how many "one commander missing" suggestions are shown */
const SUGGESTIONS = 6;
const DOUBLE_TAP_MS = 400;

export interface Suggestion {
  commander: CommanderRef;
  pairs: Pair[];
}

/** The pairs the player can field now, and the commanders that would add the most pairs (one missing each). */
export function plan(pairs: Pair[], owned: ReadonlySet<string>): { ready: Pair[]; missing: Suggestion[] } {
  const has = (c: CommanderRef | null) => !c || owned.has(commanderKey(c.name));
  const ready = pairs.filter((p) => has(p.primary) && has(p.secondary));
  const missing = new Map<string, Suggestion>();
  for (const pair of pairs) {
    if (!pair.secondary) continue; // "anyone" needs only the primary
    const lacking = [pair.primary, pair.secondary].filter((c) => !has(c));
    if (lacking.length !== 1) continue;
    const key = commanderKey(lacking[0].name);
    const suggestion = missing.get(key) ?? { commander: lacking[0], pairs: [] };
    suggestion.pairs.push(pair);
    missing.set(key, suggestion);
  }
  return {
    ready,
    missing: [...missing.values()]
      .sort((a, b) => b.pairs.length - a.pairs.length || a.commander.name.localeCompare(b.commander.name))
      .slice(0, SUGGESTIONS),
  };
}

/**
 * /tools/what-can-i-build (until 24. 12. 2026 on /guides) – the player ticks the commanders they own and sees the pairs of our guides they can
 * field right away, plus the commanders that would open the most new pairs. No advice of our own: only the guides'
 * pairs. The choice stays in this browser (localStorage); the address has only the numbers of marches: ?m=3.2.1.
 */
@Component({
  selector: 'app-builder-page',
  imports: [Announce, RouterLink, Icon, PageHeader, ToolGate, LineUp],
  templateUrl: './builder-page.html',
  styleUrls: ['../finder/finder-page.scss', './builder-page.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BuilderPage {
  /** marches of cavalry, infantry and archers in the line-up */
  readonly m = input<string>();
  protected readonly i18n = inject(I18n);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  protected readonly t = computed(() => BUILDER_TEXTS[this.i18n.lang()]);
  protected readonly crumbs = toolPage('builder', this.t);
  protected readonly open = toolsOpen();
  protected readonly finder = computed(() => TOOL_TEXTS[this.i18n.lang()].items.finder.title);

  protected readonly data = httpResource<IndexedCommander[]>(() => (this.isBrowser ? '/api/commanders/' : undefined));
  /** the pair tables and line-ups of the field guides; without them the page works, only without the line-up */
  private readonly lineups = httpResource<FieldGuide[]>(() => (this.isBrowser ? '/api/commanders/lineups/' : undefined));
  protected readonly guides = computed(() => (this.lineups.hasValue() ? this.lineups.value() : []));
  /** who the field guides' line-ups name can be ticked even if hidden elsewhere (Yi Seong-Gye behind Qin Shi Huang) */
  private readonly inLineups = computed(
    () => new Set(this.guides().flatMap((g) => g.lineups.flat().flatMap((p) => [...p.primary, ...p.secondary])).map((c) => commanderKey(c.name))),
  );
  private offered(name: string): boolean {
    return shownCommander(name) || this.inLineups().has(commanderKey(name));
  }
  /** without the gatherers and the KvK1 / KvK2 commanders (core/hidden-commanders.ts) */
  protected readonly commanders = computed(() =>
    this.data.hasValue() ? this.data.value().filter((c) => this.offered(c.name)) : [],
  );
  /** pairs of the shown commanders only – a hidden one could never be ticked */
  private readonly pairs = computed(() =>
    pairsOf(this.commanders()).filter((p) => !p.secondary || this.offered(p.secondary.name)),
  );

  protected readonly owned = signal<ReadonlySet<string>>(new Set());
  /** what 'clear' took away */
  protected readonly cleared = signal<ReadonlySet<string> | null>(null);
  /** when a button of the bar changed the choice – another button is under the finger at once */
  private changedAt = -DOUBLE_TAP_MS;
  protected readonly filter = linkedSignal(typedEarly('builder-filter'));

  protected readonly shown = computed(() => {
    const query = fold(this.filter());
    return query ? this.commanders().filter((c) => fold(c.name).includes(query)) : this.commanders();
  });
  /** nobody found: a typo, or a commander the guides have no pair for */
  protected readonly missing = computed(() => {
    const known = absent(this.filter());
    if (!known) return this.t().noMatch;
    return (known.hidden ? this.t().hidden : this.t().noPairs).replace('{name}', known.name);
  });
  /** the filter for screen readers */
  protected readonly found = computed(() => {
    if (!this.filter().trim()) return '';
    const n = this.shown().length;
    return n ? this.t().found.replace('{n}', String(n)) : this.missing();
  });
  /** only commanders the guides know count – a key kept from an older list does not */
  protected readonly usable = computed(
    () => new Set(this.commanders().map((c) => commanderKey(c.name)).filter((key) => this.owned().has(key))),
  );
  protected readonly ownedCount = computed(() => this.usable().size);
  private readonly address = toolAddress(
    () => ({ m: this.m() }),
    () => ({ m: writeMix(this.mix()) }),
  );
  /** the numbers of marches the player set in the line-up – back from a guide and after a reload they are still there */
  protected readonly mix = this.address.linked<Mix | null>(() => parseMix(this.m()));
  /** the own marches – only of who sees the tool (the API gives them to approved players) */
  private readonly marches = inject(MarchesApi).list(() => this.open());
  protected readonly ownMarches = computed(() => (this.marches.hasValue() ? this.marches.value().marches : []));
  /** commanders of the player's marches that are not ticked yet */
  protected readonly fromMarches = computed(() => {
    const used = new Set(this.ownMarches().flatMap((m) => [m.primary, m.secondary]).filter(Boolean).map((name) => commanderKey(name)));
    return this.commanders()
      .map((c) => commanderKey(c.name))
      .filter((key) => used.has(key) && !this.owned().has(key));
  });
  protected readonly result = computed(() => plan(this.pairs(), this.owned()));

  constructor() {
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const load = () => {
        try {
          const saved = JSON.parse(localStorage.getItem(OWNED_KEY) ?? '[]');
          if (Array.isArray(saved)) this.owned.set(new Set(saved.filter((k) => typeof k === 'string')));
        } catch {
          // blocked or broken storage: start empty
        }
      };
      load();
      // ticked in another tab: a choice made here goes on from it
      const other = (e: StorageEvent) => {
        if (e.key === OWNED_KEY || e.key === null) load();
      };
      addEventListener('storage', other);
      destroyRef.onDestroy(() => removeEventListener('storage', other));
    });
  }

  protected setMix(mix: Mix | null): void {
    this.mix.set(mix);
    this.address.save();
  }

  protected isOwned(c: CommanderRef): boolean {
    return this.owned().has(commanderKey(c.name));
  }

  protected toggle(c: CommanderRef): void {
    if (this.secondTap()) return;
    const next = new Set(this.owned());
    const key = commanderKey(c.name);
    if (!next.delete(key)) next.add(key);
    this.save(next);
  }

  /** only adds: what the player ticked by hand stays */
  protected addOwn(): void {
    this.save(new Set([...this.owned(), ...this.fromMarches()]));
    this.changedAt = performance.now();
    // the button goes once nothing is left to add
    document.getElementById('builder-count')?.focus();
  }

  protected clear(): void {
    if (this.secondTap()) return;
    const before = this.owned();
    // the second tap of a double tap still finds this button: nothing left to clear, the choice to bring back stays
    if (!before.size) return;
    this.save(new Set());
    this.cleared.set(before);
    this.changedAt = performance.now();
    // the button goes with the choice
    document.getElementById('builder-count')?.focus();
  }

  /** thirty commanders ticked and one wrong tap: back until another one is ticked */
  protected undo(): void {
    if (this.secondTap()) return;
    this.save(new Set(this.cleared()));
    this.changedAt = performance.now();
    document.getElementById('builder-count')?.focus();
  }

  /** the pairs that can be built under the guide they come from, its name once – not on every card */
  protected readonly readyGroups = computed(() => {
    const ready = this.result().ready;
    const times = new Map<string, number>();
    for (const pair of ready) for (const slug of new Set(pair.guides.map((g) => g.slug))) times.set(slug, (times.get(slug) ?? 0) + 1);
    const lineups = new Set(this.guides().map((g) => g.slug));
    // a guide of one troop type says more than a general one
    const weight = (slug: string) => (lineups.has(slug) ? 1000 : 0) + times.get(slug)!;
    const groups = new Map<string, { guide: Pair['guides'][number] | null; pairs: Pair[] }>();
    for (const pair of ready) {
      const guide = pair.guides.reduce((best, g) => (weight(g.slug) > weight(best.slug) ? g : best));
      const group = groups.get(guide.slug) ?? { guide, pairs: [] };
      group.pairs.push(pair);
      groups.set(guide.slug, group);
    }
    const all = [...groups.values()];
    // guides with a single pair share one heading, or every card would have its own
    const single = all.filter((group) => group.pairs.length === 1);
    if (single.length < 2) return all.sort((a, b) => b.pairs.length - a.pairs.length);
    const more = all.filter((group) => group.pairs.length > 1).sort((a, b) => b.pairs.length - a.pairs.length);
    return [...more, { guide: null, pairs: single.flatMap((group) => group.pairs) }];
  });

  protected title(g: Pair['guides'][number]): string {
    return pick(g, 'title', this.i18n.lang());
  }

  protected context(g: Pair['guides'][number]): string {
    return pick(g, 'context', this.i18n.lang());
  }

  /** "1 commander", "3 commanderi"… – forms { one, few, other } with {n} */
  protected count(n: number, forms: { one: string; few: string; other: string }): string {
    const rule = new Intl.PluralRules(this.i18n.lang()).select(n);
    return (rule === 'one' ? forms.one : rule === 'few' ? forms.few : forms.other).replace('{n}', String(n));
  }

  /** the second tap of a double tap on the bar: 'undo' or 'clear' has just appeared where the first one landed */
  private secondTap(): boolean {
    return performance.now() - this.changedAt < DOUBLE_TAP_MS;
  }

  private save(owned: Set<string>): void {
    this.owned.set(owned);
    this.cleared.set(null);
    try {
      if (owned.size) localStorage.setItem(OWNED_KEY, JSON.stringify([...owned].sort()));
      else localStorage.removeItem(OWNED_KEY);
    } catch {
      // the choice still works for this visit
    }
  }
}
