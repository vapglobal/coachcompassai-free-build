import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { isDemoMode } from '@/lib/demoTeam';
import { feedPath } from '@/lib/calendar/ics';
import { publicOrigin } from '@/lib/publicOrigin';

/** 32 lowercase hex characters from the platform random source: the secret in the feed URL. */
export function newFeedToken(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function feedUrl(token: string): string {
  return `${publicOrigin()}${feedPath(token)}`;
}

type FeedState =
  | { status: 'loading' }
  | { status: 'none' }
  | { status: 'ready'; token: string; demo: boolean }
  | { status: 'unavailable'; reason: string };

// The feed table is created by supabase/migrations/20261103120000_team_calendar_feeds.sql and is
// not in the generated client types yet.
const feeds = () => supabase.from('team_calendar_feeds' as never) as unknown as {
  select: (c: string) => { eq: (k: string, v: string) => { is: (k: string, v: null) => { limit: (n: number) => Promise<{ data: Array<{ token: string }> | null; error: { message: string } | null }> } } };
  insert: (row: Record<string, unknown>) => Promise<{ error: { message: string } | null }>;
  update: (row: Record<string, unknown>) => { eq: (k: string, v: string) => Promise<{ error: { message: string } | null }> };
};

/** The subscription token for a team: read, create and rotate. Demo mode serves the sample feed. */
export function useCalendarFeed(teamId: string | undefined, leagueSeasonId: string | undefined, name: string) {
  const [state, setState] = useState<FeedState>({ status: 'loading' });
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    if (isDemoMode()) { setState({ status: 'ready', token: 'demo', demo: true }); return; }
    if (!teamId) { setState({ status: 'unavailable', reason: 'Choose a team first.' }); return; }
    const { data, error } = await feeds().select('token').eq('team_id', teamId).is('revoked_at', null).limit(1);
    if (error) { setState({ status: 'unavailable', reason: 'Calendar feeds are not enabled on this account yet.' }); return; }
    setState(data && data.length > 0 ? { status: 'ready', token: data[0].token, demo: false } : { status: 'none' });
  }, [teamId]);

  useEffect(() => { void load(); }, [load]);

  const create = useCallback(async () => {
    if (!teamId) return;
    setBusy(true);
    const token = newFeedToken();
    const { error } = await feeds().insert({ token, team_id: teamId, league_season_id: leagueSeasonId ?? null, name });
    setBusy(false);
    setState(error ? { status: 'unavailable', reason: 'Could not create the feed: ' + error.message } : { status: 'ready', token, demo: false });
  }, [teamId, leagueSeasonId, name]);

  /** Revoke the current link (old subscriptions stop updating) and issue a new one. */
  const rotate = useCallback(async () => {
    if (!teamId || state.status !== 'ready' || state.demo) return;
    setBusy(true);
    const old = state.token;
    const token = newFeedToken();
    const made = await feeds().insert({ token, team_id: teamId, league_season_id: leagueSeasonId ?? null, name });
    if (!made.error) await feeds().update({ revoked_at: new Date().toISOString() }).eq('token', old);
    setBusy(false);
    setState(made.error ? { status: 'unavailable', reason: 'Could not rotate the feed: ' + made.error.message } : { status: 'ready', token, demo: false });
  }, [teamId, leagueSeasonId, name, state]);

  return { state, busy, create, rotate };
}
