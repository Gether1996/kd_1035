import { isPlatformBrowser } from '@angular/common';
import { HttpErrorResponse, httpResource } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  DestroyRef,
  ElementRef,
  PLATFORM_ID,
  afterRenderEffect,
  computed,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { Router, RouterLink } from '@angular/router';
import { GuideDetail, GuidesApi } from '../../core/guides-api';
import { GUIDE_CATEGORIES, GuideCategory, I18n, categoryOfSegment, categorySegment } from '../../core/i18n/i18n';
import { Seo } from '../../core/seo';
import { Breadcrumbs } from '../../shared/breadcrumbs';
import { CopyLinkStatus } from '../../shared/copy-link';
import { Icon, IconName } from '../../shared/icon';
import { NotFoundLinks, notFoundMeta } from '../../shared/not-found';
import { TOOL_TEXTS } from '../tools/texts';
import { toolsOpen } from '../tools/tool-gate';
import { GuideEvents } from './guide-events';
import { relatedGuides } from './related';
import { INSTANCE } from '../../core/instance';

/** px – an image at least this wide is a picture to look at, not a portrait or an icon in the text */
const PICTURE = 160;

/** /guides/:category/:slug – one guide; its HTML comes from the admin. */
@Component({
  selector: 'app-guide-page',
  imports: [RouterLink, Breadcrumbs, GuideEvents, Icon, NotFoundLinks],
  templateUrl: './guide-page.html',
  styleUrl: './guides.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GuidePage {
  /** route parameters; the category as the address has it ("equipment") */
  readonly category = input.required<string>();
  readonly slug = input.required<string>();

  protected readonly i18n = inject(I18n);
  /** the link to a tool only for who may open it */
  protected readonly toolsOpen = toolsOpen();
  protected readonly guides = inject(GuidesApi);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly doc = inject(DOCUMENT);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  private readonly res = httpResource<GuideDetail>(() =>
    this.isBrowser ? `/api/guides/${encodeURIComponent(this.slug())}/` : undefined,
  );

  protected readonly guide = computed(() => (this.res.hasValue() ? this.res.value() : null));
  protected readonly notFound = computed(() => {
    const error = this.res.error();
    return error instanceof HttpErrorResponse && error.status === 404;
  });
  protected readonly failed = computed(() => !!this.res.error() && !this.notFound());

  protected readonly categoryKey = computed(() => {
    const key = this.guide()?.category as GuideCategory | undefined;
    return key ? (GUIDE_CATEGORIES.includes(key) ? key : null) : categoryOfSegment(this.category());
  });
  protected readonly title = computed(() => {
    const g = this.guide();
    return g ? this.guides.title(g) : '';
  });
  /** the tool in /tools that counts what the guide is about – a button above the text; `open` = for visitors too */
  protected readonly tool = computed<{ link: string; icon: IconName; label: string; open?: boolean } | null>(() => {
    const tools = TOOL_TEXTS[this.i18n.lang()].items;
    switch (this.slug()) {
      case 'zenith-of-power':
        return { link: this.i18n.path('skins'), icon: 'castle', label: this.i18n.t().guides.featured.skins.cta };
      case 'crystal-tech':
        return { link: this.i18n.path('crystal'), icon: 'gem', label: tools.crystal.title };
      case 'more-than-gems':
      case 'wheel-of-fortune':
        return { link: this.i18n.path('gems'), icon: 'gift', label: tools.gems.title };
      case 'maximum-speedups-from-forts':
        return { link: this.i18n.path('ap'), icon: 'flame', label: tools.ap.title };
      case 'commander-reset':
        return { link: this.i18n.path('heads'), icon: 'crown', label: tools.heads.title };
      case 'before-migration':
        return { link: this.i18n.path('passports'), icon: 'map', label: tools.passports.title, open: true };
      default:
        return null;
    }
  });
  /** events linked to the guide with their next run – the "V kalendári" card (older API: none) */
  protected readonly events = computed(() => this.guide()?.events ?? []);
  /** Already cleaned by the backend (nh3) when saved – trusted so embeds and inline styles survive. */
  protected readonly content = computed(() => {
    const g = this.guide();
    return g ? this.sanitizer.bypassSecurityTrustHtml(this.guides.html(g)) : '';
  });

  protected readonly crumbs = computed(() => {
    const t = this.i18n.t();
    const key = this.categoryKey();
    return [
      { label: t.nav.home, link: this.i18n.path('home') },
      { label: t.nav.guides, link: this.i18n.path('guideHub') },
      ...(key ? [{ label: t.guides.categories[key].title, link: this.i18n.guidePath(key) }] : []),
      ...(this.guide() ? [{ label: this.title(), link: this.i18n.guidePath(this.guide()!.category, this.slug()) }] : []),
    ];
  });

  /** "Súvisiace návody" – only once both the guide and the list are loaded; none without a match or on a list error */
  protected readonly related = computed(() => {
    const g = this.guide();
    return g && this.guides.ready() ? relatedGuides(g, this.guides.all()) : [];
  });

  /** "Kopírovať odkaz": 'copied' for a moment, or the URL to copy by hand when neither clipboard nor share worked */
  private readonly manualInput = viewChild<ElementRef<HTMLInputElement>>('manual');
  protected readonly copyStatus = new CopyLinkStatus(() => this.manualInput()?.nativeElement);

  /** No `await` before this call: the clipboard needs the click's user activation. */
  protected copyLink(): void {
    const g = this.guide();
    if (!g) return;
    // the page's own address in its language, without a query or hash
    this.copyStatus.copy(this.doc.location.origin + this.i18n.guidePath(g.category, g.slug), this.title());
  }

  /** image from the article shown full screen – a modal dialog: above the header and the footer, Esc closes it */
  protected readonly lightbox = signal<string | null>(null);
  private readonly prose = viewChild<ElementRef<HTMLElement>>('prose');
  private readonly lightboxDialog = viewChild<ElementRef<HTMLDialogElement>>('zoomed');

  protected zoom(event: Event): void {
    const target = event.target as HTMLElement;
    // the guide's own table of contents (guides/sanitize.py): "#…" alone would lead to the home page (<base href="/">)
    const anchor = target.closest('a')?.getAttribute('href');
    if (anchor?.startsWith('#')) {
      event.preventDefault();
      const section = document.getElementById(anchor.slice(1));
      if (!section) return;
      section.tabIndex = -1;
      section.focus({ preventScroll: true });
      section.scrollIntoView();
      return;
    }
    if (!(target instanceof HTMLImageElement) || target.closest('a')) return;
    // Space would scroll the page
    event.preventDefault();
    this.lightbox.set(target.currentSrc || target.src);
  }

  /** closed, not only taken away: the browser puts the focus back on the picture */
  protected closeZoom(dialog: HTMLDialogElement): void {
    if (dialog.open && typeof dialog.close === 'function') dialog.close();
    else this.lightbox.set(null);
  }

  constructor() {
    const seo = inject(Seo);
    const router = inject(Router);

    effect(() => {
      const dialog = this.lightboxDialog()?.nativeElement;
      if (!dialog || dialog.open) return;
      // older test DOMs only know the attribute
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
    });

    // a table wider than the phone scrolls sideways – with the keyboard only when it can be focused (Safari)
    afterRenderEffect((onCleanup) => {
      this.content();
      const prose = this.prose()?.nativeElement;
      if (!prose) return;
      const mark = () => {
        for (const table of prose.querySelectorAll('table')) {
          if (table.scrollWidth > table.clientWidth) table.tabIndex = 0;
          else table.removeAttribute('tabindex');
        }
        // a picture opens full screen with the keyboard too; the small portraits and icons are no stops on the way
        for (const image of prose.querySelectorAll('img')) {
          if (image.clientWidth < PICTURE || image.closest('a')) continue;
          image.tabIndex = 0;
          image.setAttribute('role', 'button');
          if (!image.alt) image.setAttribute('aria-label', this.title());
        }
      };
      mark();
      if (typeof ResizeObserver === 'undefined') return;
      // the phone turned
      const observer = new ResizeObserver(mark);
      observer.observe(prose);
      onCleanup(() => observer.disconnect());
    });

    // a related guide opens in this same component: no copy feedback from the previous guide
    effect(() => {
      this.slug();
      untracked(() => {
        this.copyStatus.reset();
        // nor its title in the tab while the next one loads
        seo.set(null);
      });
    });

    effect(() => {
      // unknown or unpublished slug: the server answered 404 with noindex (guides.views.guide_page) – the same here,
      // also for a guide hidden while the page was open
      if (this.notFound()) {
        seo.set(notFoundMeta(this.i18n.t()));
        return;
      }
      const g = this.guide();
      if (!g) return;
      // moved to another category in the admin, or opened on its old Slovak address (guides/slugs.py) → correct address
      if (categorySegment(g.category) !== this.category() || g.slug !== this.slug()) {
        router.navigateByUrl(this.i18n.guidePath(g.category, g.slug), { replaceUrl: true });
        return;
      }
      seo.set({
        title: `${this.title()} | ${INSTANCE.shortName}`,
        description: this.guides.excerpt(g),
        breadcrumbs: this.crumbs(),
      });
    });
    inject(DestroyRef).onDestroy(() => seo.set(null));
  }
}
