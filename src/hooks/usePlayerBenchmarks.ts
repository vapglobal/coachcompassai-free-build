import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useCurrentTeam } from '@/hooks/useTeams';
import { coreTestsForSport } from '@/data/benchmarkLibrary';
import { isDemoMode, getDemoBenchmarks } from '@/lib/demoTeam';

export type BenchmarkStatus = 'recorded' | 'na' | 'not_yet';
export interface BenchmarkRow {
  id: string;
  player_id: string;
  test_key: string;
  status: BenchmarkStatus;
  value: number | null;
  unit: string | null;
  recorded_at: string;
}

export function useTeamBenchmarks() {
  const { currentTeam } = useCurrentTeam();
  const qc = useQueryClient();
  const teamId = currentTeam?.id;

  const query = useQuery({
    queryKey: ['player_benchmarks', teamId],
    enabled: !!teamId,
    queryFn: async (): Promise<BenchmarkRow[]> => {
      if (isDemoMode()) return getDemoBenchmarks();
      const { data, error } = await supabase
        .from('player_benchmarks')
        .select('id, player_id, test_key, status, value, unit, recorded_at')
        .eq('team_id', teamId!)
        .order('recorded_at', { ascending: true });
      if (error) throw error;
      return (data || []) as BenchmarkRow[];
    },
  });

  const save = useMutation({
    // notes and recorded_at are optional: the recorder saves one row per timed round, in order.
    mutationFn: async (rows: Array<Omit<BenchmarkRow, 'id' | 'recorded_at'> & { notes?: string; recorded_at?: string }>) => {
      if (!teamId) throw new Error('No team selected');
      if (isDemoMode()) return;
      const { data: { user } } = await supabase.auth.getUser();
      const { error } = await supabase.from('player_benchmarks').insert(
        rows.map(r => ({ ...r, team_id: teamId, recorded_by: user?.id ?? null })),
      );
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['player_benchmarks', teamId] }),
  });

  return { rows: query.data || [], isLoading: query.isLoading, error: query.error, save, sport: currentTeam?.sport };
}

/** Latest row per (player, test). */
export function latestByPlayerTest(rows: BenchmarkRow[]) {
  const m = new Map<string, BenchmarkRow>();
  for (const r of rows) m.set(`${r.player_id}:${r.test_key}`, r);
  return m;
}

/** Players missing any core test, and outstanding "not yet" reminders. */
export function benchmarkGaps(playerIds: string[], rows: BenchmarkRow[], sport?: string | null) {
  const core = coreTestsForSport(sport);
  const latest = latestByPlayerTest(rows);
  const missing: string[] = [];
  let notYet = 0;
  const notYetPlayers = new Set<string>();
  for (const pid of playerIds) {
    let isMissing = false;
    for (const t of core) {
      const r = latest.get(`${pid}:${t.key}`);
      if (!r) isMissing = true;
      else if (r.status === 'not_yet') { notYet++; notYetPlayers.add(pid); }
    }
    if (isMissing) missing.push(pid);
  }
  return { missing, notYet, notYetPlayers: [...notYetPlayers], core };
}
