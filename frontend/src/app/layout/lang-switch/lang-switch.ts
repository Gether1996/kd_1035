import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { NavigationCancel, NavigationCancellationCode, NavigationEnd, NavigationError, Router, RouterLink } from '@angular/router';
import { filter, take } from 'rxjs';
import { Auth } from '../../core/auth';
import { ENABLED_LANGS, I18n, Lang } from '../../core/i18n/i18n';
import { LANGS } from '../../core/i18n/langs';

/** Switch of the website's languages (SK / CZ on KD 1035; hidden on a website with one). Real links to the same page in the other language (crawlable, keeps the section and the query). */
@Component({
  selector: 'app-lang-switch',
  imports: [RouterLink],
  template: `
    <div class="lang" role="group" [attr.aria-label]="i18n.t().nav.language" [class.is-many]="options.length > 2" [style.--langs]="options.length" [style.--active]="active()">
      <span class="lang__thumb" aria-hidden="true"></span>
      @for (option of options; track option.lang) {
        <a
          [routerLink]="i18n.switchPath(option.lang)"
          [preserveFragment]="true"
          queryParamsHandling="preserve"
          [attr.hreflang]="option.lang"
          [attr.lang]="option.lang"
          [attr.aria-current]="i18n.lang() === option.lang ? 'true' : null"
          (click)="pick(option.lang, $event)"
        >
          <!-- the national flag next to the language (Gether 27. 10. 2026) -->
          <svg class="lang__flag" viewBox="0 0 30 20" aria-hidden="true">
            @if (option.lang === 'sk') {
              <rect width="30" height="6.67" fill="#fff" />
              <rect y="6.67" width="30" height="6.67" fill="#0b4ea2" />
              <rect y="13.33" width="30" height="6.67" fill="#ee1c25" />
              <path d="M7.4 4.6H15v5.1c0 3.4-3.8 5.4-3.8 5.4s-3.8-2-3.8-5.4z" fill="#ee1c25" stroke="#fff" stroke-width=".9" />
              <path d="M8 12.2q1.2-1.6 2.3-.2.9-1.4 1.8 0 1.1-1.4 2.3.2c-.9 1.7-3.2 2.9-3.2 2.9S8.9 13.9 8 12.2z" fill="#0b4ea2" />
              <path d="M11.2 6.2v5.4M9.8 7.7h2.8M9.2 9.5h4" stroke="#fff" stroke-width=".95" stroke-linecap="round" />
            } @else if (option.lang === 'cs') {
              <rect width="30" height="10" fill="#fff" />
              <rect y="10" width="30" height="10" fill="#d7141a" />
              <path d="M0 0l15 10L0 20z" fill="#11457e" />
            } @else {
              <rect width="30" height="20" fill="#012169" />
              <path d="M0 0l30 20M30 0L0 20" stroke="#fff" stroke-width="4" />
              <path d="M0 0l30 20M30 0L0 20" stroke="#c8102e" stroke-width="1.6" />
              <path d="M15 0v20M0 10h30" stroke="#fff" stroke-width="6.6" />
              <path d="M15 0v20M0 10h30" stroke="#c8102e" stroke-width="4" />
            }
          </svg>
          <span class="lang__label">{{ option.label }}</span>
        </a>
      }
    </div>
  `,
  styleUrl: './lang-switch.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LangSwitch {
  protected readonly i18n = inject(I18n);
  private readonly auth = inject(Auth);
  private readonly router = inject(Router);
  protected readonly options: { lang: Lang; label: string }[] = ENABLED_LANGS.map((lang) => ({
    lang,
    label: LANGS[lang].label,
  }));

  /** where the gold thumb stands */
  protected readonly active = computed(() => this.options.findIndex((o) => o.lang === this.i18n.lang()));

  /** The browser remembers the language; a signed-in player's profile follows it (the bot writes in it too). */
  protected pick(lang: Lang, click: MouseEvent): void {
    const before = this.i18n.lang();
    this.choose(lang);
    if (before === lang || click.ctrlKey || click.metaKey || click.shiftKey || click.altKey) return;
    // "discard what is typed?" – Cancel: the page stays in its language, and so does what was remembered. An older
    // navigation cut off by this one says nothing; after an error the page loads fresh, in the picked language.
    const over = (code: NavigationCancellationCode | undefined) =>
      code !== NavigationCancellationCode.SupersededByNewNavigation && code !== NavigationCancellationCode.Redirect;
    this.router.events
      .pipe(
        filter((e) => e instanceof NavigationEnd || e instanceof NavigationError || (e instanceof NavigationCancel && over(e.code))),
        take(1),
      )
      .subscribe((e) => {
        if (e instanceof NavigationCancel && e.code === NavigationCancellationCode.GuardRejected) this.choose(before);
      });
  }

  private choose(lang: Lang): void {
    this.i18n.remember(lang);
    this.auth.followLang(lang);
  }
}
