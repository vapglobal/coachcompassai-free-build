export type LeagueRegion = 'norcal' | 'socal' | 'national';

export interface LeagueSource {
  kind: string;
  url: string;
  title: string | null;
  doc_type: string | null;
  http_status: number | null;
}

export interface LeagueDocument {
  document_id: number;
  version_no: number;
  season: string | null;
  title: string | null;
  source_url: string;
  doc_type: string;
  page_count: number | null;
  is_current: boolean;
  rule_units: number;
  fetched_at: string | null;
}

export interface League {
  slug: string;
  name: string;
  region: LeagueRegion;
  subregion: string | null;
  city: string | null;
  sports: string[];
  ages: string | null;
  grades: string | null;
  governing_body: string | null;
  tier: string;
  website: string;
  notes: string | null;
  rule_count: number;
  /** A rulebook PDF shipped inside the app (public/docs), when we have one. */
  bundled_pdf: string | null;
  sources: LeagueSource[];
  documents: LeagueDocument[];
}

/** One parsed rule unit. Keys are short because the snapshot holds thousands of them. */
export interface RuleUnit {
  id: number;
  /** document id the unit was parsed from */
  d: number;
  season: string | null;
  section: string | null;
  heading: string | null;
  text: string;
  /** platform tags, snake_case (no_run_zone, blitz, mercy_rule ...) */
  tags: string[];
  age: string | null;
  page: number | null;
}

export interface TagCount { tag: string; rule_units: number }

export interface RuleChange {
  league: string | null;
  season: string | null;
  detected_at: string | null;
  units_added: number | null;
  units_removed: number | null;
  units_changed: number | null;
  summary: string | null;
  document_id: number | null;
}

export interface LeagueIndex {
  generated_at: string;
  source: string;
  attribution: string;
  totals: { leagues: number; rule_units: number };
  tags: TagCount[];
  changes: RuleChange[];
  leagues: League[];
}
