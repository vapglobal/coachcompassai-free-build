/**
 * The searchable drill catalog: the 23 board drills, the extra text drills for every
 * supported sport, the benchmark library drills, and coach-made drills, all in one
 * `CatalogDrill` shape. Also the pure search / facet-count / filter functions the drill
 * list uses, so they can be tested without a DOM.
 */
import { SEED_DRILLS } from '@/lib/drillLibrary';
import { drillEquipmentList, type Drill, type DrillCategory } from '@/lib/drills';
import { SEED_TEACHING } from '@/lib/drillSteps';
import { EXTRA_DRILLS_A } from '@/lib/drillCatalogExtraA';
import { EXTRA_DRILLS_B } from '@/lib/drillCatalogExtraB';
import { LADDER_DRILLS } from '@/lib/drillCatalogLadder';
import { DRILL_LIBRARY, type Drill as BenchmarkDrill } from '@/data/benchmarkLibrary';
import {
  AGE_LABELS, LEVEL_LABELS, SKILLS, SPORTS,
  type AgeId, type CatalogDrill, type LevelId, type SkillId, type SportId,
} from '@/lib/drillCatalogTypes';

export const sportLabel = (id: string): string => (id === 'all' ? 'All sports' : SPORTS.find((s) => s.id === id)?.label ?? id);
export const skillLabel = (id: string): string => SKILLS.find((s) => s.id === id)?.label ?? id;
export const ageLabel = (id: string): string => AGE_LABELS[id as AgeId] ?? id;
export const levelLabel = (id: string): string => LEVEL_LABELS[id as LevelId] ?? id;

const SKILL_FROM_CATEGORY: Record<DrillCategory, SkillId> = {
  agility: 'agility',
  'route-running': 'route-running',
  catching: 'catching',
  'flag-pulling': 'flag-pulling',
  qb: 'passing',
  defense: 'defense',
  warmup: 'warmup',
};

const LEVEL_FROM_AGE: Record<AgeId, LevelId> = { '5-7': 'beginner', '8-10': 'developing', '11-14': 'advanced', all: 'beginner' };

/** First words of a step, cut to a caption-sized phrase. */
export function captionFrom(step: string, max = 55): string {
  const first = step.split(/[.!?]/)[0].trim();
  if (first.length <= max) return first;
  const cut = first.slice(0, max - 1);
  return `${cut.slice(0, cut.lastIndexOf(' ') > 20 ? cut.lastIndexOf(' ') : cut.length)}...`;
}

/** Wraps a board drill (seed or coach-made) as a catalog drill. */
export function boardDrillToCatalog(d: Drill): CatalogDrill {
  const teaching = SEED_TEACHING[d.id];
  const skill = SKILL_FROM_CATEGORY[d.category] ?? 'agility';
  return {
    id: d.id,
    name: d.name,
    sport: 'flag_football',
    skill,
    ageBand: d.ageBand,
    level: LEVEL_FROM_AGE[d.ageBand],
    minutes: d.minutes,
    reps: teaching?.reps ?? 'Repeat as time allows, rest between turns',
    goal: teaching?.goal ?? (d.custom ? 'Your own drill from the board.' : `Build ${skillLabel(skill).toLowerCase()}.`),
    explanation: teaching?.explanation ?? d.setup[0] ?? '',
    equipment: drillEquipmentList(d),
    steps: d.setup,
    coachingPoints: d.coachingPoints,
    captions: teaching?.captions ?? d.setup.slice(0, 5).map((s) => captionFrom(s)),
    layout: d,
    custom: d.custom,
  };
}

const BENCH_SKILL: Record<string, SkillId> = {
  color_cone: 'agility', mirror: 'defense', w_drill: 'agility', flag_pull_box: 'flag-pulling',
  mikan: 'shooting', rondo: 'passing', long_toss: 'throwing', wall_ball: 'passing',
};
const BENCH_GEAR: Record<string, string[]> = {
  color_cone: ['cones'], mirror: ['cones'], w_drill: ['cones'], flag_pull_box: ['cones', 'flag belts'],
  mikan: ['ball', 'basket'], rondo: ['cones', 'ball'], long_toss: ['ball'], wall_ball: ['ball', 'stick', 'wall'],
};

/** The benchmark page drills, minus the one the board library already covers. */
function benchmarkToCatalog(b: BenchmarkDrill): CatalogDrill | null {
  if (b.key === 'gauntlet') return null; // same idea as the board's Gauntlet Catching
  const sport: SportId | 'all' = b.sports === 'all' ? 'all' : b.sports[0];
  return {
    id: `bench-${b.key}`,
    name: b.title,
    sport,
    skill: BENCH_SKILL[b.key] ?? 'agility',
    ageBand: 'all',
    level: b.level,
    minutes: 8,
    reps: 'Repeat for the time shown, rest between turns',
    goal: b.focus,
    explanation: b.howTo,
    equipment: BENCH_GEAR[b.key] ?? [],
    steps: [b.howTo],
    coachingPoints: ['Keep it safe: give players space and a clear stop signal.'],
    captions: [],
    source: b.source,
  };
}

/** Same drill under two names ("Icky shuffle" / "icky-shuffle!") counts once; first one wins. */
export const drillNameKey = (name: string): string => name.toLowerCase().replace(/[^a-z0-9]+/g, '');
export function dedupeByName<T extends { name: string }>(items: T[]): T[] {
  const seen = new Set<string>();
  return items.filter((d) => { const k = drillNameKey(d.name); if (seen.has(k)) return false; seen.add(k); return true; });
}

const SPORT_EXTRAS: CatalogDrill[] = [...EXTRA_DRILLS_A, ...EXTRA_DRILLS_B];
const takenNames = new Set(SPORT_EXTRAS.map((d) => drillNameKey(d.name)));
/** Ladder patterns are for every sport, so one already in the library under the same name is skipped. */
const EXTRAS: CatalogDrill[] = [...SPORT_EXTRAS, ...dedupeByName(LADDER_DRILLS).filter((d) => !takenNames.has(drillNameKey(d.name)))];
const BENCH: CatalogDrill[] = DRILL_LIBRARY.map(benchmarkToCatalog).filter((d): d is CatalogDrill => d !== null);

/** Library drills in the order they were added (oldest first). */
export const LIBRARY_DRILLS: CatalogDrill[] = [...SEED_DRILLS.map(boardDrillToCatalog), ...EXTRAS, ...BENCH];

const byId = new Map(LIBRARY_DRILLS.map((d) => [d.id, d]));
export const getLibraryDrill = (id: string): CatalogDrill | undefined => byId.get(id);

/** Library plus coach-made board drills (and any extra coach drills such as team drills). */
export function buildCatalog(customBoard: Drill[] = [], extraCustom: CatalogDrill[] = []): CatalogDrill[] {
  return [...LIBRARY_DRILLS, ...customBoard.map(boardDrillToCatalog), ...extraCustom];
}

export function findDrill(catalog: CatalogDrill[], id: string): CatalogDrill | undefined {
  return catalog.find((d) => d.id === id);
}

// --------------------------------------------------------------- equipment tags
function singular(word: string): string {
  if (word.endsWith('ss') || !word.endsWith('s')) return word;
  return word.slice(0, -1);
}

/** "6 cones" -> "cone", "1 agility ladder" -> "agility ladder". */
export function equipmentTag(raw: string): string {
  const stripped = raw.toLowerCase().replace(/^\d+\s*x?\s*/, '').replace(/\(.*?\)/g, '').trim();
  return stripped.split(' ').map((w, i, a) => (i === a.length - 1 ? singular(w) : w)).join(' ');
}

export function equipmentTags(d: CatalogDrill): string[] {
  const tags = d.equipment.map(equipmentTag).filter(Boolean);
  return tags.length === 0 ? ['no equipment'] : Array.from(new Set(tags));
}

export const equipmentLabel = (tag: string): string => (tag === 'no equipment' ? 'No equipment' : tag.charAt(0).toUpperCase() + tag.slice(1));

// --------------------------------------------------------------- duration buckets
export const DURATION_BUCKETS = [
  { id: 'short', label: 'Up to 6 min', test: (m: number) => m <= 6 },
  { id: 'mid', label: '7 to 10 min', test: (m: number) => m >= 7 && m <= 10 },
  { id: 'long', label: '11 min or more', test: (m: number) => m >= 11 },
] as const;
export type DurationId = (typeof DURATION_BUCKETS)[number]['id'];
export const durationLabel = (id: string): string => DURATION_BUCKETS.find((b) => b.id === id)?.label ?? id;
export const durationBucket = (minutes: number): DurationId => DURATION_BUCKETS.find((b) => b.test(minutes))!.id;

// --------------------------------------------------------------- filters
export type FacetKey = 'sport' | 'skill' | 'age' | 'level' | 'equipment' | 'duration';
export const FACET_KEYS: FacetKey[] = ['sport', 'skill', 'age', 'level', 'equipment', 'duration'];

export interface DrillFilters {
  query: string;
  sport: string;
  skill: string;
  age: string;
  level: string;
  equipment: string;
  duration: string;
}

export const ALL = 'all';
export const EMPTY_FILTERS: DrillFilters = { query: '', sport: ALL, skill: ALL, age: ALL, level: ALL, equipment: ALL, duration: ALL };

export function activeFilterCount(f: DrillFilters): number {
  return FACET_KEYS.filter((k) => f[k] !== ALL).length + (f.query.trim() ? 1 : 0);
}

function searchText(d: CatalogDrill): string {
  return [d.name, d.goal, d.explanation, skillLabel(d.skill), sportLabel(d.sport), ...d.equipment, ...d.steps].join(' ').toLowerCase();
}

export function matchesQuery(d: CatalogDrill, query: string): boolean {
  const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return true;
  const hay = searchText(d);
  return tokens.every((t) => hay.includes(t));
}

function matchesFacet(d: CatalogDrill, key: FacetKey, value: string): boolean {
  if (value === ALL) return true;
  switch (key) {
    case 'sport': return d.sport === 'all' || d.sport === value;
    case 'skill': return d.skill === value;
    case 'age': return d.ageBand === value || d.ageBand === 'all';
    case 'level': return d.level === value;
    case 'equipment': return equipmentTags(d).includes(value);
    case 'duration': return durationBucket(d.minutes) === value;
    default: return true;
  }
}

/** Drills that pass the search and every facet except `skip` (used for per-option counts). */
export function filterDrills(drills: CatalogDrill[], f: DrillFilters, skip?: FacetKey): CatalogDrill[] {
  return drills.filter((d) => matchesQuery(d, f.query) && FACET_KEYS.every((k) => k === skip || matchesFacet(d, k, f[k])));
}

export interface FacetOption {
  value: string;
  label: string;
  count: number;
}

function facetValues(key: FacetKey, drills: CatalogDrill[]): Array<{ value: string; label: string }> {
  switch (key) {
    case 'sport': return SPORTS.map((s) => ({ value: s.id, label: s.label }));
    case 'skill': return SKILLS.map((s) => ({ value: s.id, label: s.label }));
    case 'age': return (['5-7', '8-10', '11-14'] as AgeId[]).map((a) => ({ value: a, label: ageLabel(a) }));
    case 'level': return (['beginner', 'developing', 'advanced'] as LevelId[]).map((l) => ({ value: l, label: levelLabel(l) }));
    case 'duration': return DURATION_BUCKETS.map((b) => ({ value: b.id, label: b.label }));
    case 'equipment': {
      const tags = Array.from(new Set(drills.flatMap(equipmentTags))).sort();
      return tags.map((t) => ({ value: t, label: equipmentLabel(t) }));
    }
    default: return [];
  }
}

/**
 * Options for one dropdown with how many drills each would give if picked, given the search and
 * all the OTHER dropdowns. Options with zero drills are dropped unless currently selected.
 */
export function facetOptions(drills: CatalogDrill[], f: DrillFilters, key: FacetKey): FacetOption[] {
  const base = filterDrills(drills, f, key);
  const opts = facetValues(key, drills).map((o) => ({ ...o, count: base.filter((d) => matchesFacet(d, key, o.value)).length }));
  return opts.filter((o) => o.count > 0 || o.value === f[key]);
}

// --------------------------------------------------------------- sorting
export type SortKey = 'newest' | 'name' | 'shortest' | 'longest';
export const SORT_LABELS: Record<SortKey, string> = { newest: 'Newest first', name: 'Name A to Z', shortest: 'Shortest first', longest: 'Longest first' };

/**
 * Newest first: coach-made drills (latest saved first), then library drills from the most recently
 * added back to the oldest. `order` is each drill's position in the catalog it came from.
 */
export function sortDrills(drills: CatalogDrill[], key: SortKey): CatalogDrill[] {
  const order = new Map(drills.map((d, i) => [d.id, i]));
  const saved = (d: CatalogDrill) => d.layout?.savedAt ?? 0;
  const copy = [...drills];
  switch (key) {
    case 'name': return copy.sort((a, b) => a.name.localeCompare(b.name));
    case 'shortest': return copy.sort((a, b) => a.minutes - b.minutes || a.name.localeCompare(b.name));
    case 'longest': return copy.sort((a, b) => b.minutes - a.minutes || a.name.localeCompare(b.name));
    case 'newest':
    default:
      return copy.sort((a, b) => {
        if (!!a.custom !== !!b.custom) return a.custom ? -1 : 1;
        if (a.custom && b.custom && saved(a) !== saved(b)) return saved(b) - saved(a);
        return (order.get(b.id) ?? 0) - (order.get(a.id) ?? 0);
      });
  }
}
