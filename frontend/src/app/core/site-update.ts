import { DOCUMENT, Injectable, PLATFORM_ID, inject, signal } from '@angular/core';
import { isPlatformBrowser } from '@angular/common';
import { GuardsCheckEnd, NavigationError, NavigationStart, Router } from '@angular/router';
import { DEFAULT_LANG, I18n } from './i18n/i18n';
import { storageKey } from './storage';
import { agreedToLeave } from './unsaved';

/** the app shell of the deployed build (served with no-cache) – it names the current main-<hash>.js */
const SHELL = '/index.csr.html';
const MAIN = /main-[\w-]+\.js/;
/** checks at most this often: on return to the tab, before a navigation and while the tab stays open */
const QUIET_MS = 60_000;
const EVERY_MS = 10 * 60_000;
/** a failed lazy chunk loads its page fresh at most once per address within this time (no reload loop) */
const RETRY_MS = 10_000;
const RETRY_KEY = storageKey('reloaded');

/**
 * Old tabs after a deploy (Gether 11. 10. 2026: a player's open tab still offered the armaments screenshot the server
 * no longer takes). The page compares its own main-<hash>.js with the deployed shell's; when a newer build is out,
 * the next click on a link loads the page fresh (nothing typed is lost mid-form) and a bar offers to reload now.
 * A lazy page whose chunk the deploy removed is loaded fresh too. Cookies and the remembered language stay.
 */
@Injectable({ providedIn: 'root' })
export class SiteUpdate {
  /** a newer build is deployed than the one running in this tab */
  readonly available = signal(false);
  /** the visitor closed the bar (the next page change still loads fresh) */
  readonly dismissed = signal(false);

  private readonly doc = inject(DOCUMENT);
  private readonly router = inject(Router);
  private readonly i18n = inject(I18n);
  private running: string | null = null;
  private last = 0;
  /** the page being opened that the new build should show – once the page left let the visitor go (unsaved work) */
  private fresh: string | null = null;

  constructor() {
    if (!isPlatformBrowser(inject(PLATFORM_ID))) return;
    this.running = this.doc.querySelector('script[src*="main-"]')?.getAttribute('src')?.match(MAIN)?.[0] ?? null;
    // ng serve has no hashed bundle – nothing to compare
    if (!this.running) return;
    this.last = Date.now();

    this.router.events.subscribe((e) => {
      if (e instanceof NavigationStart) {
        // a newer build: another page loads from the server instead of the old bundle; a query change on the same
        // page (guide search typed letter by letter, the commander finder) stays, nothing typed is lost
        // (nor the other language of the same page: it takes over what is typed – the profile, a tool)
        const other = this.pageOf(e.url) !== this.pageOf(this.router.url);
        this.fresh = e.navigationTrigger === 'imperative' && this.available() && other ? e.url : null;
        if (!this.available()) this.check();
      } else if (e instanceof GuardsCheckEnd) {
        if (this.fresh && e.shouldActivate) this.leave(() => this.go(e.url));
      } else if (e instanceof NavigationError && chunkMissing(e.error) && !this.fresh) {
        this.afterMissingChunk(e.url);
      }
    });
    this.doc.addEventListener('visibilitychange', () => {
      if (this.doc.visibilityState === 'visible') this.check();
    });
    // a phone restoring the tab from the back/forward cache
    this.doc.defaultView?.addEventListener('pageshow', (e) => e.persisted && this.check());
    setInterval(() => this.doc.visibilityState === 'visible' && this.check(true), EVERY_MS);
  }

  /** asks the server for the deployed shell (at most once a minute unless `force`); true when the server answered */
  async check(force = false): Promise<boolean> {
    if (!this.running || this.available() || (!force && Date.now() - this.last < QUIET_MS)) return this.available();
    this.last = Date.now();
    try {
      const response = await fetch(SHELL, { cache: 'no-store' });
      if (!response.ok) return false;
      const deployed = (await response.text()).match(MAIN)?.[0];
      if (deployed && deployed !== this.running) this.available.set(true);
      return true;
    } catch {
      // offline or the server is restarting – the next check tries again
      return false;
    }
  }

  /** the bar's button – asks first when something is not saved */
  reload(): void {
    if (this.mayDrop()) this.leave(() => this.restart());
  }

  /** nothing typed would be lost, or the visitor agrees to it */
  private mayDrop(): boolean {
    // the forms answer the same question as when the tab closes; asked here, because Safari on iPhone never does
    const unsaved = !window.dispatchEvent(new Event('beforeunload', { cancelable: true }));
    return !unsaved || confirm(this.i18n.t().leaveUnsaved);
  }

  /** a lazy part of the page (search, a dialog) did not load: after a deploy the bar says why at once */
  partMissing(): void {
    this.dismissed.set(false);
    void this.check(true);
  }

  /** a full load the visitor agreed to: the browser does not ask about unsaved work once more */
  private leave(load: () => void): void {
    agreedToLeave();
    load();
  }

  protected restart(): void {
    location.reload();
  }

  /** the page of an address, in whichever language */
  private pageOf(url: string): string {
    return pathOf(this.i18n.inLang(url, DEFAULT_LANG));
  }

  /** a lazy page failed to load: a deploy removed its chunk or a request dropped – the page loads fresh (a browser
   * may remember a failed chunk until then); offline (the server does not answer) the visitor stays put */
  private async afterMissingChunk(url: string): Promise<void> {
    // the other language of a page takes over what is typed there, but its dictionary may be gone with the old build
    if ((await this.check(true)) && this.mayDrop()) this.leave(() => this.reloadOnce(url));
  }

  private reloadOnce(url: string): void {
    try {
      const [at, previous] = (sessionStorage.getItem(RETRY_KEY) ?? '').split(' ');
      if (previous === url && Date.now() - Number(at) < RETRY_MS) return;
      sessionStorage.setItem(RETRY_KEY, `${Date.now()} ${url}`);
    } catch {
      // storage blocked – load it fresh anyway (a loop needs the chunk missing in the new build too)
    }
    this.go(url);
  }

  /** a full page load (a method, so the tests can watch it) */
  protected go(url: string): void {
    location.assign(url);
  }
}

function pathOf(url: string): string {
  return url.split(/[?#]/)[0];
}

/** the bundle of a lazy page is gone or could not be fetched (Chrome, Firefox, Safari wording) */
function chunkMissing(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /dynamically imported module|Importing a module script failed|Loading chunk/i.test(message);
}
