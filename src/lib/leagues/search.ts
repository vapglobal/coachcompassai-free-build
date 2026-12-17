import type { League, RuleChange, RuleUnit } from './types';

export interface LeagueFilter {
  q?: string;
  region?: string | null;
  sport?: string | null;
}

function words(q: string): string[] {
  return q.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
}

function leagueHaystack(l: League): string {
  return [l.name, l.city, l.subregion, l.governing_body, l.ages, l.grades, l.slug.replace(/-/g, ' ')]
    .filter(Boolean).join(' ').toLowerCase();
}

export function filterLeagues(leagues: League[], f: LeagueFilter): League[] {
  const ws = words(f.q ?? '');
  return leagues.filter((l) => {
    if (f.region && l.region !== f.region) return false;
    if (f.sport && !l.sports.includes(f.sport)) return false;
    if (ws.length === 0) return true;
    const hay = leagueHaystack(l);
    return ws.every((w) => hay.includes(w));
  });
}

export interface FacetCount { value: string; count: number }

/**
 * Counts for the picker chips. Each facet is counted with the OTHER filters applied (the usual
 * faceted-search behaviour), so the numbers always match what picking that chip would show.
 */
export function facetCounts(leagues: League[], f: LeagueFilter): { regions: FacetCount[]; sports: FacetCount[]; total: number } {
  const forRegions = filterLeagues(leagues, { ...f, region: null });
  const forSports = filterLeagues(leagues, { ...f, sport: null });
  const regions = new Map<string, number>();
  for (const l of forRegions) regions.set(l.region, (regions.get(l.region) ?? 0) + 1);
  const sports = new Map<string, number>();
  for (const l of forSports) for (const s of new Set(l.sports)) sports.set(s, (sports.get(s) ?? 0) + 1);
  const toList = (m: Map<string, number>) =>
    [...m.entries()].map(([value, count]) => ({ value, count })).sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
  return { regions: toList(regions), sports: toList(sports), total: filterLeagues(leagues, f).length };
}

/** Leagues that have parsed rules first, then by name: the picker's default order. */
export function sortLeaguesForPicker(leagues: League[]): League[] {
  return [...leagues].sort((a, b) => (b.rule_count > 0 ? 1 : 0) - (a.rule_count > 0 ? 1 : 0) || a.name.localeCompare(b.name));
}

export interface RuleQuery {
  q?: string;
  /** every selected tag must be on the unit */
  tags?: string[];
  season?: string | null;
}

function unitText(u: RuleUnit): string {
  return `${u.heading ?? ''} ${u.section ?? ''} ${u.text}`.toLowerCase();
}

export interface RuleHit { unit: RuleUnit; score: number }

/** Full-text search over rule units with tag and season filters. Without q, units keep document order. */
export function searchRuleUnits(units: RuleUnit[], query: RuleQuery): RuleHit[] {
  const ws = words(query.q ?? '');
  const tags = query.tags ?? [];
  const hits: RuleHit[] = [];
  for (const unit of units) {
    if (query.season && unit.season !== query.season) continue;
    if (tags.length > 0 && !tags.every((t) => unit.tags.includes(t))) continue;
    if (ws.length === 0) {
      hits.push({ unit, score: 0 });
      continue;
    }
    const hay = unitText(unit);
    if (!ws.every((w) => hay.includes(w))) continue;
    const head = `${unit.heading ?? ''} ${unit.section ?? ''}`.toLowerCase();
    let score = 0;
    for (const w of ws) {
      score += hay.split(w).length - 1;
      if (head.includes(w)) score += 5;
    }
    hits.push({ unit, score });
  }
  if (ws.length > 0) hits.sort((a, b) => b.score - a.score || a.unit.id - b.unit.id);
  return hits;
}

export interface RuleGroup { section: string; hits: RuleHit[] }

/** Group hits by section, keeping the order in which each section first appears. */
export function groupBySection(hits: RuleHit[]): RuleGroup[] {
  const order: string[] = [];
  const map = new Map<string, RuleHit[]>();
  for (const h of hits) {
    const key = h.unit.section || 'General';
    if (!map.has(key)) { map.set(key, []); order.push(key); }
    map.get(key)!.push(h);
  }
  return order.map((section) => ({ section, hits: map.get(section)! }));
}

/** Tag chip counts for the units that pass the text and season filters (not the tag filter itself). */
export function tagCounts(units: RuleUnit[], query: Pick<RuleQuery, 'q' | 'season'>): FacetCount[] {
  const base = searchRuleUnits(units, { q: query.q, season: query.season });
  const m = new Map<string, number>();
  for (const { unit } of base) for (const t of unit.tags) m.set(t, (m.get(t) ?? 0) + 1);
  return [...m.entries()].map(([value, count]) => ({ value, count })).sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
}

/** Split text into plain and highlighted parts for the query words. */
export function highlightParts(text: string, q: string): Array<{ text: string; hit: boolean }> {
  const ws = words(q).filter((w) => w.length > 1);
  if (ws.length === 0) return [{ text, hit: false }];
  const escaped = ws.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const re = new RegExp(`(${escaped.join('|')})`, 'ig');
  const isHit = new RegExp(`^(${escaped.join('|')})$`, 'i');
  return text.split(re).filter((p) => p !== '').map((p) => ({ text: p, hit: isHit.test(p) }));
}

/** Newest-first change list for one league (the app default order for lists with dates). */
export function changesFor(changes: RuleChange[], slug: string): RuleChange[] {
  return changes
    .filter((c) => c.league === slug)
    .sort((a, b) => String(b.detected_at ?? '').localeCompare(String(a.detected_at ?? '')));
}

/** Seasons present for a league, newest first. */
export function seasonsFor(league: League): string[] {
  const set = new Set<string>();
  for (const d of league.documents) if (d.season) set.add(d.season);
  return [...set].sort((a, b) => b.localeCompare(a));
}
