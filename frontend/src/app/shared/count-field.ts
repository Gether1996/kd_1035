import { ChangeDetectionStrategy, Component, DestroyRef, Directive, ElementRef, HostAttributeToken, Injectable, computed, inject, input, output, signal } from '@angular/core';
import { Lang } from '../core/i18n/langs';
import { I18n } from '../core/i18n/i18n';
import { parseGameNumber } from './game-number';

const TOO_MUCH: Record<Lang, string> = {
  sk: 'Označené číslo je priveľké, najviac {max}.',
  cs: 'Označené číslo je příliš velké, nejvíc {max}.',
  en: 'The marked number is too big, {max} at most.',
};

const TEXTS: Record<Lang, string> = {
  sk: 'Označenému číslu nerozumiem. Napíš ho napríklad 12500, na počítači aj 20K alebo 1,5M.',
  cs: 'Označenému číslu nerozumím. Napiš ho třeba 12500, na počítači i 20K nebo 1,5M.',
  en: 'The marked number is not clear. Write it like 12500, on a computer also 20K or 1.5M.',
};

/** a whole number typed as the game writes it ("12 500", "20K", "1,5M"); null = empty, undefined = not one or over `max` */
export function readCount(text: string, max: number): number | null | undefined {
  const n = parseGameNumber(text);
  return n != null && n > max ? undefined : n;
}

/** the text of a shared link or of a field filled in before the page came alive, as the digits of a field */
export function countText(text: unknown, max: number): string {
  const plain = String(text ?? '');
  // "1," or "12 " with the cursor still in it, "-5"
  const n = parseGameNumber(plain) ?? parseGameNumber(plain.replace(/^\D+|\D+$/g, ''));
  return n == null ? '' : String(Math.min(n, max));
}

/** the fields of one page left with something that is not a number – provided by the page */
@Injectable()
export class CountFields {
  private readonly left = signal<readonly CountField[]>([]);

  /** the first marked field of a note */
  unread(note: string): CountField | undefined {
    return this.left().find((field) => field.note() === note && field.invalid());
  }

  /** a result would be without the marked number and still look right */
  readonly anyUnread = computed(() => this.left().some((field) => field.invalid()));

  mark(field: CountField, unread: boolean): void {
    this.left.update((fields) => [...fields.filter((f) => f !== field), ...(unread ? [field] : [])]);
  }

  /** the page empties its fields: also those it already counts as empty */
  clear(note = 'count-note'): void {
    this.left().filter((field) => field.note() === note).forEach((field) => field.clear());
    this.left.update((fields) => fields.filter((field) => field.note() !== note));
  }
}

/**
 * A field for a count: keeps the text while it is typed ("1,5" is on the way to "1,5M"), hands over whole digits and
 * shows them on leaving. What is no number counts as empty, stays in the field as it is and is marked – never read as
 * another one ("1,5M" was 15, "20K" 20). `count` = the value of the page, as the field shows it. The keyboard of a phone
 * stays the one with digits (inputmode numeric): the units are for a computer and for pasted numbers.
 */
@Directive({
  selector: 'input[appCount]',
  host: {
    '[value]': 'shown()',
    '[attr.aria-invalid]': 'invalid() || null',
    '[attr.aria-describedby]': 'described()',
    '(input)': 'type()',
    '(change)': 'leave()',
    // the same wrong text typed again is no change for the browser
    '(blur)': 'leave()',
  },
})
export class CountField {
  readonly count = input.required<string | number | null>();
  readonly max = input.required<number>();
  /** the `name` of the <app-count-note> next to the field */
  readonly note = input('count-note');
  /** the digits, '' for nothing */
  readonly counted = output<string>();

  private readonly field = inject<ElementRef<HTMLInputElement>>(ElementRef).nativeElement;
  private readonly fields = inject(CountFields, { optional: true });
  private readonly value = computed(() => String(this.count() ?? ''));
  private readonly typed = signal<string | null>(null);
  private readonly gone = signal(false);
  private readonly read = computed(() => readCount(this.typed() ?? '', this.max()));
  /** the page still holds what was typed – not a value from a button or another address */
  private readonly mine = computed(() => this.typed() !== null && (Number(this.value()) || 0) === (this.read() ?? 0));

  protected readonly shown = computed(() => (this.mine() ? this.typed()! : this.value()));
  readonly invalid = computed(() => this.gone() && this.mine() && this.read() === undefined);

  readonly tooMuch = computed(() => (parseGameNumber(this.typed() ?? '') ?? 0) > this.max());

  private readonly hint = inject(new HostAttributeToken('aria-describedby'), { optional: true });
  protected readonly described = computed(() => [this.hint, this.invalid() && this.note()].filter(Boolean).join(' ') || null);

  constructor() {
    inject(DestroyRef).onDestroy(() => this.fields?.mark(this, false));
  }

  protected type(): void {
    this.typed.set(this.field.value);
    this.gone.set(false);
    this.counted.emit(String(this.read() ?? ''));
  }

  protected leave(): void {
    if (this.typed() === null) return;
    this.gone.set(true);
    const unread = this.read() === undefined;
    if (!unread) this.typed.set(null);
    this.fields?.mark(this, unread);
  }

  clear(): void {
    this.typed.set(null);
  }
}

/** one sentence for the fields around it */
@Component({
  selector: 'app-count-note',
  template: `<p class="field__error" role="status" [id]="name()">{{ text() }}</p>`,
  styles: `
    /* takes no place, but is there for screen readers to notice the sentence */
    :host:has(p:empty) {
      position: absolute;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CountNote {
  readonly name = input('count-note');
  private readonly fields = inject(CountFields);
  private readonly i18n = inject(I18n);
  protected readonly text = computed(() => {
    const field = this.fields.unread(this.name());
    if (!field) return '';
    if (!field.tooMuch()) return TEXTS[this.i18n.lang()];
    return TOO_MUCH[this.i18n.lang()].replace('{max}', new Intl.NumberFormat(this.i18n.locale()).format(field.max()));
  });
}
