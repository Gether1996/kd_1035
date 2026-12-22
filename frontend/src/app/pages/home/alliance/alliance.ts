import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { KingdomApi, Officer } from '../../../core/api';
import { INSTANCE } from '../../../core/instance';
import { I18n } from '../../../core/i18n/i18n';
import { Icon } from '../../../shared/icon';
import { Reveal } from '../../../shared/reveal';
import { ScrollFx } from '../../../shared/scroll-fx';
import { pick } from '../../../core/i18n/pick';

@Component({
  selector: 'app-alliance',
  imports: [Icon, Reveal, ScrollFx],
  templateUrl: './alliance.html',
  styleUrl: './alliance.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AllianceSection {
  protected readonly i18n = inject(I18n);
  protected readonly api = inject(KingdomApi);
  /** Discord name that was just copied (shows a short confirmation). */
  protected readonly copied = signal('');

  /** the emblem and the stars of the alliance's banner in the game (site.json → art.banner) */
  protected readonly banner = INSTANCE.banner;
  /** the stars side by side, 24 apart, around the middle of the banner */
  protected readonly stars = Array.from({ length: this.banner.stars }, (_, i) => 100 + (i - (this.banner.stars - 1) / 2) * 24);

  /** the banner of an alliance whose tag is not known yet: the initials of its name ("Looney Tunes" → LT) */
  protected initials(name: string): string {
    return name
      .split(/\s+/)
      .filter(Boolean)
      .map((word) => word[0].toUpperCase())
      .join('')
      .slice(0, 4);
  }

  protected title(officer: Officer): string {
    return pick(officer, 'title', this.i18n.lang());
  }

  /** What to contact the officer about (empty = no line); Czech falls back to the Slovak text. */
  protected focus(officer: Officer): string {
    return pick(officer, 'focus', this.i18n.lang()).trim();
  }

  protected async copy(username: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(username);
    } catch {
      return; // clipboard blocked – the name stays visible in the button label
    }
    this.copied.set(username);
    setTimeout(() => this.copied.set(''), 2500);
  }
}
