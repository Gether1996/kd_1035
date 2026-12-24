/** /tools/gems: which stops of the gem events give the most for the gems a player has in 8 weeks. */
import { EVENTS, EventId, GAINS, Gains, GemEvent, Stop } from './data';

export function worth(gains: Gains, each: Gains): number {
  return GAINS.reduce((sum, gain) => sum + gains[gain] * each[gain], 0);
}

/** 1 = as much as the gems it costs */
export function rate(stop: Stop, each: Gains): number {
  return worth(stop.gains, each) / stop.cost;
}

export interface Pick {
  event: GemEvent;
  /** the stop of every run that is played, the furthest first */
  stops: Stop[];
}

interface Way {
  cost: number;
  /** what it brings over its own cost: gems that are left are worth themselves */
  extra: number;
  picks: Pick[];
}

/** every choice of stops for the runs of one event, the order of the runs does not matter */
function choices(event: GemEvent, runs: number, each: Gains): Way[] {
  const good = event.stops.filter((stop) => worth(stop.gains, each) > stop.cost);
  const ways: Stop[][] = [[]];
  for (let from = 0; from < ways.length; from++) {
    const stops = ways[from];
    if (stops.length === runs) continue;
    const last = stops.length ? good.indexOf(stops[stops.length - 1]) : good.length - 1;
    for (let i = last; i >= 0; i--) ways.push([...stops, good[i]]);
  }
  return ways.map((stops) => ({
    cost: stops.reduce((sum, stop) => sum + stop.cost, 0),
    extra: stops.reduce((sum, stop) => sum + worth(stop.gains, each) - stop.cost, 0),
    picks: stops.length ? [{ event, stops }] : [],
  }));
}

/** the ways worth keeping: a dearer one has to bring more */
function sift(ways: Way[]): Way[] {
  let most = -1;
  return ways.sort((a, b) => a.cost - b.cost || b.extra - a.extra).filter(({ extra }) => extra > most && ((most = extra), true));
}

/** the best stops for the budget; every combination counts, going stop by stop would miss a better one further on */
export function plan(budget: number, each: Gains, runs: Partial<Record<EventId, number>> = {}): Way {
  let ways: Way[] = [{ cost: 0, extra: 0, picks: [] }];
  for (const event of EVENTS) {
    const own = sift(choices(event, runs[event.id] ?? event.runs, each));
    ways = sift(
      ways.flatMap((a) => own.map((b) => ({ cost: a.cost + b.cost, extra: a.extra + b.extra, picks: [...a.picks, ...b.picks] }))).filter(({ cost }) => cost <= budget),
    );
  }
  return ways[ways.length - 1];
}

export function gainsOf(picks: readonly Pick[]): Gains {
  const stops = picks.flatMap((pick) => pick.stops);
  return Object.fromEntries(GAINS.map((gain) => [gain, stops.reduce((sum, stop) => sum + stop.gains[gain], 0)])) as unknown as Gains;
}

/** a whole number as the text of a field */
export function digits(text: unknown): string {
  return String(text ?? '').replace(/\D/g, '').replace(/^0+(?=\d)/, '').slice(0, 7);
}
