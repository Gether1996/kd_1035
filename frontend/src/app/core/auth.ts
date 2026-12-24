import { isPlatformBrowser } from '@angular/common';
import { HttpClient, HttpErrorResponse, httpResource } from '@angular/common/http';
import { DOCUMENT, Injectable, PLATFORM_ID, computed, effect, inject, linkedSignal, signal, untracked } from '@angular/core';
import { firstValueFrom, Subscription } from 'rxjs';
import { reloadOnReturn } from '../shared/reload-on-return';
import { I18n, Lang } from './i18n/i18n';

export interface Player {
  /** null for a player without Discord */
  discord_id: string | null;
  /** signed up without Discord – the in-game name and a password (Gether 17. 10. 2026): no bot DMs */
  local?: boolean;
  name: string;
  avatar_url: string;
  /** typed by the player on /account, '' until then */
  ingame_name: string;
  /** SK/CZ picked on /account: the website opens in it, the bot writes in it (Gether 17. 10. 2026) */
  lang?: Lang;
  /** the current power in millions – the one of the KvK evaluation, typed on /account or by the superadmin; null = none */
  power?: number | null;
  /** the account overview (Gether 10. 11. 2026): written down on /account, null = not; missing in an older response */
  vip?: number | null;
  kill_points?: number | null;
  /** the best KvK acclaim the player ever reached (Gether 11. 11. 2026, in place of the deads) */
  highest_acclaim?: number | null;
  /** when the power, VIP, kill points or the highest acclaim were last written down (ISO) */
  stats_updated_at?: string | null;
  /** adds marches and KvK sign-ups – a new player waits for the superadmin (Gether 12. 10. 2026) */
  approved: boolean;
  /** agreed to the current terms of use – else the terms gate asks first */
  terms_accepted: boolean;
  is_staff: boolean;
  /** manages events (the admin, and in the calendar) */
  is_superuser: boolean;
  /** /evaluation: the superadmin, and the players the superadmin lets in (Gether 13. and 14. 10. 2026) – the
   * estimate with the variables, or only the published required acclaim (true with the first one too) */
  evaluation_settings?: boolean;
  /** the superadmin stopped the players' own power changes (Gether 18. 11. 2026) */
  power_locked?: boolean;
  /** /violations – yellow cards (Gether 18. 11. 2026) */
  violations?: boolean;
  evaluation_overview?: boolean;
  /** R4 (and the superadmin): every sign-up and march, and "Top 5 equip" of /evaluation (Gether 19. 10. 2026) */
  reviewer?: boolean;
  /** a KvK sign-up without the survey of its form (from before 20. 10. 2026) – the header reminds the player */
  kvk_survey_missing?: boolean;
  /** the superadmin only: the worker stopped, an old or failed backup, failed channel posts – the header's red "!" */
  ops?: { worker_stale: boolean; backup_stale: boolean; failed: number };
  /** the superadmin only: what the website still misses to work whole (backend overview.setup) */
  setup?: ('webhook' | 'bot' | 'links')[];
  /** the superadmin only: new players waiting for the approval – the number in the account menu */
  pending_players?: number;
}

export interface Me {
  /** signing in is on – without Discord always */
  login_enabled: boolean;
  /** false until DISCORD_CLIENT_ID/SECRET are set on the server */
  discord_login?: boolean;
  /** the sign-up without Discord takes new players (at most 10 wait for the approval at once) */
  signup_open?: boolean;
  user: Player | null;
}

/** Why the server refused the sign-up, the sign-in or the password: `detail`, and the password rules broken. */
export interface LocalAuthError {
  detail: string;
  errors?: string[];
}

/**
 * Player signed in with Discord (Django session). Only asked in the browser – prerendered pages render
 * neither the login button nor the player, so nothing jumps when the answer arrives.
 * The request also sets the csrftoken cookie that HttpClient sends back as X-CSRFToken.
 */
/** VIP levels go 1–19, the top one is SVIP – kept as 20 (Gether 12. 11. 2026) */
export const SVIP = 20;

/** The fields of the profile on /account: the in-game name, the power (M), VIP, kill points, the highest acclaim */
export interface ProfileFields {
  ingame_name?: string;
  power?: number | null;
  vip?: number | null;
  kill_points?: number | null;
  highest_acclaim?: number | null;
}

@Injectable({ providedIn: 'root' })
export class Auth {
  private readonly http = inject(HttpClient);
  private readonly i18n = inject(I18n);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly me = httpResource<Me>(() => (this.isBrowser ? '/api/auth/me/' : undefined));

  /** false while loading and during prerendering */
  readonly ready = computed(() => this.me.hasValue() || !!this.me.error());
  readonly failed = computed(() => !!this.me.error());
  readonly enabled = computed(() => this.me.hasValue() && this.me.value().login_enabled);
  /** a language picked in the header – it wins over the profile's until that is saved */
  private readonly picked = signal<Lang | null>(null);
  readonly user = computed(() => {
    const user = this.me.hasValue() ? this.me.value().user : null;
    const picked = this.picked();
    return user?.lang && picked ? { ...user, lang: picked } : user;
  });
  readonly discordLogin = computed(() => this.me.hasValue() && !!this.me.value().discord_login);
  readonly signupOpen = computed(() => this.me.hasValue() && this.me.value().signup_open !== false);
  /** signed in without an in-game name yet – the header shows a red "!" and the account page asks for it
   * (Gether 11. 10. 2026: required at the first sign-in, a reminder until it is set) */
  readonly needsName = computed(() => {
    const user = this.user();
    return !!user && !user.ingame_name.trim();
  });
  /** signed in without the current power – the same reminder as the name (Gether 14. 10. 2026), the power is not
   * required, the reminder stays until it is written down */
  readonly needsPower = computed(() => {
    const user = this.user();
    // locked by the superadmin: the player cannot write it, so nothing to remind of
    return !!user && (user.power ?? null) === null && !user.power_locked;
  });
  /** a KvK sign-up without its survey (Gether 20. 10. 2026) – the same reminder, it leads to /kvk */
  readonly needsSurvey = computed(() => !!this.user()?.kvk_survey_missing);
  /** the superadmin: the admin overview shows a problem (Gether's round of agents, 3. 11. 2026) */
  readonly needsOps = computed(() => {
    const ops = this.user()?.ops;
    return !!ops && (ops.worker_stale || ops.backup_stale || ops.failed > 0);
  });
  /** the red "!" in the header: something of the profile is missing, or the superadmin should check the admin */
  readonly needsAttention = computed(() => this.needsName() || this.needsPower() || this.needsSurvey() || this.needsOps());
  /** opens /evaluation – the account menu item and the links to it (/marches) show exactly then */
  readonly canEvaluate = computed(() => {
    const user = this.user();
    return !!user && (!!user.evaluation_settings || !!user.evaluation_overview || !!user.reviewer || user.is_superuser);
  });

  /** any newer answer about the player (signed out here, signed in again) starts it over */
  private readonly lost = linkedSignal({ source: () => (this.me.hasValue() ? this.me.value() : null), computation: () => false });
  /** the server does not know the signed-in player any more (signed out in another tab, an expired session). The page
   * stays as it is – what is typed would go with it – until the player signs in again in another tab. */
  readonly signedOut = computed(() => this.lost() && !!this.user());
  private asking: Subscription | null = null;

  /** another page was opened: the player that could not be asked for (a dropped signal, a deploy) is asked for again */
  retry(): void {
    if (this.failed()) this.me.reload();
  }

  /** after a refused request: still signed in? */
  checkSession(): void {
    if (this.user()) this.ask();
  }

  private ask(): void {
    if (this.asking) return;
    const before = this.me.value();
    this.asking = this.http.get<Me>('/api/auth/me/').subscribe({
      next: (me) => {
        this.asking = null;
        // signed in again, or something else was the reason: the approval taken back, new terms, the power locked – not
        // when something was saved meanwhile, this answer may be older
        if (!this.me.hasValue() || this.me.value() !== before) return;
        // – a visitor's one as well (the sign-up has a free place again)
        if ((me.user || !this.user()) && (this.lost() || JSON.stringify(me) !== JSON.stringify(before))) this.me.set(me);
        if (this.user()) this.lost.set(!me.user);
      },
      error: () => (this.asking = null),
    });
  }

  /** signed out here: an older answer on its way would bring the player back */
  private dropQuestions(): void {
    this.refreshing?.unsubscribe();
    this.asking?.unsubscribe();
    this.asking = null;
  }

  constructor() {
    if (this.isBrowser) {
      // back from the tab where the player signed in again
      const doc = inject(DOCUMENT);
      doc.addEventListener('visibilitychange', () => {
        if (doc.visibilityState === 'visible' && this.signedOut()) this.checkSession();
      });
    }
    // approved, signed in or out in another tab or on the phone while this one was open: the menu and the pages follow
    reloadOnReturn(() => {
      if (this.failed()) this.me.reload();
      else if (this.ready() && !this.signedOut()) this.ask();
    });
    // a language picked while loading goes to the profile once the player is known (nothing for a visitor); one picked
    // while another was being saved goes after it
    effect(() => {
      if (this.picked() && this.ready() && !this.savingLang()) untracked(() => this.syncLang());
    });
  }

  /** Full navigation to Discord; afterwards the player comes back to `next` (the current page by default). */
  loginUrl(next = this.i18n.switchPath(this.i18n.lang())): string {
    return '/api/auth/discord/login/?next=' + encodeURIComponent(next);
  }

  /** The signed-in player without Discord links the account to Discord – the same account, then with the bot's DMs. */
  linkUrl(next = this.i18n.path('account')): string {
    return '/api/auth/discord/login/?link=1&next=' + encodeURIComponent(next);
  }

  /** The page with every way to sign in (/account), coming back to `next` – the header, KvK and marches link there. */
  accountLink(next = this.i18n.switchPath(this.i18n.lang())): { path: string; query: { next?: string } } {
    const path = this.i18n.path('account');
    return { path, query: next === path ? {} : { next } };
  }

  /** A new player without Discord (`elapsed` = ms the form was open, `website` = the field hidden from people). */
  signUp(form: { name: string; password: string; website: string; elapsed: number }): Promise<void> {
    return this.local('signup', { ...form, lang: this.i18n.lang() });
  }

  /** Signs in with the in-game name and the password. */
  signIn(name: string, password: string): Promise<void> {
    return this.local('login', { name, password });
  }

  /** A new password with the superadmin's one-off code; signs the player in. */
  resetPassword(name: string, code: string, password: string): Promise<void> {
    return this.local('reset', { name, code, password });
  }

  /** The signed-in player without Discord changes the password. */
  async changePassword(current: string, password: string): Promise<void> {
    try {
      await firstValueFrom(this.http.post('/api/auth/local/password/', { current, password }));
    } catch (error) {
      throw localError(error);
    }
  }

  private async local(action: string, body: object): Promise<void> {
    try {
      this.me.set(await firstValueFrom(this.http.post<Me>(`/api/auth/local/${action}/`, body)));
    } catch (error) {
      throw localError(error);
    }
  }

  private refreshing: Subscription | null = null;

  /** ask the server again – e.g. the KvK sign-up saved the in-game name, a player was approved. The page stays as it is
   * when the answer does not come (a weak signal, a deploy); the last question wins. */
  reload(): void {
    if (!this.me.hasValue()) {
      this.me.reload();
      return;
    }
    this.refreshing?.unsubscribe();
    const before = this.me.value();
    this.refreshing = this.http.get<Me>('/api/auth/me/').subscribe({
      next: (me) => {
        if (!me.user && this.user()) this.lost.set(true);
        // something was saved meanwhile: this answer may be older
        else if (this.me.hasValue() && this.me.value() !== before) this.reload();
        else this.me.set(me);
      },
      error: () => {},
    });
  }

  async logout(): Promise<void> {
    await firstValueFrom(this.http.post('/api/auth/logout/', null));
    this.dropQuestions();
    this.me.reload();
  }

  /** The player's name in Rise of Kingdoms, so leadership recognises them ('' clears it). */
  /** The language of the website and of the bot's messages; the browser remembers it too (the language switch). */
  async saveLang(lang: Lang): Promise<void> {
    this.me.set(await firstValueFrom(this.http.patch<Me>('/api/auth/me/', { lang })));
    this.i18n.remember(lang);
  }

  /** The language switch in the header saves the profile language too, else the next visit would load the page again
   * in the old one. Without waiting: the page has switched already, a failure leaves the old profile language.
   * Nothing for a visitor, an account without a player (the admin signed in with the password) or the same language.
   * Before the first answer it waits: the old profile language would switch the page back (App). */
  followLang(lang: Lang): void {
    if (this.ready() && !this.user()?.lang) return;
    this.picked.set(lang);
    this.syncLang();
  }

  private readonly savingLang = signal(false);

  /** One save at a time: SK picked while CZ is being saved is saved after it, whichever the server had before. */
  private syncLang(): void {
    const lang = this.picked();
    if (!lang || !this.ready() || this.savingLang()) return;
    const saved = this.me.hasValue() ? this.me.value().user?.lang : undefined;
    if (!saved || saved === lang) return this.picked.set(null);
    this.savingLang.set(true);
    this.http.patch<Me>('/api/auth/me/', { lang }).subscribe({
      next: (me) => {
        this.me.set(me);
        this.savingLang.set(false);
      },
      error: () => {
        if (this.picked() === lang) this.picked.set(null);
        this.savingLang.set(false);
      },
    });
  }

  /** The player's current power in millions (null clears it) – the KvK evaluation counts with it. */
  /** The profile from /account in one save – only the fields that changed (null clears a number). */
  async saveProfile(fields: ProfileFields): Promise<void> {
    this.me.set(await firstValueFrom(this.http.patch<Me>('/api/auth/me/', fields)));
  }

  /** The player agrees to the current terms of use (the server saves the version and the time). */
  async acceptTerms(): Promise<void> {
    this.me.set(await firstValueFrom(this.http.post<Me>('/api/auth/terms/', null)));
  }

  /** Deletes the player's account on the website (their Discord account is not touched). */
  async deleteAccount(): Promise<void> {
    await firstValueFrom(this.http.delete('/api/auth/me/'));
    this.dropQuestions();
    this.me.reload();
  }
}

/** The server's reason as LocalAuthError; a lost connection or a server error is `failed`, the limit `throttled`. */
export function localError(error: unknown): LocalAuthError {
  if (error instanceof HttpErrorResponse) {
    if (error.status === 429) return { detail: 'throttled' };
    const body = error.error as Partial<LocalAuthError> | null;
    if (error.status < 500 && typeof body?.detail === 'string') return { detail: body.detail, errors: body.errors };
  }
  return { detail: 'failed' };
}
