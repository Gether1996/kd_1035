import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { I18n } from '../../core/i18n/i18n';
import { Icon } from '../../shared/icon';
import { PageHeader } from '../../shared/page-header';
import { ToolGate, toolsOpen } from '../tools/tool-gate';
import { toolPage } from '../tools/tool-page';
import { CrystalTechTree } from './crystal-tech';
import { CRYSTAL_TECH_TEXTS } from './texts';

/** /tools/crystal-tech – the clickable Crystal Tech tree; the advice around it is in the guide of the same name. */
@Component({
  selector: 'app-crystal-page',
  imports: [RouterLink, Icon, PageHeader, CrystalTechTree, ToolGate],
  template: `
    @let x = texts();
    <app-page-header [compact]="true" [crumbs]="crumbs()" [title]="x.title" [intro]="x.intro" />
    <div class="container content">
      @if (!open()) {
        <app-tool-gate />
      } @else {
      <app-crystal-tech [t]="t()" [s]="s()" />
      <p class="links">
        <a class="pill-btn" [routerLink]="i18n.guidePath('tipy', 'crystal-tech')">
          <svg appIcon="scroll-text"></svg> {{ x.guide }}
        </a>
      </p>
      }
    </div>
  `,
  styles: `
    @use '../tools/tool';

    app-crystal-tech {
      min-width: 0;
      margin: 0;
    }

    .links {
      margin: 0;

      a {
        max-width: 100%;
        padding-block: 8px;
        line-height: 1.3;
        white-space: normal;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CrystalPage {
  protected readonly i18n = inject(I18n);
  readonly t = input<string>();
  readonly s = input<string>();
  protected readonly texts = computed(() => CRYSTAL_TECH_TEXTS[this.i18n.lang()].page);
  protected readonly crumbs = toolPage('crystal', this.texts);
  protected readonly open = toolsOpen();
}
