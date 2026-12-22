import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Injectable, PLATFORM_ID, inject, isDevMode, signal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { storageKey } from './storage';

/** The looks of the website – the same ids in designs.scss, backend kingdom/models.py and scripts/instance.mjs. */
export const DESIGNS = ['dusk', 'fjord', 'oasis', 'jade', 'siege', 'throne', 'moonlit', 'wildwood', 'mist'] as const;
export type DesignId = (typeof DESIGNS)[number];

const TRY_KEY = storageKey('design');
const isDesign = (value: unknown): value is DesignId => DESIGNS.includes(value as DesignId);

/**
 * The design of the website: <html data-design="…">. nginx writes the published one into every page (SSI,
 * backend kingdom/design_file.py), so nothing flashes and no request is needed; `ng serve` has no nginx and asks the
 * API. The superadmin tries another one only in their own browser (localStorage) and publishes it on /dizajn.
 * Every design but the original has a stylesheet of its own (design-<id>.css); it is loaded before the design is shown.
 */
@Injectable({ providedIn: 'root' })
export class Design {
  private readonly http = inject(HttpClient);
  private readonly root = inject(DOCUMENT).documentElement;
  private readonly browser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly doc = inject(DOCUMENT);

  /** what every visitor sees */
  readonly published = signal<DesignId>(this.current());
  /** tried out in this browser only, null = the published one */
  readonly tried = signal<DesignId | null>(null);

  constructor() {
    if (!this.browser) return;
    try {
      const saved = localStorage.getItem(TRY_KEY);
      // published meanwhile from another device: nothing is being tried any more
      if (saved === this.published()) localStorage.removeItem(TRY_KEY);
      else if (isDesign(saved)) this.tried.set(saved);
    } catch {
      // storage is blocked: nothing to try
    }
    this.show();
    if (isDevMode()) {
      firstValueFrom(this.http.get<{ design: DesignId }>('/api/design/')).then(
        ({ design }) => {
          if (isDesign(design)) this.published.set(design);
          this.show();
        },
        () => {},
      );
    }
  }

  /** shows a design in this browser only; null ends it */
  tryOn(design: DesignId | null): void {
    this.tried.set(design === this.published() ? null : design);
    try {
      const tried = this.tried();
      if (tried) localStorage.setItem(TRY_KEY, tried);
      else localStorage.removeItem(TRY_KEY);
    } catch {
      // without storage it lasts until the page is loaded again
    }
    this.show();
  }

  /** the design of the website for everyone – the API lets only the superadmin */
  async publish(design: DesignId): Promise<void> {
    const saved = await firstValueFrom(this.http.put<{ design: DesignId }>('/api/design/', { design }));
    this.published.set(saved.design);
    this.tryOn(null);
  }

  private current(): DesignId {
    const value = this.root.dataset?.['design'];
    return isDesign(value) ? value : DESIGNS[0];
  }

  /** the stylesheets of all designs – /dizajn shows each card in its own colours and lettering */
  loadAll(): void {
    for (const design of DESIGNS.slice(1)) {
      const href = `design-${design}.css`;
      if (!this.doc.querySelector(`link[href="${href}"]`)) this.load(href);
    }
  }

  private load(href: string): void {
    const link = this.doc.createElement('link');
    link.rel = 'stylesheet';
    link.href = href;
    link.dataset['design'] = '';
    link.onload = () => {
      link.dataset['ready'] = '';
      this.show();
    };
    link.onerror = () => link.remove(); // the look stays as it is
    this.doc.head.append(link);
  }

  private show(): void {
    const design = this.tried() ?? this.published();
    const href = `design-${design}.css`;
    if (design !== DESIGNS[0] && !this.doc.querySelector(`link[href="${href}"][data-ready], link[href="${href}"]:not([data-design])`)) {
      if (!this.doc.querySelector(`link[href="${href}"]`)) this.load(href);
      return; // shown when its stylesheet is here
    }
    if (this.root.dataset['design'] !== design) this.root.dataset['design'] = design;
    // the browser's own bar on phones follows the page
    const color = getComputedStyle(this.root).getPropertyValue('--bg').trim();
    if (color) this.doc.querySelector('meta[name="theme-color"]')?.setAttribute('content', color);
  }
}
