import { useCallback, useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useCurrentTeam } from '@/hooks/useTeams';
import { useContentVisibility } from '@/hooks/useContentVisibility';
import { loadLeagueIndex, loadLeagueRules } from '@/lib/leagues/api';
import {
  TEAM_LEAGUE_EVENT,
  resolveTeamLeague,
  setStoredTeamLeague,
} from '@/lib/leagues/teamLeague';
import type { League, LeagueIndex, RuleUnit } from '@/lib/leagues/types';

export function useLeagueIndex() {
  return useQuery<LeagueIndex>({
    queryKey: ['league-index'],
    queryFn: loadLeagueIndex,
    staleTime: Infinity,
    gcTime: Infinity,
    retry: 1,
  });
}

/**
 * The league index without the leagues an admin hid from this viewer. Use this everywhere a coach
 * browses or picks a league; the admin visibility panel uses useLeagueIndex (all leagues).
 */
export function useVisibleLeagueIndex() {
  const query = useLeagueIndex();
  const { isVisible } = useContentVisibility();
  const data = useMemo(() => {
    const index = query.data;
    if (!index) return index;
    const leagues = index.leagues.filter((l) => isVisible('league_rules', l.slug));
    if (leagues.length === index.leagues.length) return index;
    const slugs = new Set(leagues.map((l) => l.slug));
    return {
      ...index,
      leagues,
      changes: index.changes.filter((c) => !c.league || slugs.has(c.league)),
      totals: { leagues: leagues.length, rule_units: leagues.reduce((n, l) => n + l.rule_count, 0) },
    };
  }, [query.data, isVisible]);
  return { ...query, data };
}

export function useLeagueRules(slug: string | null | undefined) {
  return useQuery<{ units: RuleUnit[]; source: 'live' | 'snapshot' }>({
    queryKey: ['league-rules', slug],
    queryFn: () => loadLeagueRules(slug as string),
    enabled: !!slug,
    staleTime: 10 * 60_000,
  });
}

/** The current team's league and season, with a setter that also updates the device mirror. */
export function useTeamLeague() {
  const { currentTeam } = useCurrentTeam();
  const { data: index } = useVisibleLeagueIndex();
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const bump = () => setTick((n) => n + 1);
    window.addEventListener(TEAM_LEAGUE_EVENT, bump);
    return () => window.removeEventListener(TEAM_LEAGUE_EVENT, bump);
  }, []);

  const resolved = useMemo(
    () => resolveTeamLeague(currentTeam, index?.leagues ?? []),
    // tick re-reads the device mirror after a change
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [currentTeam, index, tick],
  );

  const setLeague = useCallback(
    (league: League | null, season: string | null) => {
      if (!currentTeam) return;
      setStoredTeamLeague(currentTeam.id, league ? { slug: league.slug, season } : null);
    },
    [currentTeam],
  );

  return { team: currentTeam, league: resolved.league, season: resolved.season, setLeague, index };
}
