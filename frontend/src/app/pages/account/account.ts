import { isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  Injector,
  ElementRef,
  EnvironmentInjector,
  PLATFORM_ID,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  linkedSignal,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Auth, ProfileFields, SVIP } from '../../core/auth';
import { DEFAULT_LANG, ENABLED_LANGS, I18n, Lang, parseUrl } from '../../core/i18n/i18n';
import { LANGS } from '../../core/i18n/langs';
import { marchHasProblem } from '../../core/kvk-api';
import { MarchesApi } from '../../core/marches-api';
import { Seo } from '../../core/seo';
import { UnsavedWork } from '../../core/unsaved';
import { focusWhenLost, toField } from '../../shared/keep-focus';
import { Icon } from '../../shared/icon';
import { PageHeader } from '../../shared/page-header';
import { parseGameNumber, shortGameNumber } from '../../shared/game-number';
import { powerMillions } from '../../shared/power';
import { LocalLogin, PasswordForm } from './local-login';

/**
 * /account – the player's own account: sign in with Discord or without it (local-login.ts), in-game name, current power,
 * the password without Discord, sign out, delete; a link to the event reminders (/reminders).
 * Not indexed, not in the sitemap.
 */
/** what the profile's save says: saved, or why not */
type ProfileState = 'saved' | 'failed' | 'name' | 'required' | 'taken' | 'powerInvalid' | 'powerLocked' | 'invalid' | 'throttled';

/** what was typed into the profile but not saved when the language was switched – the page in the other language is a new
 * component */
let carried: { values: string[]; svip: boolean } | null = null;

@Component({
  selector: 'app-account',
  imports: [RouterLink, Icon, PageHeader, LocalLogin, PasswordForm],
  templateUrl: './account.html',
  styleUrl: './account.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Account {
  /** ?login=error|cancelled – set by the backend after an unsuccessful Discord sign-in */
  readonly login = input<string>();
  /** ?next= – after the first sign-in the player sets the in-game name here, then goes on to where they were going */
  readonly next = input<string>();

  protected readonly i18n = inject(I18n);
  protected readonly auth = inject(Auth);
  protected readonly t = this.i18n.t;

  /**
   * "Moje marche 2 na opravu" – the own marches (browser only, once the player is known); a pair or a formation the KvK
   * evaluation does not like. Nothing when the request fails.
   */
  private readonly ownMarches = inject(MarchesApi).list(() => !!this.auth.user()?.approved);
  protected readonly marchIssues = computed(() =>
    this.ownMarches.hasValue() ? this.ownMarches.value().marches.filter(marchHasProblem).length : 0,
  );

  /** first click on "delete" asks, the second one deletes */
  protected readonly confirming = signal(false);
  protected readonly busy = signal(false);
  protected readonly result = signal<'deleted' | 'failed' | null>(null);
  protected readonly saving = signal(false);
  /** the profile's one save (Gether 12. 11. 2026): what happened to it, and whether a field differs from the account */
  protected readonly profileState = signal<ProfileState | null>(null);
  /** the number the save could not read */
  protected readonly wrongStat = signal<'vip' | 'kp' | 'acclaim' | null>(null);
  protected readonly changed = signal(false);
  protected readonly langState = signal<'saved' | 'failed' | null>(null);
  /** the names of the languages in their own language, like the switch in the header */
  protected readonly langs: { lang: Lang; label: string }[] = ENABLED_LANGS.map((lang) => ({
    lang,
    label: LANGS[lang].name,
  }));
  protected readonly defaultLang = DEFAULT_LANG;

  protected readonly crumbs = computed(() => [
    { label: this.t().nav.home, link: this.i18n.path('home') },
    { label: this.t().account.title, link: this.i18n.path('account') },
  ]);

  protected readonly notice = computed(() => {
    const t = this.t().account;
    const result = this.result();
    if (result) return { text: result === 'deleted' ? t.deleted : t.actionError, error: result === 'failed' };
    const login = this.login();
    if (login === 'error') return { text: t.loginError, error: true };
    if (login === 'cancelled') return { text: t.loginCancelled, error: false };
    // the account without Discord linked to Discord, or that Discord account has its own account already
    if (login === 'linked') return { text: t.local.linked, error: false };
    if (login === 'taken') return { text: t.local.linkTaken, error: true };
    return null;
  });

  constructor() {
    // closing the tab; the route's guard (leave-guard.ts) asks for the rest
    this.unsaved.watch(() => this.dirty());
    // no in-game name yet: the field gets the focus once, so the player can type right away
    const isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
    effect(() => {
      const input = this.nameInput()?.nativeElement;
      if (!isBrowser || this.asked || !input || !this.auth.needsName()) return;
      this.asked = true;
      input.focus();
    });
    // changed on another device or by the superadmin meanwhile: a field being filled in keeps what is typed
    let before = this.shown();
    effect(() => {
      const shown = this.shown();
      untracked(() => {
        const old = before;
        before = shown;
        const fields = this.fields();
        if (!isBrowser || !fields || !this.changed() || this.saving()) return;
        const typed = fields.map((field) => field.value);
        const own = this.typed(...fields).map((value, i) => value !== old[i] && !(i === 2 && this.svip()));
        afterNextRender(
          () => {
            fields.forEach((field, i) => own[i] && (field.value = typed[i]));
            this.compare(...fields);
          },
          { injector: this.injector },
        );
      });
    });
    // signed in or out here (or the account deleted): the card with the pressed button is gone, the keyboard goes on
    // from the title of the one that came instead
    let card: string | null = null;
    effect(() => {
      const now = this.auth.user() ? 'account-name' : this.auth.ready() ? 'account-login' : null;
      if (!isBrowser || !now || now === card) return;
      if (card) focusWhenLost(this.environment, () => [document.getElementById(now)]);
      card = now;
    });
    // the language was switched with the profile half filled in: the page in the other language goes on with it
    effect(() => {
      const fields = this.fields();
      if (!isBrowser || !carried || !fields) return;
      const { values, svip } = carried;
      carried = null;
      untracked(() => {
        fields.forEach((field, i) => (field.value = values[i]));
        this.svip.set(svip);
        this.checkChanges(...fields);
      });
    });
    // the Hráči list was /account#hraci until 20. 10. 2026 (older Discord messages link there): on to its own page
    const fragment = inject(ActivatedRoute).snapshot.fragment;
    effect(() => {
      if (fragment === 'players' && this.auth.user()?.is_superuser) {
        void this.router.navigateByUrl(this.i18n.path('players'), { replaceUrl: true });
      }
    });
    const seo = inject(Seo);
    effect(() => seo.set({ ...this.t().seo.account, noindex: true }));
    inject(DestroyRef).onDestroy(() => seo.set(null));
  }

  /** the page the player was going to before the name was asked for – a path on this site only */
  protected readonly nextPage = computed(() => {
    const next = this.next() ?? '';
    const ours = next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/\\');
    // in the language the page has now – switched here, the new account and the way back follow it
    return ours ? this.i18n.inLang(next, this.i18n.lang()) : null;
  });
  private readonly router = inject(Router);
  private readonly nameInput = viewChild<ElementRef<HTMLInputElement>>('nameInput');
  private asked = false;
  private readonly powerInput = viewChild<ElementRef<HTMLInputElement>>('powerInput');
  private readonly vipInput = viewChild<ElementRef<HTMLInputElement>>('vipInput');
  private readonly kpInput = viewChild<ElementRef<HTMLInputElement>>('kpInput');
  private readonly acclaimInput = viewChild<ElementRef<HTMLInputElement>>('acclaimInput');
  /** the profile's fields in the order of shown(); null until they are there */
  private readonly fields = computed(() => {
    const all = [this.nameInput(), this.powerInput(), this.vipInput(), this.kpInput(), this.acclaimInput()];
    return all.every((field) => !!field) ? all.map((field) => field!.nativeElement) : null;
  });

  private readonly unsaved = inject(UnsavedWork);
  private readonly injector = inject(Injector);
  private readonly environment = inject(EnvironmentInjector);
  /** the profile is on screen and holds something else than the account */
  private readonly dirty = computed(() => this.changed() && !!this.fields());

  /** for the route's leave guard: nothing unsaved, the same page in the other language, or the player drops it */
  canLeave(url: string): boolean {
    if (!this.dirty()) return true;
    if (parseUrl(url).page !== 'account') return this.unsaved.canLeave();
    this.carry();
    return true;
  }

  /** what is typed goes on to the page in the other language */
  private carry(): void {
    const fields = this.fields();
    if (this.changed() && fields) carried = { values: fields.map((field) => field.value), svip: this.svip() };
  }

  /** signed in without Discord: on to the page the player came for */
  protected signedIn(): void {
    // what happened before the sign-in ("Prihlásenie sa nepodarilo", "Účet bol zmazaný") is over
    this.result.set(null);
    const next = this.nextPage();
    // the website goes on in the player's language, like after the sign-in with Discord (App follows it there)
    const own = this.auth.user()?.lang;
    const lang = this.i18n.enabled(own) ? own : this.i18n.lang();
    if (lang !== this.i18n.lang()) {
      this.i18n.remember(lang);
      void this.router.navigateByUrl(this.i18n.inLang(next ?? this.i18n.path('account'), lang), { replaceUrl: !next });
    } else if (next) {
      void this.router.navigateByUrl(next);
    } else if (this.login()) {
      void this.router.navigate([], { queryParams: { login: null }, queryParamsHandling: 'merge', replaceUrl: true });
    }
  }

  protected cancelDelete(button: HTMLButtonElement): void {
    if (this.busy()) return;
    this.confirming.set(false);
    button.focus();
  }

  /** the power as the field shows it: millions with a decimal comma, no thousands separator */
  protected powerText(power: number | null): string {
    return power === null ? '' : new Intl.NumberFormat(this.i18n.locale(), { maximumFractionDigits: 1, useGrouping: false }).format(power);
  }

  /** the power of the KvK evaluation (Gether 14. 10. 2026) – millions or the whole number from the game; empty clears it */
  /** "8.8B" – the field shows a number as the game does; '' = not written down */
  protected short(n: number | null | undefined): string {
    return n == null ? '' : shortGameNumber(n);
  }

  /** VIP 1–19; the top level SVIP is kept as 20 (Gether 12. 11. 2026) and switched on next to the field */
  protected readonly svipLevel = SVIP;
  private readonly savedSvip = computed(() => this.auth.user()?.vip === SVIP);
  /** a computed source: a new user object with the same VIP (the language saved) does not switch it back */
  protected readonly svip = linkedSignal(() => this.savedSvip());

  /** what each field shows for the account as saved – a field that differs lights up the save; SVIP counts as 'SVIP' */
  private shown(): string[] {
    const user = this.auth.user();
    return [
      user?.ingame_name ?? '',
      this.powerText(user?.power ?? null),
      user?.vip == null ? '' : user.vip === SVIP ? 'SVIP' : String(user.vip),
      this.short(user?.kill_points),
      this.short(user?.highest_acclaim),
    ];
  }

  /** what the fields hold now, in the order of shown() */
  private typed(...inputs: HTMLInputElement[]): string[] {
    return inputs.map((input, i) => (i === 2 && this.svip() ? 'SVIP' : input.value.trim()));
  }

  protected checkChanges(...inputs: HTMLInputElement[]): void {
    this.compare(...inputs);
    // typing again clears the last message, like every field did before
    this.profileState.set(null);
  }

  private compare(...inputs: HTMLInputElement[]): void {
    const shown = this.shown();
    this.changed.set(this.typed(...inputs).some((value, i) => value !== shown[i]));
  }

  protected profileText(state: ProfileState): string {
    const a = this.t().account;
    if (state === 'powerInvalid') return a.power.invalid;
    if (state === 'powerLocked') return a.stats.powerLocked;
    if (state === 'invalid') return a.stats.invalid;
    if (state === 'name' || state === 'throttled') return a.local.errors[state];
    return a.ingame[state];
  }

  /**
   * The profile in one save (Gether 12. 11. 2026): the in-game name (required – it can be changed, not cleared), the
   * power for the KvK evaluation – millions (101,5) or the whole number from the game – and the VIP level, kill points
   * and the highest acclaim of the account overview (VIP 1–19 or SVIP, the numbers as the game shows them, "8.8B"). Only the
   * fields that changed are sent, so an untouched power writes nothing into the evaluation's history; an emptied
   * number clears it.
   */
  protected async saveProfile(
    event: Event,
    name: HTMLInputElement,
    power: HTMLInputElement,
    vip: HTMLInputElement,
    kp: HTMLInputElement,
    acclaim: HTMLInputElement,
  ): Promise<void> {
    event.preventDefault();
    // aria-disabled, not disabled: the button keeps the focus while it saves
    if (this.saving()) return;
    this.profileState.set(null);
    // the field shows what was saved, also when only spaces around the name changed
    name.value = name.value.trim();
    if (!name.value) {
      // left empty: the old name back in the field next to "set your name" made no sense
      this.profileState.set('required');
      toField(name);
      return;
    }
    const millions = powerMillions(power.value);
    if (millions === undefined) {
      this.profileState.set('powerInvalid');
      toField(power);
      return;
    }
    const level = this.svip() ? SVIP : vip.value.trim() ? Number(vip.value.trim()) : null;
    // a plain number: kill points in billions, the acclaim in millions, as players say them
    const killPoints = parseGameNumber(kp.value, 1e9);
    const highest = parseGameNumber(acclaim.value, 1e6);
    // 20 only through the SVIP switch, never typed
    const vipOk = this.svip() || level === null || (Number.isInteger(level) && level >= 1 && level < SVIP);
    if (!vipOk || killPoints === undefined || highest === undefined) {
      this.profileState.set('invalid');
      const wrong = !vipOk ? 'vip' : killPoints === undefined ? 'kp' : 'acclaim';
      this.wrongStat.set(wrong);
      toField({ vip, kp, acclaim }[wrong]);
      return;
    }
    const shown = this.shown();
    const typed = this.typed(name, power, vip, kp, acclaim);
    const fields: ProfileFields = {};
    if (typed[0] !== shown[0]) fields.ingame_name = name.value;
    if (typed[1] !== shown[1]) fields.power = millions;
    if (typed[2] !== shown[2]) fields.vip = level;
    if (typed[3] !== shown[3]) fields.kill_points = killPoints;
    if (typed[4] !== shown[4]) fields.highest_acclaim = highest;
    if (!Object.keys(fields).length) {
      this.changed.set(false);
      return;
    }
    const inputs = [name, power, vip, kp, acclaim];
    const sent = { values: inputs.map((input) => input.value), svip: this.svip() };
    this.saving.set(true);
    try {
      await this.auth.saveProfile(fields);
      // the page writes the saved values into the fields, also over what was typed on while saving: that goes back, not
      // saved yet; the rest as the account shows it ("07" → 7, 8800000000 → 8.8B)
      const now = { values: inputs.map((input) => input.value), svip: this.svip() };
      await new Promise<void>((done) => afterNextRender(() => done(), { injector: this.injector }));
      if (now.svip !== sent.svip) this.svip.set(now.svip);
      this.shown().forEach((value, i) => {
        inputs[i].value = now.values[i] !== sent.values[i] ? now.values[i] : value === 'SVIP' ? '' : value;
      });
      this.compare(...inputs);
      this.profileState.set('saved');
      // the first sign-in goes on to the page the player came for
      const next = this.nextPage();
      if ('ingame_name' in fields && next && !this.auth.needsName()) void this.router.navigateByUrl(next);
    } catch (error) {
      // a player without Discord signs in with the name – another player's name is refused
      const refused = error instanceof HttpErrorResponse ? `${error.error?.ingame_name ?? ''}` : '';
      const taken = refused.includes('name_taken');
      // locked meanwhile by the superadmin (Gether 18. 11. 2026)
      const locked = error instanceof HttpErrorResponse && `${error.error?.power ?? ''}`.includes('power_locked');
      if (locked) {
        // the rest can be saved again right away: the power goes back and its field closes with the player asked again
        power.value = this.powerText(this.auth.user()?.power ?? null);
        this.compare(name, power, vip, kp, acclaim);
        this.auth.checkSession();
      }
      const throttled = error instanceof HttpErrorResponse && error.status === 429;
      this.profileState.set(
        taken ? 'taken' : refused === 'name' ? 'name' : locked ? 'powerLocked' : throttled ? 'throttled' : 'failed',
      );
    } finally {
      this.saving.set(false);
    }
  }

  /** SK/CZ for the website and the bot's messages; the page goes on in the language picked */
  protected async saveLang(lang: Lang): Promise<void> {
    if (this.saving()) return;
    this.langState.set(null);
    this.saving.set(true);
    try {
      await this.auth.saveLang(lang);
      this.langState.set('saved');
      if (lang !== this.i18n.lang()) {
        this.carry();
        // the page the player came for, in the language just picked
        const query = new URLSearchParams(location.search);
        const next = this.nextPage();
        if (next) query.set('next', this.i18n.inLang(next, lang));
        const search = query.toString() && `?${query}`;
        void this.router.navigateByUrl(this.i18n.path('account', lang) + search + location.hash, { replaceUrl: true });
      }
    } catch {
      this.langState.set('failed');
    } finally {
      this.saving.set(false);
    }
  }

  protected logout(): Promise<void> {
    return this.run(() => this.auth.logout(), null);
  }

  protected remove(): Promise<void> | void {
    if (!this.confirming()) {
      this.confirming.set(true);
      return;
    }
    return this.run(() => this.auth.deleteAccount(), 'deleted');
  }

  private async run(action: () => Promise<void>, done: 'deleted' | null): Promise<void> {
    // aria-disabled, not disabled: a refused sign-out or deletion leaves the focus on its button
    if (this.busy()) return;
    this.busy.set(true);
    this.result.set(null);
    try {
      await action();
      this.changed.set(false);
      this.result.set(done);
      this.confirming.set(false);
    } catch {
      this.result.set('failed');
    } finally {
      this.busy.set(false);
    }
  }
}
