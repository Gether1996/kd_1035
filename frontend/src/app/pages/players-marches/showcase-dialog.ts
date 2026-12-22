import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { I18n } from '../../core/i18n/i18n';
import { Icon } from '../../shared/icon';
import { Showcase, showcaseImage } from './showcase-image';

/**
 * The account as a picture: a preview with "Kopírovať" (straight into a Discord chat), "Stiahnuť" and, on a phone,
 * "Zdieľať". Drawn on opening, so the buttons act right within the click – the clipboard and the share sheet ask for
 * that. Created on demand by AccountOverview.
 */
@Component({
  selector: 'app-showcase-dialog',
  imports: [Icon],
  template: `
    @let x = t();
    <dialog
      #dialog
      class="modal modal--wide"
      aria-labelledby="picture-title"
      (close)="closed.emit()"
      (mousedown)="pressed = $event.target"
      (click)="backdrop($event)"
    >
      <div class="modal__body">
        <header class="modal__head">
          <h2 class="modal__title" id="picture-title">{{ x.title }}</h2>
          <button type="button" class="modal__close" [attr.aria-label]="i18n.t().update.close" (click)="close()"><svg appIcon="x"></svg></button>
        </header>
        @if (url(); as src) {
          <img class="picture" [src]="src" [alt]="alt()" />
          <div class="actions">
            @if (canCopy) {
              <button type="button" class="pill-btn" (click)="copy()"><svg appIcon="copy"></svg>{{ x.copy }}</button>
            }
            <a class="pill-btn" [class.pill-btn--quiet]="canCopy" [href]="src" [download]="file()!.name">
              <svg appIcon="download"></svg>{{ x.download }}
            </a>
            @if (canShare()) {
              <button type="button" class="pill-btn pill-btn--quiet" (click)="share()"><svg appIcon="send"></svg>{{ x.send }}</button>
            }
          </div>
        } @else if (!failed()) {
          <div class="picture picture--loading" aria-hidden="true"></div>
        }
        <p class="state" [class.is-error]="failed() || copied() === false" role="status">
          @if (failed()) {
            {{ x.error }}
          } @else if (!url()) {
            {{ x.making }}
          } @else if (copied() !== null) {
            {{ copied() ? x.copied : x.notCopied }}
          } @else {
            {{ x.note }}
          }
        </p>
      </div>
    </dialog>
  `,
  styleUrl: './showcase-dialog.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShowcaseDialog {
  readonly data = input.required<Showcase>();
  readonly closed = output<void>();

  protected readonly i18n = inject(I18n);
  protected readonly t = computed(() => this.i18n.t().playersMarches.account.picture);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  protected readonly file = signal<File | null>(null);
  protected readonly url = signal<string | null>(null);
  protected readonly failed = signal(false);
  /** null = not tried yet */
  protected readonly copied = signal<boolean | null>(null);
  protected readonly canCopy = typeof ClipboardItem !== 'undefined' && !!navigator.clipboard?.write;
  protected readonly canShare = computed(() => {
    const file = this.file();
    return !!file && !!navigator.canShare?.({ files: [file] }) && matchMedia('(pointer: coarse)').matches;
  });
  protected readonly alt = computed(() => {
    const { name, marches } = this.data();
    const [one, few, many] = this.i18n.t().playersMarches.count;
    const count = marches.length === 1 ? one : marches.length < 5 ? few : many;
    return this.t().alt.replace('{name}', name).replace('{count}', count.replace('{n}', '' + marches.length));
  });

  /** where the mouse went down: a drag that ends on the backdrop also clicks the <dialog> */
  protected pressed: EventTarget | null = null;

  constructor() {
    const doc = inject(DOCUMENT);
    let gone = false;
    afterNextRender(() => {
      const dialog = this.dialog().nativeElement;
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
      doc.body.style.overflow = 'hidden';
      showcaseImage(this.data()).then(
        (blob) => {
          if (gone) return;
          const name = this.data().name.normalize('NFKD').replace(/[^\w-]+/g, '').toLowerCase();
          this.file.set(new File([blob], `${name || 'rok'}-marches.png`, { type: 'image/png' }));
          this.url.set(URL.createObjectURL(blob));
        },
        () => this.failed.set(true),
      );
    });
    inject(DestroyRef).onDestroy(() => {
      gone = true;
      doc.body.style.overflow = '';
      const url = this.url();
      if (url) URL.revokeObjectURL(url);
    });
  }

  protected async copy(): Promise<void> {
    try {
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': this.file()! })]);
      this.copied.set(true);
    } catch {
      this.copied.set(false);
    }
  }

  protected share(): void {
    // closing the share sheet rejects too: nothing to say
    navigator.share({ files: [this.file()!] }).catch(() => undefined);
  }

  protected backdrop(event: MouseEvent): void {
    const dialog = this.dialog().nativeElement;
    if (event.target === dialog && this.pressed === dialog) this.close();
  }

  protected close(): void {
    this.dialog().nativeElement.close();
  }
}
