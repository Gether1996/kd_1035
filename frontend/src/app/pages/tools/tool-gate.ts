import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, map } from 'rxjs';
import { Auth } from '../../core/auth';
import { I18n } from '../../core/i18n/i18n';
import { PendingApproval } from '../../shared/pending-approval';
import { TOOL_TEXTS } from './texts';

/** The tools are for signed-in players the superadmin approved (Gether 24. 12. 2026); a page shows its tool once this
 * is true – never while prerendering, so the static HTML has only the heading. */
export function toolsOpen() {
  const auth = inject(Auth);
  return computed(() => auth.ready() && (!!auth.user()?.approved || !!auth.user()?.is_superuser));
}

/**
 * Shown instead of a tool to everyone else: a visitor gets the link to sign in (and comes back to the tool with what the
 * address carried), a player
 * waiting for the approval is told so. The calculation runs in the browser with no data of the server, so this keeps
 * the tools out of sight, it does not protect anything secret.
 */
@Component({
  selector: 'app-tool-gate',
  imports: [RouterLink, PendingApproval],
  template: `
    @if (!auth.ready()) {
      <div class="gate__wait"><p>{{ x().gate.waiting }}</p></div>
    } @else if (auth.failed()) {
      <p class="gate">{{ x().gate.failed }}</p>
    } @else if (!auth.user()) {
      <p class="gate">
        {{ x().gate.signIn }}
        <a [routerLink]="login().path" [queryParams]="login().query">{{ i18n.t().nav.login }}</a>
      </p>
    } @else {
      <app-pending-approval />
    }
  `,
  styles: `
    :host {
      display: block;
    }

    .gate {
      padding: 40px 20px;
      border: 1px dashed var(--line-strong);
      border-radius: var(--radius);
      color: var(--text-dim);
      text-align: center;

      a {
        color: var(--gold-300);
        font-weight: 600;
      }
    }

    .gate__wait {
      min-height: 220px;
      color: var(--text-dim);
      text-align: center;
    }

    /* usually the answer is here at once: the words come only when it takes longer */
    .gate__wait p {
      padding-top: 40px;
      animation: gate-wait 0.2s 1.2s backwards;
    }

    @keyframes gate-wait {
      from {
        opacity: 0;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ToolGate {
  protected readonly auth = inject(Auth);
  protected readonly i18n = inject(I18n);
  protected readonly x = computed(() => TOOL_TEXTS[this.i18n.lang()]);
  private readonly router = inject(Router);
  private readonly url = toSignal(
    this.router.events.pipe(
      filter((event) => event instanceof NavigationEnd),
      map(() => this.router.url),
    ),
    { initialValue: this.router.url },
  );
  /** back to this very address after the sign-in: a shared link keeps its numbers (?n=800), unlike on other pages */
  protected readonly login = computed(() => this.auth.accountLink(this.url()));
}
