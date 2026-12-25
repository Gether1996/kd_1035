import { ChangeDetectionStrategy, Component, DestroyRef, computed, effect, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { I18n } from '../../core/i18n/i18n';
import { INSTANCE } from '../../core/instance';
import { Seo } from '../../core/seo';
import { Icon, IconName } from '../../shared/icon';
import { PageHeader } from '../../shared/page-header';
import { TOOL_TEXTS, ToolKey, ToolTexts } from './texts';
import { ToolGate, toolsOpen } from './tool-gate';

interface Tool {
  key: ToolKey;
  icon: IconName;
  link: string;
  isNew?: boolean;
}

/**
 * /tools – the tools of the website in one place (Gether 23. 12. 2026: "sprav na to nejakú sekciu tools, časom tam
 * môžeme pridávať toho viac"). A new tool: its page under /tools/…, a row in `tools` and its texts.
 */
@Component({
  selector: 'app-tools-page',
  imports: [RouterLink, Icon, PageHeader, ToolGate],
  template: `
    @let t = x();
    <app-page-header [compact]="true" [crumbs]="crumbs()" [title]="t.title" [intro]="t.intro" />
    <div class="container content">
      @if (!open()) {
        <app-tool-gate />
      } @else {
      @for (group of groups(); track group.key) {
      <section class="group" [attr.aria-labelledby]="'tools-' + group.key">
      <h2 class="group__title" [id]="'tools-' + group.key">{{ t.groups[group.key] }}</h2>
      <ul class="tools">
        @for (tool of group.tools; track tool.key) {
          <li>
            <a class="tool" [routerLink]="tool.link">
              <span class="tool__icon"><svg [appIcon]="tool.icon"></svg></span>
              <span class="tool__body">
                <strong class="tool__title">{{ t.items[tool.key].title }}</strong>
                @if (tool.isNew) {
                  <span class="tool__new">{{ t.isNew }}</span>
                }
                <span class="tool__text">{{ t.items[tool.key].text }}</span>
              </span>
              <svg class="tool__arrow" appIcon="arrow-right"></svg>
            </a>
          </li>
        }
      </ul>
      </section>
      }
      }
    </div>
  `,
  styleUrl: './tools-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ToolsPage {
  private readonly i18n = inject(I18n);
  protected readonly x = computed(() => TOOL_TEXTS[this.i18n.lang()]);
  protected readonly open = toolsOpen();

  /** by what the player came for: a commander, what makes a march stronger, what to spend */
  protected readonly groups = computed<{ key: keyof ToolTexts['groups']; tools: Tool[] }[]>(() => [
    {
      key: 'commanders',
      tools: [
        { key: 'finder', icon: 'swords', link: this.i18n.path('finder') },
        { key: 'builder', icon: 'users', link: this.i18n.path('builder'), isNew: true },
        { key: 'heads', icon: 'crown', link: this.i18n.path('heads') },
        { key: 'level', icon: 'scroll-text', link: this.i18n.path('level'), isNew: true },
      ],
    },
    {
      key: 'strength',
      tools: [
        { key: 'skins', icon: 'castle', link: this.i18n.path('skins') },
        { key: 'armaments', icon: 'shield', link: this.i18n.path('armaments') },
        { key: 'materials', icon: 'scale', link: this.i18n.path('materials') },
      ],
    },
    {
      key: 'spending',
      tools: [
        { key: 'gems', icon: 'gift', link: this.i18n.path('gems'), isNew: true },
        { key: 'healing', icon: 'heart', link: this.i18n.path('healing'), isNew: true },
        { key: 'crystal', icon: 'gem', link: this.i18n.path('crystal') },
        { key: 'ap', icon: 'flame', link: this.i18n.path('ap') },
        { key: 'passports', icon: 'map', link: this.i18n.path('passports') },
      ],
    },
  ]);

  protected readonly crumbs = computed(() => [
    { label: this.i18n.t().nav.home, link: this.i18n.path('home') },
    { label: this.x().title, link: this.i18n.path('tools') },
  ]);

  constructor() {
    const seo = inject(Seo);
    effect(() => {
      const { title, description } = this.x().seo;
      seo.set({ title: `${title} · ${INSTANCE.shortName}`, description, breadcrumbs: this.crumbs(), noindex: true });
    });
    inject(DestroyRef).onDestroy(() => seo.set(null));
  }
}
