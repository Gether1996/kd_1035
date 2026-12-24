import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ComponentRef,
  DOCUMENT,
  DestroyRef,
  ElementRef,
  PLATFORM_ID,
  computed,
  effect,
  inject,
  signal,
  viewChild,
  ViewContainerRef,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { IsActiveMatchOptions, NavigationEnd, NavigationStart, Router, RouterLink, RouterLinkActive } from '@angular/router';
import { SiteUpdate } from '../../core/site-update';
import { Auth } from '../../core/auth';
import { ForumUnreadCount } from '../../core/forum-unread';
import { I18n } from '../../core/i18n/i18n';
import { Scroll } from '../../core/scroll';
import { Icon, IconName } from '../../shared/icon';
import { Logo } from '../../shared/logo';
// a type only: the code of the search stays out of the initial bundle
import type { SiteSearch } from '../../shared/site-search/site-search';
import { LangSwitch } from '../lang-switch/lang-switch';
import { INSTANCE } from '../../core/instance';

interface NavItem {
  label: string;
  link: string;
  fragment?: string;
  /** false = also active on the pages below it (Návody on every category and guide) */
  exact?: boolean;
}

@Component({
  selector: 'app-header',
  imports: [RouterLink, RouterLinkActive, Icon, Logo, LangSwitch],
  templateUrl: './header.html',
  styleUrl: './header.scss',
  host: {
    '[class.is-solid]': 'scroll.scrolled() || menuOpen()',
    '(document:keydown.escape)': 'escape()',
    '(document:keydown)': 'shortcut($event)',
  },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Header {
  protected readonly i18n = inject(I18n);
  protected readonly instance = INSTANCE;
  protected readonly scroll = inject(Scroll);
  protected readonly auth = inject(Auth);
  private readonly router = inject(Router);
  private readonly forumUnread = inject(ForumUnreadCount);
  /** the sign-in comes back to this page; to a tool with the numbers of its shared link (?n=800), like the gate's own link */
  private readonly url = signal('');
  protected readonly accountLink = computed(() => {
    const url = this.url();
    // on /account itself: the page it was opened from stays the way back
    if (url.split(/[?#]/)[0] === this.i18n.path('account'))
      return { path: this.i18n.path('account'), query: this.router.parseUrl(url).queryParams as { next?: string } };
    return url.startsWith(this.i18n.path('tools') + '/') ? this.auth.accountLink(url) : this.auth.accountLink();
  });
  protected readonly menuOpen = signal(false);
  /** the site search (Gether 3. 11. 2026) – its code loads on the first opening only (a plain dynamic import: a
   *  @defer block would bring Angular's defer runtime into the initial bundle) */
  protected readonly searchOpen = signal(false);
  private searchOpener: HTMLElement | null = null;
  private search: ComponentRef<SiteSearch> | null = null;
  private readonly searchHost = inject(ViewContainerRef);
  private readonly burger = viewChild<ElementRef<HTMLButtonElement>>('burger');
  /** Escape in the account menu hides it until the pointer or the focus leaves */
  protected readonly menuClosed = signal(false);
  /** what the red "!" stands for, for screen readers */
  protected readonly missing = computed(() => {
    const t = this.i18n.t().nav;
    return [
      this.auth.needsName() ? t.nameMissing : '',
      this.auth.needsPower() ? t.powerMissing : '',
      this.auth.needsSurvey() ? t.surveyMissing : '',
      this.auth.needsOps() ? t.opsProblem : '',
    ]
      .filter(Boolean)
      .join(', ');
  });
  /** the red "!" items of both menus: what the profile misses, and for the superadmin the Django admin (`admin`) */
  protected readonly alertItems = computed(() => {
    const t = this.i18n.t().nav;
    const account = this.i18n.path('account');
    const items: { label: string; link: string; fragment?: string; admin?: boolean }[] = [];
    if (this.auth.needsName()) items.push({ label: t.setName, link: account, fragment: 'game-name' });
    if (this.auth.needsPower()) items.push({ label: t.setPower, link: account, fragment: 'power' });
    if (this.auth.needsSurvey()) items.push({ label: t.setSurvey, link: this.i18n.path('kvk') });
    if (this.auth.needsOps()) items.push({ label: t.checkOps, link: '/admin/', admin: true });
    return items;
  });

  /** the signed-in player's pages: the account menu (desktop) and the mobile menu */
  protected readonly accountItems = computed<{ label: string; link: string; icon: IconName; badge?: number; badgeLabel?: string }[]>(() => {
    const t = this.i18n.t().nav;
    return [
      { label: t.account, link: this.i18n.path('account'), icon: 'users' },
      // marches only once the superadmin approved the player (Gether 14. 10. 2026: no access to the tab before)
      ...(this.auth.user()?.approved ? [{ label: t.marches, link: this.i18n.path('playersMarches'), icon: 'shield' as const }] : []),
      // the reminders are bot DMs – not for a player without Discord
      ...(this.auth.user()?.local ? [] : [{ label: t.reminders, link: this.i18n.path('reminders'), icon: 'bell' as const }]),
      { label: t.kvk, link: this.i18n.path('kvk'), icon: 'swords' },
      // the anonymous forum – every signed-in player (Gether 25. 10. 2026); the address works without signing in too
      { label: t.forum, link: this.i18n.path('forum'), icon: 'messages-square', badge: this.forumUnread.count(), badgeLabel: t.unread },
      // the KvK evaluation – the superadmin and the players let in (Gether 13. 10. 2026)
      ...(this.auth.canEvaluate()
        ? [{ label: t.evaluation, link: this.i18n.path('evaluation'), icon: 'scale' as const }]
        : []),
      // strikes for rule violations (Gether 18. 11. 2026)
      // the board every approved player sees, the Správa tab for the players let in (Gether 18. 11. 2026)
      ...(this.auth.user()?.approved || this.auth.user()?.is_superuser
        ? [{ label: t.violations, link: this.i18n.path('violations'), icon: 'flag' as const }]
        : []),
      // the superadmin's list of players (Gether 20. 10. 2026)
      ...(this.auth.user()?.is_superuser
        ? [
            {
              label: t.players,
              link: this.i18n.path('players'),
              icon: 'crown' as const,
              badge: this.auth.user()?.pending_players,
              badgeLabel: t.waiting,
            },
          ]
        : []),
      // the look of the website (Gether 21. 12. 2026)
      ...(this.auth.user()?.is_superuser ? [{ label: t.design, link: this.i18n.path('design'), icon: 'palette' as const }] : []),
    ];
  });

  /** a tab (?tab=edit) or a filter is still the page of the menu item */
  protected readonly samePage: IsActiveMatchOptions = { paths: 'exact', queryParams: 'ignored', fragment: 'ignored', matrixParams: 'ignored' };

  protected readonly items = computed<NavItem[]>(() => {
    const t = this.i18n.t().nav;
    const home = this.i18n.path('home');
    const approved = !!this.auth.user()?.approved || !!this.auth.user()?.is_superuser;
    return [
      { label: t.about, link: this.i18n.path('about') },
      { label: t.calendar, link: this.i18n.path('calendar') },
      { label: t.alliance, link: home, fragment: 'alliance' },
      { label: t.guides, link: this.i18n.path('guideHub'), exact: false },
      // the tools and the Hall of Fame – for approved players only (Gether 24. 12. and 28. 10. 2026)
      ...(approved ? [{ label: t.tools, link: this.i18n.path('tools'), exact: false }] : []),
      { label: t.community, link: home, fragment: 'community' },
      ...(approved ? [{ label: t.hall, link: this.i18n.path('hall') }] : []),
    ];
  });

  constructor() {
    const doc = inject(DOCUMENT);
    const browser = isPlatformBrowser(inject(PLATFORM_ID));
    effect(() => {
      const open = this.menuOpen();
      doc.body.style.overflow = open ? 'hidden' : '';
      // the page under the open mobile menu is out of reach for Tab and screen readers
      if (browser) for (const el of doc.querySelectorAll('main, app-footer')) el.toggleAttribute('inert', open);
    });
    // back or forward under the open menu or search: the page behind them changes, so they give way to it
    const router = this.router;
    this.url.set(router.url);
    router.events.pipe(takeUntilDestroyed()).subscribe((e) => {
      if (e instanceof NavigationEnd) this.url.set(router.url);
      if (!(e instanceof NavigationStart) || e.navigationTrigger !== 'popstate') return;
      this.close();
      this.search?.instance.close();
    });
    // the mobile menu is hidden from 1024 px (header.scss): a tablet turned to landscape or a widened window closes
    // it, or the page under it would stay inert and unscrollable
    if (browser && typeof matchMedia === 'function') {
      const wide = matchMedia('(min-width: 1024px)');
      const onChange = () => wide.matches && this.close();
      wide.addEventListener?.('change', onChange);
      inject(DestroyRef).onDestroy(() => wide.removeEventListener?.('change', onChange));
    }
  }

  private readonly update = inject(SiteUpdate);

  protected toggle(): void {
    this.menuOpen.update((open) => !open);
  }

  protected close(): void {
    this.menuOpen.set(false);
  }

  protected async openSearch(event?: Event): Promise<void> {
    if (this.searchOpen()) return;
    this.searchOpener = (event?.currentTarget as HTMLElement | null) ?? (document.activeElement as HTMLElement | null);
    this.close();
    this.searchOpen.set(true);
    try {
      const { SiteSearch } = await import('../../shared/site-search/site-search');
      const ref = this.searchHost.createComponent(SiteSearch);
      this.search = ref;
      ref.instance.closed.subscribe(() => {
        ref.destroy();
        this.search = null;
        this.searchOpen.set(false);
        // the burger when it came from the phone menu (now closed), else the button or field it came from
        // (the closed menu is only `visibility: hidden`, its button still has an offsetParent)
        const opener = this.searchOpener;
        const visible = opener?.isConnected && opener.offsetParent && !opener.closest('#mobile-menu');
        (visible ? opener : this.burger()?.nativeElement)?.focus();
        this.searchOpener = null;
      });
    } catch {
      // offline or a new build without the chunk: nothing opens, the button works again
      this.searchOpen.set(false);
      this.update.partMissing();
    }
  }

  /** "/" opens the search, unless the visitor is typing somewhere */
  protected shortcut(event: KeyboardEvent): void {
    if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey || this.searchOpen()) return;
    const target = event.target;
    if (target instanceof Element && target.closest('input, textarea, select, [contenteditable]')) return;
    // the search would open over an open dialog
    if (document.querySelector('dialog[open]')) return;
    event.preventDefault();
    this.openSearch();
  }

  /** Escape closes the mobile menu and puts the focus back on its button (it was inside the menu) */
  protected escape(): void {
    // the account menu opened by the pointer: Escape puts it away without moving the mouse (nothing in it has the focus)
    if (document.querySelector('.account__menu:hover')) this.menuClosed.set(true);
    if (!this.menuOpen()) return;
    this.close();
    this.burger()?.nativeElement.focus();
  }

  protected closeMenu(event: Event): void {
    // back on the pill, so the keyboard user does not lose the place – first, its focusout opens the menu again
    (event.currentTarget as HTMLElement).querySelector<HTMLElement>('.account__link')?.focus();
    this.menuClosed.set(true);
  }
}
