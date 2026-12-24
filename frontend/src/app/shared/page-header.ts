import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { Crumb } from '../core/seo';
import { Breadcrumbs } from './breadcrumbs';
import { ScrollFx } from './scroll-fx';

/** Top of a sub-page: dusk sky with parallax ridges, breadcrumbs, title and an optional intro. */
@Component({
  selector: 'app-page-header',
  imports: [Breadcrumbs, ScrollFx],
  template: `
    <header class="masthead" [class.masthead--compact]="compact()" appScrollFx="exit">
      <div class="masthead__art" aria-hidden="true">
        <div style="--speed: 0.5; background-image: var(--art-page-sky)"></div>
        <div style="--speed: 0.32; background-image: var(--art-far)"></div>
        <div style="--speed: 0.16; background-image: var(--art-mid)"></div>
      </div>
      <div class="container masthead__content">
        <app-breadcrumbs class="masthead__crumbs" [crumbs]="crumbs()" />
        @if (eyebrow()) {
          <p class="eyebrow">{{ eyebrow() }}</p>
        }
        <h1 class="masthead__title">{{ title() }}</h1>
        @if (intro()) {
          <p class="masthead__intro">{{ intro() }}</p>
        }
        <ng-content />
      </div>
    </header>
  `,
  styleUrl: './page-header.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PageHeader {
  readonly title = input.required<string>();
  readonly crumbs = input.required<Crumb[]>();
  readonly eyebrow = input('');
  readonly intro = input('');
  /** a page of tools: only the crumbs and a small title, the content starts high up (/marches) */
  readonly compact = input(false);
}
