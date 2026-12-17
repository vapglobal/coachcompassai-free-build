import type { League } from './types';

/**
 * The league (and season) a team plays in. Stored on the team row (`league_name`, `league_url`,
 * `season`, `config.league_slug`) when the coach can save, and mirrored here so the choice also
 * works instantly, offline, and in demo mode where team edits are not saved.
 */
export interface TeamLeagueChoice {
  slug: string;
  season: string | null;
}

const KEY = 'coachcompass:team-league:v1';
export const TEAM_LEAGUE_EVENT = 'cc-team-league';

function readAll(): Record<string, TeamLeagueChoice> {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as Record<string, TeamLeagueChoice>) : {};
  } catch {
    return {};
  }
}

export function getStoredTeamLeague(teamId: string | null | undefined): TeamLeagueChoice | null {
  if (!teamId) return null;
  const hit = readAll()[teamId];
  return hit && typeof hit.slug === 'string' ? hit : null;
}

export function setStoredTeamLeague(teamId: string, choice: TeamLeagueChoice | null): void {
  const all = readAll();
  if (choice) all[teamId] = choice;
  else delete all[teamId];
  try {
    localStorage.setItem(KEY, JSON.stringify(all));
  } catch { /* storage blocked: the DB copy still applies */ }
  window.dispatchEvent(new CustomEvent(TEAM_LEAGUE_EVENT, { detail: { teamId } }));
}

interface TeamLike {
  id: string;
  league_name?: string | null;
  season?: string | null;
  config?: Record<string, unknown> | null;
}

/** The league slug a team has chosen (device choice, then the team row config); null when none. */
export function teamLeagueSlug(team: TeamLike | null | undefined): string | null {
  if (!team) return null;
  const stored = getStoredTeamLeague(team.id)?.slug;
  if (stored) return stored;
  return typeof team.config?.league_slug === 'string' ? (team.config.league_slug as string) : null;
}

/** Resolve a team's league: device choice, then the team row's config slug, then a name match. */
export function resolveTeamLeague(team: TeamLike | null | undefined, leagues: League[]): { league: League | null; season: string | null } {
  if (!team) return { league: null, season: null };
  const stored = getStoredTeamLeague(team.id);
  const slug = stored?.slug ?? (typeof team.config?.league_slug === 'string' ? (team.config.league_slug as string) : null);
  let league = slug ? leagues.find((l) => l.slug === slug) ?? null : null;
  if (!league && team.league_name) {
    const name = team.league_name.trim().toLowerCase();
    league = leagues.find((l) => l.name.toLowerCase() === name) ?? null;
  }
  const season = stored?.season ?? (typeof team.config?.league_season === 'string' ? (team.config.league_season as string) : team.season ?? null);
  return { league, season };
}

/** Fields to write on the team row when a league is chosen. */
export function teamLeaguePatch(league: League | null, season: string | null, config: Record<string, unknown> | null | undefined) {
  const next = { ...(config ?? {}) } as Record<string, unknown>;
  if (league) {
    next.league_slug = league.slug;
    next.league_season = season;
  } else {
    delete next.league_slug;
    delete next.league_season;
  }
  return {
    league_name: league?.name ?? null,
    league_url: league?.website ?? null,
    season: season ?? null,
    config: next,
  };
}
