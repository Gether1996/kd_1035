import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  EnvironmentInjector,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  model,
  signal,
} from '@angular/core';
import { ArmoryIndex, InscriptionRarity } from '../../core/armory';
import { I18n } from '../../core/i18n/i18n';
import { MARCH_KINDS, MarchKind, March } from '../../core/kvk-api';
import { storageKey } from '../../core/storage';
import { Icon } from '../../shared/icon';
import { nextInPlace } from '../../shared/keep-focus';
import { decimalText, percentText } from '../../shared/decimal';
import { fold } from '../../shared/search';
import {
  EvalPlayer,
  Evaluation,
  formationOf,
  formationTable,
  inscriptionValue,
  marchFactor,
  missingPairs,
  powerFactor,
  skillFactor,
} from './scoring';
import {
  EvalSettings,
  INSCRIPTION_TIERS,
  InscriptionTier,
  MARCHES_LIMIT,
  PairRow,
  RARITIES,
  commanderPercents,
  SLOTS,
  DEFAULT_SETTINGS,
  rowsFor,
  badPair,
} from './settings';
import { EvalTexts } from './texts';
import { EvalHistory } from './history';
import { EvalTip } from './tip';

type Path = readonly (string | number)[];

interface NumField {
  path: Path;
  label: string;
  /** the explanation behind the "i" (Slim 13. 10. 2026) */
  tip?: string;
}

type InscriptionShow = 'top' | 'special' | 'rare' | 'common' | 'tiered';

const RARITY_ORDER: Record<InscriptionRarity, number> = { special: 0, rare: 1, common: 2 };

/** the sections opened last time (a per-viewer convenience: the page works without it) */
const OPEN_KEY = storageKey('evaluation.open');

function readOpen(): Set<string> {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(OPEN_KEY) ?? '[]');
    return new Set(Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : []);
  } catch {
    return new Set();
  }
}

/**
 * "Premenné" of /evaluation: every variable of the evaluation in sections (acclaim, power, marches, armaments,
 * the inscription tier list, equipment, commander pairs, the commanders' formations), each with an
 * explanation behind an "i". The sections are closed until opened (Gether 14. 10. 2026: "nech si admin otvorí, čo
 * potrebuje"); the browser remembers which were open. A change
 * goes into the draft at once (on change, not on every key – a number half typed must not jump); the page saves it
 * with "Uložiť" – the pair table into its own table in the database.
 */
@Component({
  selector: 'app-eval-settings',
  imports: [Icon, NgTemplateOutlet, EvalTip, EvalHistory],
  templateUrl: './settings-tab.html',
  styleUrls: ['./settings-tab.scss', './settings-tables.scss'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EvalSettingsTab {
  readonly settings = model.required<EvalSettings>();
  readonly evaluation = input.required<Evaluation>();
  readonly players = input<EvalPlayer[]>([]);
  /** every commander a march may name – the pair table suggests them and marks a name not among them */
  readonly commanders = input<string[]>([]);
  /** the catalog: the inscriptions of the tier list */
  readonly armory = input<ArmoryIndex | null>(null);
  readonly texts = input.required<EvalTexts>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);
  private readonly environment = inject(EnvironmentInjector);
  private readonly i18n = inject(I18n);

  protected readonly kinds = MARCH_KINDS;
  protected readonly rarities = RARITIES;
  protected readonly slots = SLOTS;
  protected readonly inscriptionTiers = INSCRIPTION_TIERS;
  protected readonly limit = MARCHES_LIMIT;

  // ---------------------------------------------------------------- values by path

  protected value(path: Path): number {
    let at: unknown = this.settings();
    for (const key of path) at = (at as Record<string | number, unknown>)?.[key];
    return typeof at === 'number' ? at : 0;
  }

  private change(mutate: (draft: EvalSettings) => void): void {
    const draft = structuredClone(this.settings());
    mutate(draft);
    this.settings.set(draft);
  }

  private put(path: Path, value: unknown): void {
    this.change((draft) => {
      let at = draft as unknown as Record<string | number, unknown>;
      for (const key of path.slice(0, -1)) at = at[key] as Record<string | number, unknown>;
      at[path[path.length - 1]] = value;
    });
  }

  /** a number field: an empty or broken value puts the field back */
  protected setNumber(path: Path, event: Event): void {
    const box = event.target as HTMLInputElement;
    const value = Number(box.value.replace(',', '.'));
    if (box.value.trim() === '' || !Number.isFinite(value)) {
      box.value = String(this.value(path));
      return;
    }
    this.put(path, value);
  }

  protected setFlag(path: Path, event: Event): void {
    this.put(path, (event.target as HTMLInputElement).checked);
  }

  protected id(path: Path): string {
    return 'ev-' + path.join('-');
  }

  // ---------------------------------------------------------------- explanations

  protected tip(key: string): string {
    return this.texts().tips[key] ?? '';
  }

  protected tipLabel(label: string): string {
    return this.texts().tipLabel.replace('{label}', label);
  }

  // ---------------------------------------------------------------- the fields of each section

  protected readonly fields = computed(() => {
    const s = this.texts().sections;
    const f = (path: Path, label: string): NumField => ({ path, label, tip: this.tip(path.join('.')) });
    return {
      acclaim: [
        f(['acclaim', 'benchmark'], s.acclaim.benchmark),
        // the factors (Gether 24. and 26. 10. 2026)
        f(['acclaim', 'powerCurve'], s.acclaim.powerCurve),
        f(['acclaim', 'marchCurve'], s.acclaim.marchCurve),
        f(['acclaim', 'qualityBand'], s.acclaim.qualityBand),
        f(['acclaim', 'minimum'], s.acclaim.minimum),
        f(['acclaim', 'round'], s.acclaim.round),
        f(['acclaim', 't4'], s.acclaim.t4),
      ],
      score: f(['acclaim', 'score'], s.acclaim.score),
      benchmarkPower: f(['acclaim', 'power'], s.acclaim.power),
      power: [f(['power', 'excess'], s.power.excess), f(['power', 'missed'], s.power.missed)],
      marches: [
        f(['marches', 'equipment'], s.marches.equipment),
        f(['marches', 'armaments'], s.marches.armaments),
      ],
      armaments: (
        // the best bonuses and inscriptions follow the caps and the tiers (3. 11. 2026) – no longer typed in
        ['attack', 'defense', 'health', 'damage', 'statsWeight', 'inscWeight', 'gold', 'blue', 'white'] as const
      ).map((key) => f(['armaments', key], s.armaments[key])),
      inscriptionTiers: INSCRIPTION_TIERS.map((tier): NumField => ({ path: ['armaments', 'tiers', tier], label: `Tier ${tier}` })),
      equipment: [f(['equipment', 'statsWeight'], s.equipment.statsWeight), f(['equipment', 'statsMax'], s.equipment.statsMax)],
      pairs: (['minimum', 'curve'] as const).map((key) => f(['pairs', key], s.pairs[key])),
      formations: f(['formations', 'wrong'], s.formations.wrong),
    };
  });

  // ---------------------------------------------------------------- acclaim

  /** players with a score – one of them may be the benchmark */
  protected readonly benchmarkPlayers = computed(() =>
    this.evaluation()
      .rows.filter((r) => r.score > 0 && r.player.approved)
      .map((r) => ({ id: r.player.id, name: r.player.ingame_name || r.player.name, score: r.score }))
      .sort((a, b) => a.name.localeCompare(b.name)),
  );

  /** the picked player counts; one who lost the approval or the marches does not, the numbers written here do */
  protected readonly benchmarkPicked = computed(() => this.benchmarkPlayers().some((p) => p.id === this.settings().acclaim.player));

  protected setBenchmarkPlayer(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.put(['acclaim', 'player'], value ? Number(value) : null);
  }

  private percent(n: number): string {
    return percentText(Math.round(n * 100), this.i18n.lang());
  }

  /** what the curves mean with the variables now: "40 M → 27 %, …" and "1 → 28 %, …" of the benchmark's acclaim */
  protected readonly curves = computed(() => {
    const s = this.settings();
    const benchmark = this.evaluation().benchmark.power;
    const t = this.texts().sections.acclaim;
    const powers = [40, 60, 80, Math.round(benchmark), 150].filter((p, i, all) => all.indexOf(p) === i).sort((a, b) => a - b);
    const marches = Array.from({ length: s.marches.max }, (_, i) => i + 1);
    return {
      power: t.powerExample.replace(
        '{list}',
        powers.map((p) => `${p} M → ${this.percent(powerFactor(s, p, benchmark))}`).join(', '),
      ),
      marches: t.marchExample.replace(
        '{list}',
        marches.map((n) => `${n} → ${this.percent(marchFactor(s, n))}`).join(', '),
      ),
    };
  });

  /**
   * The acclaim of a T5 player with that many marches at exactly their recommended power and the benchmark's quality –
   * how the power table and the curves work together, row by row
   */
  protected rowAcclaim(i: number): string {
    const s = this.settings();
    const sum = s.acclaim.benchmark * powerFactor(s, s.power.table[i], this.evaluation().benchmark.power) * marchFactor(s, i + 1);
    const step = s.acclaim.round || 1;
    return new Intl.NumberFormat(this.i18n.locale()).format(Math.max(s.acclaim.minimum, Math.round(sum / step) * step));
  }

  // ---------------------------------------------------------------- marches

  protected toggleKind(kind: MarchKind): void {
    this.change((draft) => {
      const kinds = new Set(draft.marches.kinds);
      if (kinds.has(kind)) kinds.delete(kind);
      else kinds.add(kind);
      draft.marches.kinds = MARCH_KINDS.filter((k) => kinds.has(k));
    });
  }

  /** the longest power table seen here: fewer marches and back again bring the same rows */
  private longest = DEFAULT_SETTINGS.power.table;

  /** the marches counted: the power table grows or shrinks with it */
  protected setMax(event: Event): void {
    const box = event.target as HTMLInputElement;
    const value = Math.round(Number(box.value));
    if (!Number.isFinite(value) || value < 1 || value > MARCHES_LIMIT) {
      box.value = String(this.settings().marches.max);
      return;
    }
    this.change((draft) => {
      draft.marches.max = value;
      const table = draft.power.table;
      const more = this.longest.slice(table.length);
      // rows cut before that would not go on from the last one now are left out
      this.longest = !more.length || more[0] > table[table.length - 1] ? [...table, ...more] : table;
      draft.power.table = rowsFor(value, this.longest);
    });
  }

  // ---------------------------------------------------------------- the inscription tier list

  protected readonly inscriptionFilter = signal('');
  protected readonly inscriptionShow = signal<InscriptionShow>('top');
  protected readonly inscriptionShows: InscriptionShow[] = ['top', 'special', 'rare', 'common', 'tiered'];

  /** every inscription of the catalog once by its name: its colour, the formations that have it, its tier and points */
  protected readonly inscriptionRows = computed(() => {
    const index = this.armory();
    if (!index) return [];
    const settings = this.settings();
    const all = this.texts().sections.inscriptions.all;
    const found = new Map<string, { name: string; rarity: InscriptionRarity; formations: string[] }>();
    for (const formation of index.data.formations) {
      for (const i of formation.inscriptions) {
        const entry = found.get(i.name) ?? { name: i.name, rarity: i.rarity, formations: [] };
        entry.formations.push(formation.name);
        found.set(i.name, entry);
      }
    }
    for (const i of index.data.common) {
      if (!found.has(i.name)) found.set(i.name, { name: i.name, rarity: i.rarity, formations: [] });
    }
    const query = fold(this.inscriptionFilter());
    const show = this.inscriptionShow();
    return [...found.values()]
      .map((i) => ({
        ...i,
        formations: i.formations.length ? i.formations.join(', ') : all,
        tier: settings.armaments.inscriptions[i.name] ?? null,
        points: inscriptionValue(settings, i),
      }))
      .filter((i) => {
        if (show === 'top' && i.rarity === 'common') return false;
        if ((show === 'special' || show === 'rare' || show === 'common') && i.rarity !== show) return false;
        if (show === 'tiered' && !i.tier) return false;
        return !query || fold(`${i.name} ${i.formations}`).includes(query);
      })
      .sort((a, b) => RARITY_ORDER[a.rarity] - RARITY_ORDER[b.rarity] || a.name.localeCompare(b.name));
  });

  protected colourPoints(rarity: InscriptionRarity): number {
    const a = this.settings().armaments;
    return rarity === 'special' ? a.gold : rarity === 'rare' ? a.blue : a.white;
  }

  protected setInscriptionTier(name: string, event: Event): void {
    const tier = (event.target as HTMLSelectElement).value as InscriptionTier | '';
    this.change((draft) => {
      if (tier) draft.armaments.inscriptions[name] = tier;
      else delete draft.armaments.inscriptions[name];
    });
  }

  // ---------------------------------------------------------------- pairs

  protected readonly pairFilter = signal('');
  /** the rows with their index in the table, filtered by a name */
  protected readonly pairRows = computed(() => {
    const query = fold(this.pairFilter());
    return this.settings()
      .pairs.rows.map((row, index) => ({ row, index }))
      .filter(({ row }) => !query || fold(`${row[0]} ${row[1]}`).includes(query));
  });
  protected readonly missing = computed(() => missingPairs(this.settings(), this.players()));
  private readonly known = computed(() => new Set(this.commanders().map(fold)));

  /** a name a march cannot have – the server would refuse it (the list loaded, the name filled in) */
  /** the cell of a half-filled pair: the missing commander, or the same one again */
  protected bad(row: PairRow, column: number): boolean {
    return badPair(row) && (column === 1 ? !!row[0].trim() : !row[0].trim());
  }

  protected unknown(name: string | number): boolean {
    const text = String(name).trim();
    return !!text && this.known().size > 0 && !this.known().has(fold(text));
  }

  /** the factor of 5511 on one commander and on both with the variables now */
  protected readonly skillExample = computed(() => {
    const s = this.settings();
    const m = (primary: string, secondary: string): March =>
      ({ id: 0, position: 0, kind: '', primary: 'A', secondary: 'B', primary_skills: primary, secondary_skills: secondary }) as March;
    const format = (n: number) => decimalText(n.toFixed(2), this.i18n.lang());
    return this.texts()
      .sections.pairs.example.replace('{a}', format(skillFactor(s, m('5511', '5555'))))
      .replace('{b}', format(skillFactor(s, m('5511', '5511'))));
  });

  // ---------------------------------------------------------------- full points from 5511 (Gether 3. 11. 2026, Ivar)

  /** a row being typed in keeps its place: without a name it lives here, not in the variables */
  private readonly earlyDraft = signal<{ name: string; percent: number } | null>(null);

  protected readonly earlyRows = computed(() => {
    const rows = Object.entries(this.settings().pairs.from5511).map(([name, percent]) => ({ name, percent }));
    const draft = this.earlyDraft();
    return draft ? [...rows, draft] : rows;
  });

  /** what the rule does to a pair worth 110 now: "Ivar the Boneless 5511 …: 100 b. (bez výnimky 83 b.)" */
  protected readonly earlyExamples = computed(() => {
    const s = this.settings();
    const without: EvalSettings = { ...s, pairs: { ...s.pairs, from5511: {} } };
    const format = (n: number) => decimalText(Math.round(n * 10) / 10, this.i18n.lang());
    return Object.keys(s.pairs.from5511).map((name) => {
      const march = { id: 0, position: 0, kind: '', primary: 'A', secondary: name, primary_skills: '5555', secondary_skills: '5511' } as March;
      return this.texts()
        .sections.pairs.earlyExample.replace('{name}', name)
        .replace('{points}', format(110 * skillFactor(s, march)))
        .replace('{regular}', format(110 * skillFactor(without, march)));
    });
  });

  private putEarly(rows: { name: string; percent: number }[]): void {
    this.earlyDraft.set(rows.find((r) => !r.name.trim()) ?? null);
    const named = rows.filter((r) => !!r.name.trim()).map((r) => [r.name, r.percent]);
    this.change((draft) => (draft.pairs.from5511 = commanderPercents(Object.fromEntries(named))));
  }

  protected addEarly(): void {
    if (!this.earlyDraft()) this.earlyDraft.set({ name: '', percent: 90 });
    afterNextRender(
      () => this.host.nativeElement.querySelector<HTMLInputElement>('.ev-table--early tbody tr:last-child input')?.focus(),
      { injector: this.injector },
    );
  }

  protected removeEarly(index: number): void {
    const next = nextInPlace(this.environment, '.ev-early-remove');
    this.putEarly(this.earlyRows().filter((_, i) => i !== index));
    next();
  }

  protected setEarly(index: number, field: 'name' | 'percent', event: Event): void {
    const box = event.target as HTMLInputElement;
    const rows = this.earlyRows().map((r) => ({ ...r }));
    const row = rows[index];
    if (field === 'name') {
      row.name = box.value.trim();
    } else {
      const value = Number(box.value.replace(',', '.'));
      if (box.value.trim() === '' || !Number.isFinite(value)) {
        box.value = String(row.percent);
        return;
      }
      row.percent = Math.min(100, Math.max(0, value));
      box.value = String(row.percent);
    }
    this.putEarly(rows);
  }

  /** a new row on top with 0 points (= not evaluated yet), the cursor in it – the points or the first name */
  protected addPair(primary = '', secondary = ''): void {
    this.change((draft) => draft.pairs.rows.unshift([primary, secondary, 0]));
    this.pairFilter.set('');
    afterNextRender(
      () => {
        const row = this.host.nativeElement.querySelector('.ev-table--pairs tbody tr');
        row?.querySelector<HTMLInputElement>(primary ? '.ev-input--points' : 'input')?.focus();
      },
      { injector: this.injector },
    );
  }

  protected removePair(index: number): void {
    const next = nextInPlace(this.environment, '.ev-pair-remove');
    this.change((draft) => draft.pairs.rows.splice(index, 1));
    next();
  }

  protected setPair(index: number, column: 0 | 1 | 2, event: Event): void {
    const box = event.target as HTMLInputElement;
    this.change((draft) => {
      const row: PairRow = draft.pairs.rows[index];
      if (column === 2) {
        const value = Number(box.value.replace(',', '.'));
        if (Number.isFinite(value) && box.value.trim() !== '') row[2] = Math.min(500, Math.max(0, value));
        else box.value = String(row[2]);
      } else {
        row[column] = box.value.trim();
      }
    });
  }

  protected used(n: number): string {
    return this.texts().sections.pairs.used.replace('{n}', String(n));
  }

  protected reversedText(points: number): string {
    return this.texts().sections.pairs.reversed.replace('{n}', decimalText(points, this.i18n.lang()));
  }

  // ---------------------------------------------------------------- the sections

  /** the page runs in the browser only (the data comes from the API) – read once */
  private readonly opened = signal<ReadonlySet<string>>(readOpen());

  protected isOpen(key: string): boolean {
    return this.opened().has(key);
  }

  protected toggled(key: string, event: Event): void {
    const open = (event.target as HTMLDetailsElement).open;
    if (open === this.opened().has(key)) return;
    const next = new Set(this.opened());
    if (open) next.add(key);
    else next.delete(key);
    this.opened.set(next);
    try {
      localStorage.setItem(OPEN_KEY, JSON.stringify([...next]));
    } catch {
      // a private window: the sections close again next time
    }
  }

  // ---------------------------------------------------------------- formations

  protected readonly formationFilter = signal('');
  /** the formations of the catalog, by name */
  protected readonly formationList = computed(() =>
    [...(this.armory()?.formations.values() ?? [])].map((f) => ({ id: f.id, name: f.name })).sort((a, b) => a.name.localeCompare(b.name)),
  );

  /**
   * Every commander of the pair table and of the formation table, with its formations and how many marches of the
   * players he leads in another one (of the types that count)
   */
  protected readonly formationRows = computed(() => {
    const s = this.settings();
    const query = fold(this.formationFilter());
    const formations = formationTable(s);
    const kinds = new Set(s.marches.kinds);
    const names = new Map<string, string>();
    for (const name of [...Object.keys(s.formations.byCommander), ...s.pairs.rows.flatMap(([p, q]) => [p, q])]) {
      if (name.trim() && !names.has(fold(name))) names.set(fold(name), name.trim());
    }
    const off = new Map<string, number>();
    for (const player of this.players()) {
      for (const m of player.marches) {
        if (!m.kind || !kinds.has(m.kind) || formationOf(formations, m).ok !== false) continue;
        off.set(fold(m.primary), (off.get(fold(m.primary)) ?? 0) + 1);
      }
    }
    return [...names]
      .filter(([key]) => !query || key.includes(query))
      .map(([key, name]) => ({ name, ids: formations.get(key) ?? [], off: off.get(key) ?? 0 }))
      .sort((a, b) => a.name.localeCompare(b.name));
  });

  /** the first or the second formation of a commander; no first = any formation */
  protected setFormation(name: string, slot: 0 | 1, event: Event): void {
    const id = (event.target as HTMLSelectElement).value;
    this.change((draft) => {
      const table = draft.formations.byCommander;
      const key = Object.keys(table).find((k) => fold(k) === fold(name)) ?? name;
      const ids = [...(table[key] ?? [])];
      if (slot === 0) ids[0] = id;
      else ids[1] = id;
      const clean = [...new Set(ids.filter((v) => !!v))];
      const result = slot === 0 && !id ? [] : clean;
      if (result.length) table[key] = result;
      else delete table[key];
      // in the order the page loads them, so a change made and undone is not "unsaved"
      draft.formations.byCommander = Object.fromEntries(Object.entries(table).sort(([a], [b]) => a.localeCompare(b)));
    });
  }
}
