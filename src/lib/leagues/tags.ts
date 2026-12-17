/**
 * Rule tags. The platform (GET /v1/leagues/tags) speaks snake_case; the older in-app rules data
 * (src/data/rulesReference.ts) speaks kebab-case. Both resolve through here.
 */
export const TAG_LABELS: Record<string, string> = {
  no_run_zone: 'No-run zone',
  rushing: 'Rushing',
  blitz: 'Blitz',
  qb_run: 'QB run',
  handoff: 'Handoffs',
  field_size: 'Field size',
  players_on_field: 'Players on field',
  game_length: 'Game length',
  mercy_rule: 'Mercy rule',
  scoring: 'Scoring',
  overtime: 'Overtime',
  timeouts: 'Timeouts',
  penalties: 'Penalties',
  contact: 'Contact',
  flag_pull: 'Flag pull',
  substitution: 'Substitution',
  equipment: 'Equipment',
  eligibility: 'Eligibility',
  sportsmanship: 'Sportsmanship',
  safety: 'Safety',
  downs_possession: 'Downs and possession',
  defense_rules: 'Defense',
  offense_rules: 'Offense',
};

/** Local kebab-case tag -> platform tag(s). */
const LOCAL_TO_PLATFORM: Record<string, string[]> = {
  'no-run-zone': ['no_run_zone'],
  'rush-line': ['rushing'],
  'red-zone': ['no_run_zone'],
  blitz: ['blitz', 'rushing'],
  contact: ['contact'],
  penalty: ['penalties'],
  defense: ['defense_rules'],
  offense: ['offense_rules'],
};

export function toPlatformTags(local: string): string[] {
  const k = local.trim().toLowerCase();
  return LOCAL_TO_PLATFORM[k] ?? [k.replace(/-/g, '_')];
}

export function toLocalTag(platform: string): string {
  return platform.replace(/_/g, '-');
}

export function tagLabel(tag: string): string {
  return TAG_LABELS[tag] ?? tag.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
}

export const SPORT_LABELS: Record<string, string> = {
  flag_football: 'Flag football',
  football: 'Football',
  basketball: 'Basketball',
  soccer: 'Soccer',
  baseball: 'Baseball',
  softball: 'Softball',
  lacrosse: 'Lacrosse',
  volleyball: 'Volleyball',
};

export function sportLabel(sport: string): string {
  return SPORT_LABELS[sport] ?? sport.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
}

export const REGION_LABELS: Record<string, string> = {
  norcal: 'Northern California',
  socal: 'Southern California',
  national: 'National',
};

export function regionLabel(region: string): string {
  return REGION_LABELS[region] ?? region;
}
