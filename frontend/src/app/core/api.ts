import { isPlatformBrowser } from '@angular/common';
import { httpResource } from '@angular/common/http';
import { Injectable, PLATFORM_ID, computed, inject } from '@angular/core';

export interface Officer {
  name: string;
  title_sk: string;
  title_cs: string;
  title_en?: string;
  /** what to contact this officer about; empty = not shown (CZ falls back to SK) */
  focus_sk: string;
  focus_cs: string;
  focus_en?: string;
  discord_id: string;
  discord_username: string;
}

export interface Alliance {
  id: number;
  tag: string;
  name: string;
  officers: Officer[];
}

export type Platform = 'discord' | 'facebook';

export interface SiteStatus {
  /** ISO date of the latest information: monthly meta check or a guide change */
  updated: string;
  meta_verified: string;
}

export interface SocialLink {
  platform: Platform;
  url: string;
}

/**
 * Content managed in the Django admin. Every value falls back to empty when the API is down.
 * Only fetched in the browser – prerendered pages are built without the backend.
 */
@Injectable({ providedIn: 'root' })
export class KingdomApi {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly alliancesRes = httpResource<Alliance[]>(() => (this.isBrowser ? '/api/alliances/' : undefined));
  private readonly linksRes = httpResource<SocialLink[]>(() => (this.isBrowser ? '/api/links/' : undefined));
  private readonly statusRes = httpResource<SiteStatus>(() => (this.isBrowser ? '/api/status/' : undefined));

  /** another page was opened: what did not load (a dropped signal, a deploy) is asked for again */
  retry(): void {
    for (const res of [this.alliancesRes, this.linksRes, this.statusRes]) if (res.error()) res.reload();
  }

  readonly alliances = computed(() => (this.alliancesRes.hasValue() ? this.alliancesRes.value() : []));
  /** True when the API failed or returned nothing – the alliance section is then hidden. */
  readonly alliancesFailed = computed(
    () => !!this.alliancesRes.error() || (this.alliancesRes.hasValue() && this.alliancesRes.value().length === 0),
  );
  readonly links = computed(() => {
    const links = this.linksRes.hasValue() ? this.linksRes.value() : [];
    return Object.fromEntries(links.map((l) => [l.platform, l.url])) as Partial<Record<Platform, string>>;
  });
  /** the links are still loading (or the page is being prerendered) – false once they came or the API failed */
  readonly linksPending = computed(() => !this.linksRes.hasValue() && !this.linksRes.error());
  /** the links came – a missing one is not there, not only unknown */
  readonly linksLoaded = computed(() => this.linksRes.hasValue());
  /** "Pridaj sa k nám": the community's links on the home page; a kingdom without any yet – its leadership there, not a
   * section with nothing to join. Links that did not load: the section, which is there without the API too */
  readonly joinAt = computed(() => (!this.linksRes.hasValue() || this.links().discord || this.links().facebook ? 'community' : 'alliance'));
  /** Footer "information updated on" – null while loading, during prerendering and when the API failed. */
  readonly updated = computed(() => (this.statusRes.hasValue() ? this.statusRes.value().updated : null));
}
