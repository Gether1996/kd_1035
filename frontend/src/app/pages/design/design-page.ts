import { ChangeDetectionStrategy, Component, DestroyRef, EnvironmentInjector, computed, effect, inject, signal } from '@angular/core';
import { Auth } from '../../core/auth';
import { DESIGNS, Design, DesignId } from '../../core/design';
import { INSTANCE } from '../../core/instance';
import { I18n } from '../../core/i18n/i18n';
import { Seo } from '../../core/seo';
import { Icon } from '../../shared/icon';
import { focusWhenLost } from '../../shared/keep-focus';
import { PageHeader } from '../../shared/page-header';
import { DESIGN_TEXTS } from './texts';

/**
 * /dizajn – the superadmin picks the look of the website (Gether 21. 12. 2026: "nech mám prepínanie na iný dizajn").
 * Trying is only for their own browser, publishing is for everyone (core/design.ts). Not indexed, not in the sitemap.
 */
@Component({
  selector: 'app-design-page',
  imports: [PageHeader, Icon],
  template: `
    @let k = x();
    <app-page-header [crumbs]="crumbs()" [eyebrow]="k.eyebrow" [title]="k.title" [intro]="k.lead" />

    <div class="container content is-wide">
      @if (!auth.ready()) {
        <div class="placeholder" aria-hidden="true"></div>
      } @else if (!auth.user()?.is_superuser) {
        <p class="state">{{ k.onlySuperuser }}</p>
      } @else {
        <p class="message" role="status" [class.is-error]="failed()">{{ message() }}</p>
        <ul class="designs">
          @for (id of designs; track id) {
            <li class="design" [attr.data-design]="id" [class.is-shown]="shown() === id">
              <img class="design__art" [src]="'img/designs/' + id + '/preview.jpg'" width="960" height="540" alt="" />
              <div class="design__body">
                <div class="design__head">
                  <h2 class="design__name" tabindex="-1">{{ k.designs[id].name }}</h2>
                  @if (design.published() === id) {
                    <span class="tag"><svg appIcon="check"></svg> {{ k.published }}</span>
                  } @else if (design.tried() === id) {
                    <span class="tag">{{ k.tried }}</span>
                  }
                </div>
                <p class="design__text">{{ k.designs[id].text }}</p>
                <div class="design__colors" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
                <div class="design__actions">
                  @if (shown() !== id) {
                    <button type="button" class="pill-btn" (click)="tryOn(id)">
                      {{ k.tryOn }}<span class="sr-only"> – {{ k.designs[id].name }}</span>
                    </button>
                  }
                  @if (design.published() !== id) {
                    <button type="button" class="pill-btn pill-btn--quiet" [attr.aria-disabled]="busy() || null" (click)="publish(id)">
                      {{ k.publish }}<span class="sr-only"> – {{ k.designs[id].name }}</span>
                    </button>
                  }
                </div>
              </div>
            </li>
          }
        </ul>
      }
    </div>
  `,
  styleUrls: ['../reminders/reminders-page.scss', './design-page.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DesignPage {
  protected readonly i18n = inject(I18n);
  protected readonly auth = inject(Auth);
  protected readonly design = inject(Design);
  protected readonly x = computed(() => DESIGN_TEXTS[this.i18n.lang()]);
  protected readonly designs = DESIGNS;
  private readonly injector = inject(EnvironmentInjector);
  protected readonly shown = computed(() => this.design.tried() ?? this.design.published());
  protected readonly busy = signal(false);
  protected readonly failed = signal(false);
  private readonly saved = signal<DesignId | null>(null);
  protected readonly message = computed(() => {
    const saved = this.saved();
    if (this.failed()) return this.x().failed;
    return saved ? this.x().done.replace('{name}', this.x().designs[saved].name) : '';
  });

  protected readonly crumbs = computed(() => [
    { label: this.i18n.t().nav.home, link: this.i18n.path('home') },
    { label: this.x().title, link: this.i18n.path('design') },
  ]);

  constructor() {
    const seo = inject(Seo);
    effect(() => seo.set({ title: `${this.x().title} | ${INSTANCE.shortName}`, description: this.x().lead, noindex: true }));
    inject(DestroyRef).onDestroy(() => seo.set(null));
    effect(() => {
      if (this.auth.user()?.is_superuser) this.design.loadAll();
    });
  }

  /** the pressed button leaves its card */
  private keepFocus(id: DesignId): void {
    focusWhenLost(this.injector, () => [
      ...document.querySelectorAll<HTMLElement>(`.design[data-design='${id}'] button, .design[data-design='${id}'] .design__name`),
    ]);
  }

  protected tryOn(id: DesignId): void {
    this.saved.set(null);
    this.failed.set(false);
    this.design.tryOn(id);
    this.keepFocus(id);
  }

  protected async publish(id: DesignId): Promise<void> {
    if (this.busy()) return;
    this.busy.set(true);
    this.failed.set(false);
    this.saved.set(null);
    try {
      await this.design.publish(id);
      this.saved.set(id);
      this.keepFocus(id);
    } catch {
      this.failed.set(true);
    } finally {
      this.busy.set(false);
    }
  }
}
