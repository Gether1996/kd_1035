import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Auth } from '../core/auth';
import { I18n } from '../core/i18n/i18n';
import { Icon } from './icon';

/** The guides put forward, newest last (texts t.guides.featured[key]). */
const CARDS = [
  { key: 'crystal', slug: 'crystal-tech', img: '/img/crystal-tech/crystal.webp', width: 88, height: 96, portrait: false },
  // Gether 9. 12. 2026: "ten návod daj potom ako druhý pod crystal návod, čiže budú dva highlighted"
  { key: 'reset', slug: 'commander-reset', img: '/img/guides/reset-commander.webp', width: 96, height: 96, portrait: true },
] as const;

/**
 * Big new guides put forward on the home page (Návody) and on top of /guides (Gether 2. 12. 2026: "zvýrazni ho medzi
 * návodmi ako veľmi dôležitý a veľký návod, spomeň ho aj na hlavnej stránke ako novinku"). Static – no API, so they are
 * in the prerendered HTML. Another guide later: a row in CARDS, its texts and image; an old one leaves the same way.
 */
@Component({
  selector: 'app-featured-guide',
  imports: [RouterLink, Icon],
  template: `
    @let f = i18n.t().guides.featured;
    <!-- a tool, not a guide: it stands first until the Zenith of Power is over (Gether 23. 12. 2026); the tools are for
         approved players only (24. 12. 2026) -->
    @if (zenith && (auth.user()?.approved || auth.user()?.is_superuser)) {
    <a class="featured" [routerLink]="i18n.path('skins')">
      <svg class="featured__img featured__icon" appIcon="castle"></svg>
      <span class="featured__body">
        <span class="featured__eyebrow">{{ f.skins.eyebrow }}</span>
        <strong class="featured__title">{{ f.skins.title }}</strong>
        <span class="featured__text">{{ f.skins.text }}</span>
      </span>
      <span class="featured__cta">{{ f.skins.cta }}<svg appIcon="arrow-right"></svg></span>
    </a>
    }
    @for (c of cards; track c.key) {
      <a class="featured" [routerLink]="i18n.guidePath('tipy', c.slug)">
        <img class="featured__img" [class.is-portrait]="c.portrait" [src]="c.img" alt="" [width]="c.width" [height]="c.height" />
        <span class="featured__body">
          <span class="featured__eyebrow">{{ f.eyebrow }}</span>
          <strong class="featured__title">{{ f[c.key].title }}</strong>
          <span class="featured__text">{{ f[c.key].text }}</span>
        </span>
        <span class="featured__cta">{{ f.cta }}<svg appIcon="arrow-right"></svg></span>
      </a>
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: 12px;
    }

    .featured {
      display: grid;
      grid-template-columns: auto minmax(0, 1fr) auto;
      align-items: center;
      gap: clamp(14px, 2.4vw, 28px);
      padding: clamp(16px, 2.6vw, 26px) clamp(16px, 3vw, 32px);
      border: 1px solid var(--line-strong);
      border-radius: var(--radius);
      background:
        radial-gradient(90% 140% at 0% 50%, rgba(var(--gold-rgb), 0.1), transparent 60%),
        var(--card-bg);
      color: var(--text);
      text-decoration: none;
      transition: border-color 0.3s;

      &:hover {
        border-color: var(--gold-400);
      }

      &:focus-visible {
        outline: 2px solid var(--gold-300);
        outline-offset: 3px;
      }

      @media (max-width: 640px) {
        grid-template-columns: auto minmax(0, 1fr);

        .featured__cta {
          grid-column: 1 / -1;
          justify-self: start;
        }
      }
    }

    .featured__img {
      width: clamp(48px, 7vw, 72px);
      height: auto;
      transition: transform 0.5s var(--ease-out);

      .featured:hover & {
        transform: translateY(-3px);
      }

      // a commander portrait (square) – framed like the portraits in the guides
      &.is-portrait {
        border: 1px solid var(--gold-400);
        border-radius: var(--radius-sm);
      }
    }

    .featured__icon {
      aspect-ratio: 1;
      color: var(--gold-300);
    }

    .featured__body {
      display: flex;
      flex-direction: column;
      gap: 4px;
      min-width: 0;
    }

    .featured__eyebrow {
      align-self: flex-start;
      padding: 3px 10px;
      border-radius: var(--radius-pill);
      background: var(--red-700);
      color: var(--text);
      font: 700 0.6875rem/1.2 var(--font-body);
      letter-spacing: 0.1em;
      text-transform: uppercase;
    }

    .featured__title {
      font: 600 clamp(1.125rem, 2.4vw, 1.5rem) / 1.2 var(--font-display);
      color: var(--gold-300);
    }

    .featured__text {
      color: var(--text-dim);
      line-height: 1.5;
    }

    .featured__cta {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      min-height: 40px;
      padding: 0 16px;
      border: 1px solid var(--line-strong);
      border-radius: var(--radius-pill);
      color: var(--gold-300);
      font-weight: 600;
      white-space: nowrap;

      svg {
        width: 16px;
        height: 16px;
        transition: transform 0.3s var(--ease-out);
      }

      .featured:hover & svg {
        transform: translateX(3px);
      }
    }

    @media (prefers-reduced-motion: reduce) {
      .featured__img,
      .featured__cta svg {
        transition: none;
      }

      .featured:hover .featured__img,
      .featured:hover .featured__cta svg {
        transform: none;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FeaturedGuide {
  protected readonly i18n = inject(I18n);
  protected readonly auth = inject(Auth);
  protected readonly cards = CARDS;
  /** two weeks from the start of the Zenith of 27. 12. 2026; the tool stays in Nástroje */
  protected readonly zenith = Date.now() < Date.UTC(2027, 0, 10);
}
