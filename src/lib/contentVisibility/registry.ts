import type { League } from '@/lib/leagues/types';
import type { ContentKind } from './visibility';

/**
 * Everything an admin can switch. League rule sets come from the league library; the rest is the
 * content built into the app. `key` is what the screens that render the content ask about.
 */
export interface ContentItem {
  kind: ContentKind;
  key: string;
  label: string;
  description: string;
  /** League slug, for league-specific content. */
  leagueSlug?: string;
  sport?: string;
}

export const PLAYBOOK_KEYS = {
  presetPlays: 'preset-plays',
  presetFormations: 'preset-formations',
  defensiveCoverages: 'defensive-coverages',
} as const;

/** The league whose rulebook is also built in as a quick reference (src/data/rulesReference.ts + public/docs). */
export const MARIN_HEAT_SLUG = 'marin-heat';

export const PLAY_LIBRARY_KEYS = { routes: 'route-library' } as const;

export const drillBookKey = (sport: string) => `sport:${sport}`;

export const DRILL_BOOK_SPORTS: Array<{ sport: string; label: string }> = [
  { sport: 'flag_football', label: 'Flag football' },
  { sport: 'basketball', label: 'Basketball' },
  { sport: 'baseball', label: 'Baseball' },
  { sport: 'soccer', label: 'Soccer' },
  { sport: 'lacrosse', label: 'Lacrosse' },
  { sport: 'all', label: 'Multi-sport' },
];

export const BUILT_IN_CONTENT: ContentItem[] = [
  { kind: 'playbook', key: PLAYBOOK_KEYS.presetPlays, label: 'Starter plays', description: 'The built-in plays every team starts with (flag football passing, running and trick plays).', sport: 'flag_football' },
  { kind: 'playbook', key: PLAYBOOK_KEYS.presetFormations, label: 'Starter formations', description: 'The built-in offensive and defensive formations on the whiteboard.', sport: 'flag_football' },
  { kind: 'playbook', key: PLAYBOOK_KEYS.defensiveCoverages, label: 'Defensive coverages', description: 'Cover 2, Cover 3, man and blitz shadow defense.', sport: 'flag_football' },
  { kind: 'play_library', key: PLAY_LIBRARY_KEYS.routes, label: 'Route library', description: 'The route templates coaches draw from on the whiteboard.', sport: 'flag_football' },
  ...DRILL_BOOK_SPORTS.map<ContentItem>((s) => ({
    kind: 'drill_book',
    key: drillBookKey(s.sport),
    label: `${s.label} drills`,
    description: s.sport === 'all' ? 'Drills that work for every sport.' : `The built-in ${s.label.toLowerCase()} drill book.`,
    sport: s.sport === 'all' ? undefined : s.sport,
  })),
];

export function leagueContent(leagues: readonly League[]): ContentItem[] {
  return leagues.map((l) => ({
    kind: 'league_rules' as const,
    key: l.slug,
    label: l.name,
    description: l.rule_count > 0 ? `${l.rule_count} parsed rules${l.bundled_pdf ? ' and the rulebook PDF in the app' : ''}.` : 'Link to the official site only.',
    leagueSlug: l.slug,
    sport: l.sports[0],
  }));
}

export function allContent(leagues: readonly League[]): ContentItem[] {
  return [...leagueContent(leagues), ...BUILT_IN_CONTENT];
}
