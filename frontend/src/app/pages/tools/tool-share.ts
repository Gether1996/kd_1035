import { ChangeDetectionStrategy, Component, DOCUMENT, ElementRef, computed, inject, input, viewChild } from '@angular/core';
import { I18n, Page } from '../../core/i18n/i18n';
import { CopyLinkStatus } from '../../shared/copy-link';
import { Icon } from '../../shared/icon';

const TEXTS = {
  sk: { copy: 'Kopírovať odkaz', copied: 'Odkaz skopírovaný', failed: 'Skopíruj odkaz ručne:' },
  cs: { copy: 'Kopírovat odkaz', copied: 'Odkaz zkopírován', failed: 'Zkopíruj odkaz ručně:' },
  en: { copy: 'Copy link', copied: 'Link copied', failed: 'Copy the link by hand:' },
};

/** "Kopírovať odkaz" under a tool: its page with everything the player has set (`params` = the query of the address). */
@Component({
  selector: 'app-tool-share',
  imports: [Icon],
  template: `
    <button type="button" class="pill-btn" (click)="copy()"><svg appIcon="link"></svg> {{ x().copy }}</button>
    <p class="share__status" role="status">
      @if (status.copied()) {
        <svg appIcon="check"></svg> {{ x().copied }}
      }
    </p>
    @if (status.manualUrl(); as url) {
      <label class="field share__manual">
        <span class="field__label">{{ x().failed }}</span>
        <input #manualField class="input" type="url" readonly [value]="url" (focus)="manualField.select()" />
      </label>
    }
  `,
  styleUrl: './tool-share.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ToolShare {
  readonly page = input.required<Exclude<Page, 'guides' | 'guide'>>();
  readonly params = input.required<Record<string, string>>();
  readonly title = input.required<string>();

  private readonly i18n = inject(I18n);
  private readonly doc = inject(DOCUMENT);
  private readonly manual = viewChild<ElementRef<HTMLInputElement>>('manualField');
  protected readonly status = new CopyLinkStatus(() => this.manual()?.nativeElement);
  protected readonly x = computed(() => TEXTS[this.i18n.lang()]);

  /** No `await` before the copy: the clipboard needs the click's user activation. */
  protected copy(): void {
    const query = new URLSearchParams(this.params()).toString();
    this.status.copy(`${this.doc.location.origin}${this.i18n.path(this.page())}${query && '?' + query}`, this.title());
  }
}
