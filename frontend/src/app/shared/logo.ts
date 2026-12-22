import { ChangeDetectionStrategy, Component } from '@angular/core';

import { INSTANCE } from '../core/instance';

let nextId = 0;

/**
 * Kingdom mark in the metal of the design: KD 1035's blue shield with a crown (same artwork as favicon.svg), any other
 * kingdom's red one with its number on a ribbon (same as its app icon, `numbered_mark` in tools/background/generate.py).
 */
@Component({
  selector: 'svg[appLogo]',
  template: `
    <svg:defs>
      <svg:linearGradient [attr.id]="id" x1="0" y1="0" x2="0" y2="1">
        <svg:stop offset="0" style="stop-color: var(--crest-1)" />
        <svg:stop offset=".55" style="stop-color: var(--crest-2)" />
        <svg:stop offset="1" style="stop-color: var(--crest-3)" />
      </svg:linearGradient>
      @if (numbered) {
        <svg:linearGradient [attr.id]="id + '-red'" x1="0" y1="0" x2="0" y2="1">
          <svg:stop offset="0" style="stop-color: var(--crest-red-1)" />
          <svg:stop offset="1" style="stop-color: var(--crest-red-2)" />
        </svg:linearGradient>
      }
    </svg:defs>
    @if (numbered) {
      <svg:path [attr.fill]="fill" d="M32 -4 L61 5.5 V30 C61 48.5 49 60.5 32 67 C15 60.5 3 48.5 3 30 V5.5 Z" />
      <svg:path [attr.fill]="red" d="M32 1 L56.5 9 V30 C56.5 45.6 46.6 56 32 62 C17.4 56 7.5 45.6 7.5 30 V9 Z" />
      <svg:path
        [attr.fill]="fill"
        transform="translate(8.96 -8.6) scale(.72)"
        d="M18.5 25 L25 32 L32 20.5 L39 32 L45.5 25 L43.2 40 H20.8 Z M20.8 42.5 H43.2 V46 H20.8 Z"
      />
      <svg:path style="fill: var(--crest-3)" d="M-7 33 H6 V52 H-7 L-2.5 42.5 Z M71 33 H58 V52 H71 L66.5 42.5 Z" />
      <svg:rect y="28" width="64" height="21" [attr.fill]="fill" />
      <svg:rect x="1.4" y="29.4" width="61.2" height="18.2" style="fill: var(--crest-field)" />
      <svg:text x="6" y="45.5" textLength="52" lengthAdjust="spacingAndGlyphs" style="font: 700 21px var(--font-display); fill: var(--crest-1)">{{ kd }}</svg:text>
    } @else {
      <svg:path [attr.fill]="fill" d="M32 3 L57 11 V30 C57 45.5 46.5 55.5 32 61 C17.5 55.5 7 45.5 7 30 V11 Z" />
      <svg:path style="fill: var(--crest-field)" d="M32 8.5 L52 15 V30 C52 42.5 43.6 50.8 32 55.4 C20.4 50.8 12 42.5 12 30 V15 Z" />
      <svg:path [attr.fill]="fill" d="M18.5 25 L25 32 L32 20.5 L39 32 L45.5 25 L43.2 40 H20.8 Z M20.8 42.5 H43.2 V46 H20.8 Z" />
    }
  `,
  host: { '[attr.viewBox]': 'viewBox', '[class.logo--number]': 'numbered', 'aria-hidden': 'true', focusable: 'false' },
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Logo {
  protected readonly id = `logo-gold-${nextId++}`;
  protected readonly fill = `url(#${this.id})`;
  protected readonly red = `url(#${this.id}-red)`;
  protected readonly kd = INSTANCE.kd;
  protected readonly numbered = INSTANCE.mark === 'number';
  protected readonly viewBox = this.numbered ? '-8 -8 80 80' : '0 0 64 64';
}
