// Pure logic for the benchmark recorder: several players, one test at a time, as many timed rounds as the
// coach wants, the coach's own tests, and search / sort over the test list. No React, no network.
import type { BenchmarkTest, TestCategory } from '@/data/benchmarkLibrary';

/** What the recorder needs to know about a test (library tests and a coach's own tests both fit). */
export interface RecorderTest {
  key: string;
  name: string;
  unit: string;
  lowerIsBetter: boolean;
  category: TestCategory | 'custom';
  core?: boolean;
  custom?: boolean;
  /** Present for library tests: equipment, setup and scoring help. */
  help?: Pick<BenchmarkTest, 'equipment' | 'setup' | 'howToScore' | 'source'>;
}

export const toRecorderTest = (t: BenchmarkTest): RecorderTest => ({
  key: t.key, name: t.name, unit: t.unit, lowerIsBetter: t.lowerIsBetter, category: t.category, core: t.core,
  help: { equipment: t.equipment, setup: t.setup, howToScore: t.howToScore, source: t.source },
});

// ---------------------------------------------------------------- a coach's own tests (kept on this device)
const CUSTOM_KEY = 'coachcompass:custom-benchmark-tests';
export const CUSTOM_PREFIX = 'custom:';

export const UNIT_CHOICES = [
  { unit: 's', label: 'Seconds (lower is better)', lowerIsBetter: true },
  { unit: 'yd', label: 'Yards (higher is better)', lowerIsBetter: false },
  { unit: 'ft', label: 'Feet (higher is better)', lowerIsBetter: false },
  { unit: 'in', label: 'Inches (higher is better)', lowerIsBetter: false },
  { unit: 'reps', label: 'Reps or count (higher is better)', lowerIsBetter: false },
  { unit: 'lb', label: 'Pounds (higher is better)', lowerIsBetter: false },
] as const;

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40);

export function customTestFrom(name: string, unit: string): RecorderTest | null {
  const clean = name.trim().replace(/\s+/g, ' ');
  const choice = UNIT_CHOICES.find((u) => u.unit === unit);
  if (!clean || !choice || !slug(clean)) return null;
  return { key: `${CUSTOM_PREFIX}${slug(clean)}_${choice.unit}`, name: clean, unit: choice.unit, lowerIsBetter: choice.lowerIsBetter, category: 'custom', custom: true };
}

export function loadCustomTests(teamId: string | null | undefined): RecorderTest[] {
  try {
    const all = JSON.parse(localStorage.getItem(CUSTOM_KEY) ?? '{}') as Record<string, RecorderTest[]>;
    return (all[teamId ?? 'none'] ?? []).filter((t) => t && typeof t.key === 'string' && t.key.startsWith(CUSTOM_PREFIX));
  } catch { return []; }
}

export function saveCustomTest(teamId: string | null | undefined, test: RecorderTest): RecorderTest[] {
  const id = teamId ?? 'none';
  let all: Record<string, RecorderTest[]> = {};
  try { all = JSON.parse(localStorage.getItem(CUSTOM_KEY) ?? '{}') as Record<string, RecorderTest[]>; } catch { /* start fresh */ }
  const list = (all[id] ?? []).filter((t) => t.key !== test.key);
  all[id] = [...list, test];
  try { localStorage.setItem(CUSTOM_KEY, JSON.stringify(all)); } catch { /* storage blocked: the test still works this session */ }
  return all[id];
}

// ---------------------------------------------------------------- search and sort
export type TestSort = 'core' | 'name' | 'type';
export const TEST_SORT_LABELS: Record<TestSort, string> = { core: 'Starting tests first', name: 'Name A to Z', type: 'By type' };

export function filterAndSortTests(tests: RecorderTest[], query: string, sort: TestSort): RecorderTest[] {
  const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
  const hit = tests.filter((t) => tokens.every((tok) => `${t.name} ${t.category} ${t.unit} ${t.custom ? 'my own custom' : ''}`.toLowerCase().includes(tok)));
  const byName = (a: RecorderTest, b: RecorderTest) => a.name.localeCompare(b.name);
  if (sort === 'name') return [...hit].sort(byName);
  if (sort === 'type') return [...hit].sort((a, b) => a.category.localeCompare(b.category) || byName(a, b));
  const rank = (t: RecorderTest) => (t.custom ? 0 : t.core ? 1 : 2);
  return hit.map((t, i) => ({ t, i })).sort((a, b) => rank(a.t) - rank(b.t) || a.i - b.i).map((x) => x.t);
}

// ---------------------------------------------------------------- rounds
/** Text typed into a round box. Blank or not a number = that round was not run. */
export function parseRound(text: string): number | null {
  const t = text.trim().replace(',', '.');
  if (t === '') return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 ? n : null;
}

export function bestOf(values: number[], lowerIsBetter: boolean): number | null {
  if (values.length === 0) return null;
  return lowerIsBetter ? Math.min(...values) : Math.max(...values);
}

export interface RoundRow {
  player_id: string;
  test_key: string;
  status: 'recorded';
  value: number;
  unit: string;
  notes: string;
  recorded_at: string;
}

/**
 * One saved row per round that was run, in the order run, one millisecond apart, with the best round
 * saved last so "latest result" everywhere else in the app shows the player's best of the session.
 * Players with no round typed in are simply left out: nothing has to be marked N/A or "Not yet".
 */
export function buildRoundRows(
  test: RecorderTest, rounds: Record<string, string[]>, playerIds: string[], now: number = Date.now(),
): RoundRow[] {
  const rows: RoundRow[] = [];
  let tick = 0;
  for (const pid of playerIds) {
    const values = (rounds[pid] ?? []).map(parseRound).filter((v): v is number => v !== null);
    if (values.length === 0) continue;
    const best = bestOf(values, test.lowerIsBetter)!;
    const bestIndex = values.indexOf(best);
    const order = values.map((v, i) => ({ v, round: i + 1 })).filter((_, i) => i !== bestIndex);
    order.push({ v: best, round: bestIndex + 1 });
    for (const o of order) {
      const isBest = o === order[order.length - 1];
      rows.push({
        player_id: pid, test_key: test.key, status: 'recorded', value: o.v, unit: test.unit,
        notes: `${test.custom ? `${test.name}: ` : ''}round ${o.round} of ${values.length}${isBest && values.length > 1 ? ' (best)' : ''}`,
        recorded_at: new Date(now + tick++).toISOString(),
      });
    }
  }
  return rows;
}

export const countPlayersWithRounds = (rounds: Record<string, string[]>, playerIds: string[]): number =>
  playerIds.filter((pid) => (rounds[pid] ?? []).some((r) => parseRound(r) !== null)).length;
