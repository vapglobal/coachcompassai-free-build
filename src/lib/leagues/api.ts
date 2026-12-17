import { publicOrigin } from '@/lib/publicOrigin';
import type { League, LeagueDocument, LeagueIndex, RuleUnit } from './types';

/**
 * League library access.
 *
 * The EngineWare platform serves the library at GET /v1/leagues/* (key-gated). The browser never
 * holds that key: calls go through this site's /api proxy (api/proxy.js), which adds the key
 * server side for /v1/leagues paths only.
 *
 * TODO(live): live reads are off by default. The bundled snapshot (public/data/leagues, written by
 * scripts/export-league-snapshot.mjs) is the baseline so search works offline and in previews where
 * the proxy has no platform upstream. Set VITE_LEAGUES_LIVE=1 once ENGINEWARE_LEAGUES_API_KEY and
 * ENGINEWARE_API_URL are set in the Vercel project and the platform API serves /v1/leagues.
 */
export function leaguesApiBase(): string {
  const raw = (import.meta.env?.VITE_LEAGUES_API_BASE as string | undefined)?.trim();
  return (raw || `${publicOrigin()}/api/v1/leagues`).replace(/\/+$/, '');
}

export function liveEnabled(): boolean {
  return (import.meta.env?.VITE_LEAGUES_LIVE as string | undefined) === '1';
}

export const SNAPSHOT_BASE = '/data/leagues';

async function getJson<T>(url: string, timeoutMs = 8000): Promise<T> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

export function loadLeagueIndex(): Promise<LeagueIndex> {
  return getJson<LeagueIndex>(`${SNAPSHOT_BASE}/index.json`);
}

/** Shape of one item from GET /v1/leagues/{slug}/rules. */
export interface LiveRuleItem {
  rule_id: number;
  document_id: number;
  season: string | null;
  section: string | null;
  heading: string | null;
  text: string;
  tags: string[];
  age_group: string | null;
  page: number | null;
}

export function normalizeLiveRule(r: LiveRuleItem): RuleUnit {
  return {
    id: r.rule_id,
    d: r.document_id,
    season: r.season ?? null,
    section: r.section ?? null,
    heading: r.heading ?? null,
    text: String(r.text ?? '').trim(),
    tags: Array.isArray(r.tags) ? r.tags : [],
    age: r.age_group ?? null,
    page: r.page ?? null,
  };
}

async function loadLiveRules(slug: string): Promise<RuleUnit[]> {
  const out: RuleUnit[] = [];
  for (let offset = 0; offset < 4000; offset += 200) {
    const page = await getJson<{ total: number; items: LiveRuleItem[] }>(
      `${leaguesApiBase()}/${encodeURIComponent(slug)}/rules?limit=200&offset=${offset}`,
    );
    out.push(...page.items.map(normalizeLiveRule));
    if (out.length >= page.total || page.items.length === 0) break;
  }
  return out;
}

export interface LoadedRules { units: RuleUnit[]; source: 'live' | 'snapshot' }

/** Rule units for a league: live when enabled and reachable, otherwise the bundled snapshot. */
export async function loadLeagueRules(slug: string): Promise<LoadedRules> {
  if (liveEnabled()) {
    try {
      const units = await loadLiveRules(slug);
      if (units.length > 0) return { units, source: 'live' };
    } catch {
      /* fall through to the snapshot */
    }
  }
  try {
    const snap = await getJson<{ slug: string; units: RuleUnit[] }>(`${SNAPSHOT_BASE}/rules/${encodeURIComponent(slug)}.json`);
    return { units: snap.units, source: 'snapshot' };
  } catch {
    return { units: [], source: 'snapshot' }; // league has no parsed rules yet
  }
}

/** Platform route that streams the stored official PDF (key added by the proxy). */
export function documentFileUrl(documentId: number): string {
  return `${leaguesApiBase()}/documents/${documentId}/file`;
}

export interface InlinePdf {
  url: string;
  kind: 'bundled' | 'platform';
  title: string;
  sourceUrl: string;
}

/**
 * The PDF we can show inline for a league, if any. A rulebook shipped in the app wins (always
 * available offline); a platform copy is used for PDF documents when live reads are enabled.
 */
export function inlinePdfFor(league: League, doc: LeagueDocument | null, page?: number | null): InlinePdf | null {
  const hash = page && page > 0 ? `#page=${page}` : '';
  if (league.bundled_pdf && (!doc || doc.doc_type !== 'pdf')) {
    return { url: `${league.bundled_pdf}${hash}`, kind: 'bundled', title: `${league.name} rulebook`, sourceUrl: league.website };
  }
  if (doc && doc.doc_type === 'pdf') {
    return {
      url: `${documentFileUrl(doc.document_id)}${hash}`,
      kind: 'platform',
      title: doc.title || `${league.name} rulebook`,
      sourceUrl: doc.source_url,
    };
  }
  return null;
}

/** Current document for a league (the newest season's current version first). */
export function currentDocument(league: League, season?: string | null): LeagueDocument | null {
  const docs = [...league.documents].sort((a, b) => String(b.season ?? '').localeCompare(String(a.season ?? '')) || b.version_no - a.version_no);
  if (season) {
    const inSeason = docs.find((d) => d.season === season && d.is_current) ?? docs.find((d) => d.season === season);
    if (inSeason) return inSeason;
  }
  return docs.find((d) => d.is_current) ?? docs[0] ?? null;
}
