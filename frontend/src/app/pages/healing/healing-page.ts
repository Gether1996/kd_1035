import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { I18n } from '../../core/i18n/i18n';
import { CountField, CountFields, CountNote, countText } from '../../shared/count-field';
import { PageHeader } from '../../shared/page-header';
import { number } from '../ap/model';
import { remembered } from '../tools/remembered';
import { ResultBar } from '../tools/result-bar';
import { toolAddress } from '../tools/tool-address';
import { ToolGate, toolsOpen } from '../tools/tool-gate';
import { toolPage } from '../tools/tool-page';
import { ToolShare } from '../tools/tool-share';
import { DEFAULT_HELPS, HELP_SECONDS, KINDS, Kind, MAX_HELPS, MAX_LEVEL, RESOURCES, TIERS, Tier, batch, percent } from './model';
import { HEALING_TEXTS } from './texts';

/**
 * /tools/healing – how many wounded to heal at once so that the helps of the alliance finish them (autopilot,
 * 25. 12. 2026). No speedups, no kill points, no acclaim – Gether does not want such calculators.
 * Address: ?t=4 (T5 when missing) &s=82.5 (healing speed) &h=25 (helps, 30) &r=3 (Together We Rise, 5) &u=cavalry (infantry).
 */
@Component({
  selector: 'app-healing-page',
  imports: [PageHeader, ToolShare, ToolGate, ResultBar, CountField, CountNote],
  providers: [CountFields],
  templateUrl: './healing-page.html',
  styleUrl: './healing-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class HealingPage {
  readonly t = input<string>();
  readonly s = input<string>();
  readonly h = input<string>();
  readonly r = input<string>();
  readonly u = input<string>();

  private readonly i18n = inject(I18n);
  protected readonly marked = inject(CountFields);
  protected readonly x = computed(() => HEALING_TEXTS[this.i18n.lang()]);
  protected readonly crumbs = toolPage('healing', this.x);
  protected readonly open = toolsOpen();
  protected readonly tiers = TIERS;
  protected readonly kinds = KINDS;
  protected readonly resources = RESOURCES;
  protected readonly helpSeconds = HELP_SECONDS;
  protected readonly levels = HELP_SECONDS.map((_, level) => level);
  protected readonly maxHelps = MAX_HELPS;
  protected readonly number = number;

  private readonly memory = remembered('healing');
  /** without anything in the address the own numbers of the last visit */
  private readonly given = computed<Record<string, string | undefined>>(() =>
    this.t() || this.s() || this.h() || this.r() || this.u() ? { t: this.t(), s: this.s(), h: this.h(), r: this.r(), u: this.u() } : this.memory.read(),
  );
  protected readonly address = toolAddress(
    () => ({ t: this.t(), s: this.s(), h: this.h(), r: this.r(), u: this.u() }),
    () => this.params(),
  );
  protected readonly tier = this.address.linked<Tier>(() => (this.given()['t'] === '4' ? 4 : 5));
  /** the text of the field: "82," is on the way to 82,5; the address has a dot */
  protected readonly speed = this.address.linked(() => percent(String(this.given()['s'] ?? '')).replace('.', this.comma()));
  protected readonly helps = this.address.linked(() => (this.given()['h'] === undefined ? DEFAULT_HELPS : countText(this.given()['h'], MAX_HELPS)));
  protected readonly level = this.address.linked<number>(() => (/^[0-5]$/.test(String(this.given()['r'] ?? '')) ? Number(this.given()['r']) : MAX_LEVEL));
  protected readonly kind = this.address.linked<Kind>(() => KINDS.find((kind) => kind === this.given()['u']) ?? KINDS[0]);

  protected readonly result = computed(() => {
    const helps = Number(this.helps());
    if (!helps || this.marked.anyUnread()) return null;
    return batch(this.tier(), this.kind(), number(this.speed()), helps, this.level());
  });

  protected readonly params = computed(() => {
    const speed = number(this.speed());
    const params = {
      t: this.tier() === 5 ? '' : '4',
      s: speed ? String(speed) : '',
      // an empty field is not the 30 of a new page
      h: this.helps() === DEFAULT_HELPS ? '' : this.helps() || '0',
      r: this.level() === MAX_LEVEL ? '' : String(this.level()),
      u: this.kind() === KINDS[0] ? '' : this.kind(),
    };
    return Object.fromEntries(Object.entries(params).filter(([, value]) => value)) as Record<string, string>;
  });

  /** the shared link always says something, or it would open the recipient's own numbers */
  protected readonly shared = computed(() => ({ t: String(this.tier()), ...this.params() }));

  /** the result in one line for the bar on phones */
  protected readonly brief = computed(() => {
    const r = this.result();
    return r && `${this.format(r.troops)} T${this.tier()}`;
  });

  /** a value from the fold in the address or remembered opens it, a tap in the form does not */
  protected readonly unfolded = this.address.linked(() => !!this.given()['r'] || !!this.given()['u']);

  /** returns what the field should show */
  protected setSpeed(text: string): string {
    const speed = percent(text);
    this.speed.set(speed);
    this.remember();
    this.address.typed();
    return speed;
  }

  protected setKind(kind: string): void {
    this.kind.set(KINDS.find((k) => k === kind) ?? KINDS[0]);
    this.save();
  }

  protected setHelps(text: string): void {
    this.helps.set(text);
    this.remember();
    this.address.typed();
  }

  protected save(): void {
    this.remember();
    this.address.save();
  }

  private remember(): void {
    const { h, ...rest } = this.params();
    this.memory.save(Object.fromEntries(Object.entries({ ...rest, h: h === '0' ? '' : h }).filter(([, value]) => value)));
  }

  protected format(value: number): string {
    return new Intl.NumberFormat(this.i18n.locale()).format(value);
  }

  /** "1 h 30 min", "1 min 15 s" */
  protected time(seconds: number): string {
    const parts = [
      [Math.floor(seconds / 3600), 'h'],
      [Math.floor(seconds / 60) % 60, 'min'],
      [seconds % 60, 's'],
    ] as const;
    return parts.filter(([n]) => n).map(([n, unit]) => `${n}\u00a0${unit}`).join(' ');
  }

  protected most(seconds: number): string {
    return this.x().result.time.replace('{level}', String(this.level())).replace('{time}', this.time(seconds));
  }

  private comma(): string {
    return this.format(1.5)[1];
  }
}
