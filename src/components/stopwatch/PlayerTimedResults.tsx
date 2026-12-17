import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { MapPin, Plus, Timer, Video } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useAuth } from '@/contexts/AuthContext';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { BENCHMARK_TESTS } from '@/data/benchmarkLibrary';
import { useCurrentTeam } from '@/hooks/useTeams';
import { supabase } from '@/integrations/supabase/client';
import { bestOf, loadCustomTests } from '@/lib/benchmarkRecorder';
import { getDemoBenchmarks, isDemoMode } from '@/lib/demoTeam';
import { humanNote, parseResultMeta, testDisplayName } from '@/lib/stopwatch';
import { loadDemoRows } from '@/lib/stopwatchQueue';

interface Row { id: string; test_key: string; value: number | null; unit: string | null; notes: string | null; recorded_at: string; status: string }

/** Benchmark results on a player's profile, newest first, with a coach's own tests shown by their real name. */
export function PlayerTimedResults({ playerId, compact = false }: { playerId: string; compact?: boolean }) {
  const { currentTeam } = useCurrentTeam();
  const { isCoach } = useAuth();
  const qc = useQueryClient();
  const [adding, setAdding] = useState(false);
  const [testKey, setTestKey] = useState('sprint_20yd');
  const [value, setValue] = useState('');
  const [saving, setSaving] = useState(false);

  /** Adds a new result row. Existing rows are never changed: a correction is a newer result. */
  const addTime = async () => {
    const v = Number(value);
    const test = BENCHMARK_TESTS.find((t) => t.key === testKey);
    if (!test || !Number.isFinite(v) || v <= 0 || v > 9999) { toast.error('Enter a number greater than 0'); return; }
    if (!currentTeam?.id) { toast.error('Pick a team first'); return; }
    if (isDemoMode()) { toast.message('Demo team: results are not saved'); setAdding(false); return; }
    setSaving(true);
    const { data: { user } } = await supabase.auth.getUser();
    const { error } = await supabase.from('player_benchmarks').insert({
      team_id: currentTeam.id, player_id: playerId, test_key: test.key, status: 'recorded', value: v, unit: test.unit,
      recorded_by: user?.id ?? null, notes: `${test.name}: added on player page`,
    });
    setSaving(false);
    if (error) { toast.error(`Could not save: ${error.message}`); return; }
    toast.success(`${test.name} saved: ${v} ${test.unit}`);
    setValue(''); setAdding(false);
    qc.invalidateQueries({ queryKey: ['player_benchmarks'] });
  };
  const { data: rows = [] } = useQuery({
    queryKey: ['player_benchmarks', currentTeam?.id, 'player', playerId],
    enabled: !!playerId,
    queryFn: async (): Promise<Row[]> => {
      if (isDemoMode()) {
        const seeded = getDemoBenchmarks().filter((r) => r.player_id === playerId).map((r) => ({ ...r, notes: null as string | null }));
        const local = loadDemoRows().filter((r) => r.player_id === playerId).map((r, i) => ({ ...r, id: `demo-sw-${i}` }));
        return [...seeded, ...local];
      }
      const { data, error } = await supabase
        .from('player_benchmarks')
        .select('id, test_key, value, unit, notes, recorded_at, status')
        .eq('player_id', playerId)
        .order('recorded_at', { ascending: false })
        .limit(300);
      if (error) throw error;
      return (data || []) as Row[];
    },
  });

  const groups = useMemo(() => {
    const known = [...BENCHMARK_TESTS, ...loadCustomTests(currentTeam?.id)];
    const recorded = rows.filter((r) => r.status === 'recorded' && r.value !== null).sort((a, b) => b.recorded_at.localeCompare(a.recorded_at));
    const map = new Map<string, Row[]>();
    for (const r of recorded) map.set(r.test_key, [...(map.get(r.test_key) ?? []), r]);
    return [...map.entries()].map(([key, list]) => {
      const lib = BENCHMARK_TESTS.find((t) => t.key === key);
      const lower = lib ? lib.lowerIsBetter : (list[0].unit ?? 's') === 's';
      return { key, list, name: testDisplayName(key, known, list.find((r) => r.notes)?.notes), best: bestOf(list.map((r) => r.value as number), lower) };
    });
  }, [rows, currentTeam?.id]);

  return (
    <Card className={compact ? '' : 'mt-4'} data-testid="player-timed-results">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-sm">
          <Timer className="h-4 w-4 text-primary" /> Benchmark results
          <Badge variant="outline" className="ml-auto">{groups.length} test{groups.length === 1 ? '' : 's'}</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {isCoach && (adding ? (
          <div className="flex flex-wrap items-end gap-2 rounded-lg border p-2" data-testid="add-time-form">
            <label className="flex flex-col text-xs font-semibold">Test
              <select aria-label="Test" value={testKey} onChange={(e) => setTestKey(e.target.value)} className="h-11 rounded-md border bg-background px-2 text-base">
                {BENCHMARK_TESTS.map((t) => <option key={t.key} value={t.key}>{t.name} ({t.unit})</option>)}
              </select>
            </label>
            <label className="flex flex-col text-xs font-semibold">Result
              <Input aria-label="Result" inputMode="decimal" value={value} onChange={(e) => setValue(e.target.value)} placeholder="3.45" className="h-11 w-28 text-base" />
            </label>
            <Button className="min-h-11" onClick={addTime} disabled={saving}>Save</Button>
            <Button variant="outline" className="min-h-11" onClick={() => setAdding(false)} disabled={saving}>Cancel</Button>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" className="min-h-11 gap-1" onClick={() => setAdding(true)}><Plus className="h-4 w-4" /> Add a result</Button>
            <Button size="sm" variant="ghost" className="min-h-11 gap-1" asChild><Link to="/stopwatch"><Timer className="h-4 w-4" /> Time it now</Link></Button>
          </div>
        ))}
        {groups.length === 0 && (
          <p className="py-2 text-sm leading-tight text-muted-foreground">
            No times yet. Run the 10, 20 or 40-yard sprint with the stopwatch, or type in a time you already have.
          </p>
        )}
        {groups.map((g) => (
          <div key={g.key} className="rounded-lg border p-2" data-testid={`player-test-${g.key}`}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="min-w-0 text-sm font-bold leading-tight">{g.name}</p>
              <p className="text-sm text-muted-foreground">best <span className="font-bold text-foreground">{g.best} {g.list[0].unit}</span></p>
            </div>
            <ul className="mt-1 space-y-0.5">
              {g.list.slice(0, 5).map((r) => {
                const meta = parseResultMeta(r.notes);
                return (
                  <li key={r.id} className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
                    <span className="font-semibold tabular-nums text-foreground">{r.value} {r.unit}</span>
                    <span>{new Date(meta?.at ?? r.recorded_at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}</span>
                    {humanNote(r.notes) && <span className="leading-tight">{humanNote(r.notes).replace(/^.+?: (round \d+)/, '$1')}</span>}
                    {meta?.clip && <Video className="h-3 w-3 text-primary" aria-label="Has a clip in Media" />}
                    {meta?.loc && <MapPin className="h-3 w-3" aria-label="Location tagged" />}
                  </li>
                );
              })}
              {g.list.length > 5 && <li className="text-xs text-muted-foreground">and {g.list.length - 5} earlier</li>}
            </ul>
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
