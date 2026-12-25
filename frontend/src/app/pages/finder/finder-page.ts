import { isPlatformBrowser } from '@angular/common';
import { httpResource } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  PLATFORM_ID,
  afterRenderEffect,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { GuideCategory, I18n } from '../../core/i18n/i18n';
import { Icon } from '../../shared/icon';
import { PageHeader } from '../../shared/page-header';
import { fold } from '../../shared/search';
import { typedEarly } from '../../shared/typed-early';
import { CommanderEntry, CommanderRef, IndexedCommander, commanderKey } from '../../core/commander-index';
import { HIDDEN_COMMANDERS, shownCommander } from '../../core/hidden-commanders';
import { pick } from '../../core/i18n/pick';
import { TOOL_TEXTS } from '../tools/texts';
import { SAVE_DELAY_MS } from '../tools/tool-address';
import { ToolGate, toolsOpen } from '../tools/tool-gate';
import { toolPage } from '../tools/tool-page';
import { ToolShare } from '../tools/tool-share';
import { FINDER_TEXTS } from './texts';

type Role = CommanderEntry['role'];

/** The same pair in several guides is one card with a link to each. */
interface Card {
  key: string;
  partners: CommanderRef[];
  guides: { slug: string; category: GuideCategory; title: string; context: string }[];
}

const ROLES: Role[] = ['primary', 'secondary', 'solo'];

/**
 * /tools/pair-finder (until 24. 12. 2026 on /guides): "Nájdi pár pre commandera" – a combobox of every commander of the
 * commander guides and, for the chosen one, the pairs those guides recommend (as primary, as secondary, alone). The
 * choice is kept in ?commander=; the old address /guides?commander= leads here (moved.ts).
 */
@Component({
  selector: 'app-finder-page',
  imports: [RouterLink, Icon, PageHeader, ToolShare, ToolGate],
  templateUrl: './finder-page.html',
  styleUrl: './finder-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FinderPage {
  /** ?commander= */
  readonly commander = input<string>();

  protected readonly i18n = inject(I18n);
  private readonly router = inject(Router);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  protected readonly t = computed(() => FINDER_TEXTS[this.i18n.lang()]);
  protected readonly crumbs = toolPage('finder', this.t);
  protected readonly allowed = toolsOpen();
  protected readonly builder = computed(() => TOOL_TEXTS[this.i18n.lang()].items.builder.title);
  protected readonly roles = ROLES;

  protected readonly data = httpResource<IndexedCommander[]>(() => (this.isBrowser ? '/api/commanders/' : undefined));
  /** only the meta commanders to choose from (core/hidden-commanders.ts) – a guide may still name the others as partners */
  private readonly all = computed(() =>
    this.data.hasValue() ? this.data.value().filter((c) => shownCommander(c.name)) : [],
  );

  protected readonly selected = computed(() => {
    const key = this.commander();
    return (key && this.all().find((c) => commanderKey(c.name) === key)) || null;
  });
  private readonly early = typedEarly('finder-input');
  /** a name that is not here, left in the field: it stays there while the choice before it leaves the address */
  private readonly missed = signal('');
  private leaving: ReturnType<typeof setTimeout> | undefined;
  /** the text in the field; a choice (also one from the address) writes its name there */
  protected readonly query = linkedSignal(() => {
    const name = this.selected()?.name ?? '';
    return this.early() || name || untracked(this.missed);
  });
  protected readonly open = signal(false);
  /** index of the highlighted option (aria-activedescendant): the chosen commander in the whole list, the first one in a filtered one */
  protected readonly active = linkedSignal<IndexedCommander[], number>({
    source: () => this.options(),
    computation: (options) => (options === this.all() ? Math.max(0, options.findIndex((c) => c === this.selected())) : 0),
  });

  /** names containing the text, those starting with it first; everything while the field is empty */
  protected readonly options = computed(() => {
    const query = fold(this.query());
    const all = this.all();
    if (!query || query === fold(this.selected()?.name ?? '')) return all;
    const found = all.filter((c) => fold(c.name).includes(query));
    if (!found.length && !this.hidden()) return all.filter((c) => nearly(fold(c.name), query));
    return [...found.filter((c) => fold(c.name).startsWith(query)), ...found.filter((c) => !fold(c.name).startsWith(query))];
  });
  /** the name typed is not here: the pairs of the previous commander would answer another question */
  protected readonly noMatch = computed(() => !!this.query() && !this.options().length && this.data.hasValue());
  /** a link with a commander who is not here */
  protected readonly unknown = computed(() => !!this.commander() && this.data.hasValue() && !this.selected() && !this.query());
  /** what to say about it: a typo, or a commander left out on purpose */
  protected readonly missing = computed(() => {
    const hidden = this.hidden();
    return hidden ? this.t().hidden.replace('{name}', hidden) : this.t().noMatch;
  });
  private readonly hidden = computed(() => {
    const [typed, key] = [fold(this.query()), this.commander()];
    return [...HIDDEN_COMMANDERS].find((name) => (typed ? typed.length > 2 && fold(name).startsWith(typed) : commanderKey(name) === key));
  });
  protected readonly activeId = computed(() =>
    this.open() && this.options().length ? `finder-option-${this.active()}` : null,
  );

  /** the chosen commander's pairs, by role; a pair named in several guides once with a link to each */
  protected readonly groups = computed(() => {
    const commander = this.selected();
    if (!commander) return [];
    const lang = this.i18n.lang();
    return ROLES.map((role) => {
      const cards = new Map<string, Card>();
      for (const entry of commander.entries.filter((e) => e.role === role)) {
        const key = entry.partners.map((p) => p.icon).join('|');
        const card = cards.get(key) ?? { key, partners: entry.partners, guides: [] };
        card.guides.push({
          slug: entry.slug,
          category: entry.category,
          title: pick(entry, 'title', lang),
          context: pick(entry, 'context', lang),
        });
        cards.set(key, card);
      }
      return { role, cards: [...cards.values()] };
    }).filter((group) => group.cards.length);
  });
  protected readonly shared = computed<Record<string, string>>(() => ({ commander: this.commander() ?? '' }));
  protected readonly count = computed(() => {
    const n = this.groups().reduce((sum, group) => sum + group.cards.length, 0);
    const forms = this.t().count;
    const rule = new Intl.PluralRules(this.i18n.lang()).select(n);
    return `${n} ${rule === 'one' ? forms.one : rule === 'few' ? forms.few : forms.other}`;
  });

  private readonly input = viewChild<ElementRef<HTMLInputElement>>('field');
  private readonly list = viewChild<ElementRef<HTMLUListElement>>('list');

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.leaving));
    // the chosen commander may be far down the list: in sight when it opens
    afterRenderEffect(() => {
      if (!this.open()) return;
      const list = this.list()?.nativeElement;
      const option = list?.children[untracked(this.active)] as HTMLElement | undefined;
      if (list && option) list.scrollTop = option.offsetTop - (list.clientHeight - option.offsetHeight) / 2;
    });
  }

  protected type(value: string): void {
    clearTimeout(this.leaving);
    this.missed.set('');
    this.query.set(value);
    this.open.set(true);
  }

  /** the pairs below always belong to the name in the field: a whole name typed counts as chosen, an emptied field drops
   * the choice, a part of a name goes back to the chosen one. A name that is not here stays with its message: the pairs
   * coming back would push the links below away from under the mouse */
  protected leave(): void {
    this.open.set(false);
    if (this.noMatch()) {
      if (!this.commander()) return;
      this.missed.set(this.query());
      clearTimeout(this.leaving);
      this.leaving = setTimeout(() => this.forget(), SAVE_DELAY_MS);
      return;
    }
    const text = fold(this.query());
    const selected = this.selected();
    const typed = text && this.all().find((c) => fold(c.name) === text);
    if (typed && typed !== selected) this.choose(typed);
    else if (selected && text) this.query.set(selected.name);
    // while the commanders are still loading the field is empty also for a good link
    else if (!text && this.commander() && this.data.hasValue()) this.remember(null);
  }

  protected key(event: KeyboardEvent): void {
    const count = this.options().length;
    switch (event.key) {
      case 'ArrowDown':
      case 'ArrowUp': {
        event.preventDefault();
        if (!this.open()) {
          this.open.set(true);
          return;
        }
        if (!count) return;
        const step = event.key === 'ArrowDown' ? 1 : -1;
        this.highlight((this.active() + step + count) % count);
        return;
      }
      case 'Enter':
        if (this.open() && count) {
          event.preventDefault();
          this.choose(this.options()[this.active()]);
        }
        return;
      case 'Escape':
        // closes the list first, a second Escape empties the field
        if (this.open()) this.open.set(false);
        else if (this.query()) this.clear();
        return;
    }
  }

  protected highlight(index: number): void {
    this.active.set(index);
    this.list()?.nativeElement.children[index]?.scrollIntoView({ block: 'nearest' });
  }

  protected choose(commander: IndexedCommander): void {
    this.missed.set('');
    this.query.set(commander.name);
    this.open.set(false);
    this.remember(commanderKey(commander.name));
  }

  protected clear(): void {
    this.missed.set('');
    this.query.set('');
    this.remember(null);
    this.input()?.nativeElement.focus();
  }

  /** a moment after leaving the field, and not during another navigation: the tap may have been on a link (tool-address.ts) */
  private forget(): void {
    if (this.router.currentNavigation()) this.leaving = setTimeout(() => this.forget(), SAVE_DELAY_MS);
    else if (this.noMatch()) this.remember(null);
  }

  /** the choice in the address, so a link with ?commander= opens the same answer */
  private remember(key: string | null): void {
    void this.router.navigate([], { queryParams: { commander: key }, queryParamsHandling: 'merge', replaceUrl: true });
  }
}

/** a typo: some word of the name starts with the text but for one letter wrong, missing or extra; "Atilla" = "Attila" */
function nearly(fullName: string, text: string): boolean {
  const [name, typed] = [fullName, text].map((s) => s.replace(/(\p{L})\1/gu, '$1'));
  if (typed.length < 4) return false;
  const starts = [...name.matchAll(/(?<![\p{L}\p{N}])[\p{L}\p{N}]/gu)].map((m) => m.index);
  return starts.some((start) => [-1, 0, 1].some((more) => oneOff(name.slice(start, start + typed.length + more), typed)));
}

function oneOff(a: string, b: string): boolean {
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const [x, y] = [a.slice(i), b.slice(i)];
  return x.slice(1) === y.slice(1) || x === y.slice(1) || x.slice(1) === y;
}
