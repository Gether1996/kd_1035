import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Auth } from '../core/auth';
import { Design } from '../core/design';
import { I18n } from '../core/i18n/i18n';
import { DESIGN_TEXTS } from '../pages/design/texts';

/** While the superadmin tries a design: which one, that nobody else sees it, publish or stop (app.ts, loaded lazily). */
@Component({
  selector: 'app-design-bar',
  template: `
    @let k = x();
    @if (design.tried(); as id) {
      <div class="bar" role="status">
        <span>{{ failed() ? k.failed : k.trying.replace('{name}', k.designs[id].name) }}</span>
        @if (auth.user()?.is_superuser) {
          <button type="button" class="pill-btn" [attr.aria-disabled]="busy() || null" (click)="publish()">{{ k.publish }}</button>
        }
        <button type="button" class="pill-btn pill-btn--quiet" (click)="design.tryOn(null)">{{ k.stop }}</button>
      </div>
    }
  `,
  styles: `
    .bar {
      position: fixed;
      left: 50%;
      bottom: max(16px, env(safe-area-inset-bottom));
      z-index: 160;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: center;
      gap: 8px 12px;
      width: max-content;
      max-width: calc(100vw - 32px);
      padding: 10px 14px;
      border: 1px solid var(--line-strong);
      border-radius: var(--radius-sm);
      background: var(--bg-raised);
      box-shadow: 0 10px 30px rgb(0 0 0 / 45%);
      color: var(--text);
      font-size: 0.9375rem;
      translate: -50% 0;
    }
    /* a phone: the text on one row, both buttons on the other */
    @media (max-width: 560px) {
      .bar {
        width: calc(100vw - 24px);
        max-width: none;
        padding: 8px 10px 10px;
        gap: 8px;
        font-size: 0.875rem;
      }
      .bar span {
        flex: 1 0 100%;
        text-align: center;
      }
      .bar button {
        flex: 1 1 auto;
        padding-inline: 10px;
        letter-spacing: 0.04em;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DesignBar {
  protected readonly design = inject(Design);
  protected readonly auth = inject(Auth);
  private readonly i18n = inject(I18n);
  protected readonly x = computed(() => DESIGN_TEXTS[this.i18n.lang()]);
  protected readonly busy = signal(false);
  protected readonly failed = signal(false);

  protected async publish(): Promise<void> {
    const id = this.design.tried();
    if (!id || this.busy()) return;
    this.busy.set(true);
    this.failed.set(false);
    try {
      await this.design.publish(id);
    } catch {
      this.failed.set(true);
    } finally {
      this.busy.set(false);
    }
  }
}
