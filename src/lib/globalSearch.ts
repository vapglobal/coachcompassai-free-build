// Pure search logic behind the top-bar search (Ctrl/Cmd+K). No React, no network: every source is
// already in memory (drill library, practice plans, the team's players and playbook, app pages).
import { matchesQuery, skillLabel, sportLabel } from '@/lib/drillCatalog';
import { SKILLS, type CatalogDrill, type SkillId } from '@/lib/drillCatalogTypes';
import { formatMinutes, planTotalMinutes, type PracticePlan } from '@/lib/practicePlans';

export type SearchKind = 'drill' | 'plan' | 'skill' | 'player' | 'test' | 'record' | 'play' | 'page';

export const KIND_ORDER: SearchKind[] = ['player', 'test', 'record', 'drill', 'plan', 'skill', 'play', 'page'];
export const KIND_LABELS: Record<SearchKind, string> = {
  drill: 'Drills', plan: 'Practice plans', skill: 'Skills', player: 'Players', test: 'Timed tests', record: 'Records', play: 'Playbook', page: 'Pages',
};

export interface SearchHit {
  key: string;
  kind: SearchKind;
  title: string;
  subtitle: string;
  href: string;
  /** Set for practice plans so the planner can open on it. */
  plan?: PracticePlan;
  /** Jersey number, shown in the player badge. */
  badge?: string;
}

export interface PageEntry { id: string; title: string; subtitle: string; href: string; keywords?: string }
export interface PlayerEntry { id: string; name: string; last_name?: string | null; jersey_number: number | string; grade?: string | null }
export interface PlayEntry { id: string; name: string; play_type?: string | null; category?: string | null; formation?: boolean }

export interface SearchSources {
  drills: CatalogDrill[];
  plans: PracticePlan[];
  players: PlayerEntry[];
  plays: PlayEntry[];
  pages: PageEntry[];
  /** Timed tests (10, 20, 40-yard sprints, shuttles...). */
  tests?: TestEntry[];
  /** Recorded results, one per saved row. */
  records?: RecordEntry[];
}

export interface TestEntry { key: string; name: string; unit: string; category?: string }
export interface RecordEntry {
  id: string; playerId: string; playerName: string; testKey: string; testName: string;
  value: number | null; unit: string | null; status: string; recordedAt: string;
}

/**
 * Makes distances comparable: "20yd", "20-yard", "20 yds", "20 yard dash" all read "20 yard".
 * A bare number such as "20" still matches because "20 yard" contains it.
 */
export function normalizeDistance(text: string): string {
  return text.toLowerCase()
    .replace(/(\d+)\s*-?\s*(yards?|yds?|yd)\b/g, '$1 yard')
    .replace(/(\d+)\s*-?\s*(meters?|metres?|m)\b/g, '$1 meter');
}

const tokensOf = (q: string): string[] => normalizeDistance(q).split(/\s+/).filter(Boolean);
const hasAll = (hay: string, tokens: string[]): boolean => tokens.every((t) => hay.includes(t));

/** Name matches first, then the rest, keeping the source order inside each group. */
function rank<T>(items: T[], name: (t: T) => string, tokens: string[]): T[] {
  if (tokens.length === 0) return items;
  const first = tokens[0];
  const score = (t: T): number => {
    const n = name(t).toLowerCase();
    if (n.startsWith(first)) return 0;
    if (hasAll(n, tokens)) return 1;
    return 2;
  };
  return items.map((t, i) => ({ t, s: score(t), i })).sort((a, b) => a.s - b.s || a.i - b.i).map((x) => x.t);
}

function drillHit(d: CatalogDrill): SearchHit {
  return {
    key: `drill-${d.id}`, kind: 'drill', title: d.name,
    subtitle: `${sportLabel(d.sport)} - ${skillLabel(d.skill)} - ${d.minutes} min`,
    href: `/drills?drill=${encodeURIComponent(d.id)}`,
  };
}

function planHit(p: PracticePlan): SearchHit {
  const n = p.items.length;
  return {
    key: `plan-${p.id}`, kind: 'plan', title: p.name,
    subtitle: `${sportLabel(p.sport)} - ${n} ${n === 1 ? 'drill' : 'drills'} - ${formatMinutes(planTotalMinutes(p.items))}${p.prebuilt ? ' - ready-made' : ''}`,
    href: '/drills?plans=1', plan: p,
  };
}

/** Every result for `query`, grouped by kind. An empty query lists everything (the tabs browse). */
export function searchAll(src: SearchSources, query: string): Record<SearchKind, SearchHit[]> {
  const tokens = tokensOf(query);
  const q = tokens.join(' ');

  const drills = rank(src.drills.filter((d) => matchesQuery(d, q) || hasAll(normalizeDistance(`${d.name} ${d.explanation} ${d.steps.join(' ')}`), tokens)), (d) => d.name, tokens).map(drillHit);

  const plans = rank(
    src.plans.filter((p) => hasAll(`${p.name} ${p.blurb ?? ''} ${p.notes} ${sportLabel(p.sport)} ${p.items.map((i) => i.name).join(' ')} practice plan`.toLowerCase(), tokens)),
    (p) => p.name, tokens,
  ).map(planHit);

  const perSkill = new Map<SkillId, number>();
  for (const d of src.drills) perSkill.set(d.skill, (perSkill.get(d.skill) ?? 0) + 1);
  const skills: SearchHit[] = SKILLS
    .filter((s) => (perSkill.get(s.id) ?? 0) > 0 && hasAll(`${s.label} ${s.id} skill`.toLowerCase(), tokens))
    .map((s) => {
      const n = perSkill.get(s.id) ?? 0;
      return { key: `skill-${s.id}`, kind: 'skill' as const, title: s.label, subtitle: `${n} ${n === 1 ? 'drill' : 'drills'}`, href: `/drills?skill=${encodeURIComponent(s.id)}` };
    });

  const players: SearchHit[] = rank(
    src.players.filter((p) => hasAll(`${p.name} ${p.last_name ?? ''} ${p.grade ?? ''} #${p.jersey_number} ${p.jersey_number}`.toLowerCase(), tokens)),
    (p) => `${p.name} ${p.last_name ?? ''}`, tokens,
  ).map((p) => ({
    key: `player-${p.id}`, kind: 'player' as const, title: `${p.name} ${p.last_name ?? ''}`.trim(),
    subtitle: [`#${p.jersey_number}`, p.grade].filter(Boolean).join(' - '), href: `/player/${p.id}`, badge: String(p.jersey_number),
  }));

  const plays: SearchHit[] = rank(
    src.plays.filter((p) => hasAll(`${p.name} ${p.play_type ?? ''} ${p.category ?? ''} ${p.formation ? 'formation' : 'play'}`.toLowerCase(), tokens)),
    (p) => p.name, tokens,
  ).map((p) => ({
    key: `${p.formation ? 'formation' : 'play'}-${p.id}`, kind: 'play' as const, title: p.name,
    subtitle: p.formation ? `${p.play_type ?? ''} formation`.trim() : [p.play_type, p.category ?? 'Play'].filter(Boolean).join(' - '),
    href: '/whiteboard',
  }));

  const pages: SearchHit[] = rank(
    src.pages.filter((p) => hasAll(`${p.title} ${p.subtitle} ${p.keywords ?? ''}`.toLowerCase(), tokens)),
    (p) => p.title, tokens,
  ).map((p) => ({ key: `page-${p.id}`, kind: 'page' as const, title: p.title, subtitle: p.subtitle, href: p.href }));

  const testHay = (t: TestEntry) => normalizeDistance(`${t.name} ${t.key.replace(/_/g, ' ').replace(/(\d+)yd/, '$1 yard')} ${t.category ?? ''} timed test`);
  const tests: SearchHit[] = rank((src.tests ?? []).filter((t) => hasAll(testHay(t), tokens)), (t) => normalizeDistance(t.name), tokens)
    .map((t) => ({ key: `test-${t.key}`, kind: 'test' as const, title: t.name, subtitle: `Timed test - ${t.unit === 's' ? 'seconds' : t.unit}`, href: `/benchmarks?test=${encodeURIComponent(t.key)}` }));

  const recordValue = (r: RecordEntry) => (r.status === 'recorded' && r.value != null ? `${r.value}${r.unit === 's' ? 's' : r.unit ? ` ${r.unit}` : ''}` : r.status === 'na' ? 'N/A' : 'Not yet');
  const records: SearchHit[] = rank(
    (src.records ?? []).filter((r) => hasAll(normalizeDistance(`${r.playerName} ${r.testName} ${r.testKey.replace(/_/g, ' ').replace(/(\d+)yd/, '$1 yard')} ${recordValue(r)} ${r.value ?? ''} record result`), tokens)),
    (r) => r.playerName, tokens,
  ).map((r) => ({
    key: `record-${r.id}`, kind: 'record' as const, title: `${r.playerName} - ${r.testName}`,
    subtitle: `${recordValue(r)} - ${new Date(r.recordedAt).toLocaleDateString()}`, href: `/player/${r.playerId}`,
  }));

  return { drill: drills, plan: plans, skill: skills, player: players, test: tests, record: records, play: plays, page: pages };
}

export const totalHits = (r: Record<SearchKind, SearchHit[]>): number => KIND_ORDER.reduce((n, k) => n + r[k].length, 0);
