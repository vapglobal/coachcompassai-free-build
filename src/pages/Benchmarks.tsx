import { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, Plus, Timer } from 'lucide-react';
import { Header } from '@/components/Header';
import { Seo } from '@/components/seo/Seo';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { FlowDiagram } from '@/components/flow/FlowDiagram';
import { BenchmarkGate } from '@/components/benchmarks/BenchmarkGate';
import { BenchmarkWizard } from '@/components/benchmarks/BenchmarkWizard';
import { usePlayers } from '@/hooks/usePlayers';
import { BENCHMARK_FLOW } from '@/data/journeyFlows';
import { testsForSport, type Level } from '@/data/benchmarkLibrary';
import { DrillLibraryPanel, DrillToolsOverlays, useDrillTools } from '@/components/drills/DrillTools';
import { loadCustomDrills } from '@/lib/drillStore';
import { LEVELS as DRILL_LEVELS, SKILLS, SPORTS, type CatalogDrill } from '@/lib/drillCatalogTypes';
import { useCurrentTeam } from '@/hooks/useTeams';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';

const LEVELS: Array<Level | 'all'> = ['all', 'beginner', 'developing', 'advanced'];

export default function Benchmarks() {
  const { currentTeam } = useCurrentTeam();
  const { isCoach } = useAuth();
  const sport = currentTeam?.sport;
  const [level, setLevel] = useState<Level | 'all'>('all');
  const { players } = usePlayers();
  const [recording, setRecording] = useState(false);
  const tests = useMemo(() => testsForSport(sport).filter(t => level === 'all' || t.level === level), [sport, level]);

  const qc = useQueryClient();
  const teamId = currentTeam?.id;
  const { data: custom = [] } = useQuery({
    queryKey: ['team_drills', teamId],
    enabled: !!teamId,
    queryFn: async () => {
      const { data, error } = await supabase.from('team_drills').select('*').eq('team_id', teamId!).order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });
  // The team's own drills join the shared, searchable list (and can still be deleted there).
  const teamCatalog = useMemo<CatalogDrill[]>(() => custom.map((d) => ({
    id: `team-${d.id}`,
    name: d.title,
    sport: SPORTS.some((s) => s.id === d.sport) ? (d.sport as CatalogDrill['sport']) : 'all',
    skill: SKILLS.find((s) => s.id === d.category)?.id ?? 'game',
    ageBand: 'all',
    level: DRILL_LEVELS.find((l) => l === d.level) ?? 'beginner',
    minutes: 10,
    reps: 'As your team needs',
    goal: 'A drill your team added.',
    explanation: d.instructions ?? '',
    equipment: [],
    steps: [d.instructions || 'No instructions yet.'],
    coachingPoints: ['Added by your team.'],
    captions: [],
    custom: true,
    deletable: isCoach,
  })), [custom, isCoach]);
  const boardDrills = useMemo(() => loadCustomDrills(), []);
  const tools = useDrillTools(boardDrills, teamCatalog);
  const [title, setTitle] = useState('');
  const [howTo, setHowTo] = useState('');
  const add = useMutation({
    mutationFn: async () => {
      const { data: { user } } = await supabase.auth.getUser();
      const { error } = await supabase.from('team_drills').insert({
        team_id: teamId!, title: title.trim(), instructions: howTo.trim() || null,
        sport: sport || 'all', level: level === 'all' ? 'beginner' : level, created_by: user?.id ?? null,
      });
      if (error) throw error;
    },
    onSuccess: () => { setTitle(''); setHowTo(''); qc.invalidateQueries({ queryKey: ['team_drills', teamId] }); toast.success('Drill added for your team'); },
    onError: e => toast.error((e as Error).message),
  });
  const remove = useMutation({
    mutationFn: async (id: string) => { const { error } = await supabase.from('team_drills').delete().eq('id', id); if (error) throw error; },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['team_drills', teamId] }),
  });

  return (
    <div className="min-h-screen bg-background">
      <Seo title="Benchmarks and drills | CoachCompass" description="Player benchmark tests and drill library." path="/benchmarks" noindex />
      <Header />
      <main className="container space-y-6 py-6">
        <BenchmarkGate />
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-3xl font-black leading-tight">Benchmarks and drills</h1>
            <p className="leading-tight text-muted-foreground">Standard combine and showcase tests, scaled for youth players. Every test links to its source.</p>
          </div>
          {isCoach && players.length > 0 && (
            <Button className="h-11 gap-2" onClick={() => setRecording(true)} data-testid="record-benchmarks">
              <Timer className="h-4 w-4" /> Record results
            </Button>
          )}
        </div>
        <BenchmarkWizard open={recording} onDone={() => setRecording(false)} players={players} tests={testsForSport(sport)} />
        <Card><CardContent className="pt-6"><FlowDiagram label="Benchmark process" steps={BENCHMARK_FLOW} /></CardContent></Card>

        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter tests by level">
          {LEVELS.map(l => (
            <Button key={l} size="sm" variant={level === l ? 'default' : 'outline'} onClick={() => setLevel(l)} className="capitalize">{l === 'all' ? 'All levels' : l}</Button>
          ))}
        </div>

        <Tabs defaultValue="tests">
          <TabsList><TabsTrigger value="tests">Benchmark tests ({tests.length})</TabsTrigger><TabsTrigger value="drills">Drills ({tools.catalog.length})</TabsTrigger></TabsList>
          <TabsContent value="tests" className="grid gap-4 md:grid-cols-2">
            {tests.map(t => (
              <Card key={t.key}>
                <CardHeader className="pb-2">
                  <CardTitle className="flex flex-wrap items-center gap-2 text-lg leading-tight">{t.name}
                    <Badge variant="secondary" className="capitalize">{t.category}</Badge>
                    <Badge variant="outline" className="capitalize">{t.level}</Badge>
                    {t.core && <Badge>First practice</Badge>}
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-1 text-sm leading-tight text-muted-foreground">
                  <p><span className="font-semibold text-foreground">Equipment:</span> {t.equipment}</p>
                  <p><span className="font-semibold text-foreground">Setup:</span> {t.setup}</p>
                  <p><span className="font-semibold text-foreground">Scoring:</span> {t.howToScore} ({t.unit}, {t.lowerIsBetter ? 'lower' : 'higher'} is better)</p>
                  <a href={t.source.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-primary underline">{t.source.label} <ExternalLink className="h-3 w-3" /></a>
                </CardContent>
              </Card>
            ))}
          </TabsContent>
          <TabsContent value="drills" className="space-y-4">
            {isCoach && teamId && (
              <Card>
                <CardHeader className="pb-2"><CardTitle className="text-lg">Add your own drill</CardTitle></CardHeader>
                <CardContent className="space-y-2">
                  <Input placeholder="Drill name" value={title} onChange={e => setTitle(e.target.value)} maxLength={120} />
                  <Textarea placeholder="How to run it" value={howTo} onChange={e => setHowTo(e.target.value)} maxLength={2000} />
                  <Button disabled={!title.trim() || add.isPending} onClick={() => add.mutate()}><Plus className="mr-2 h-4 w-4" />Add drill</Button>
                </CardContent>
              </Card>
            )}
            <Card className="overflow-hidden">
              <DrillLibraryPanel
                tools={tools}
                sport={sport}
                showDetails
                onDeleteDrill={(d) => remove.mutate(d.id.replace(/^team-/, ''))}
                listClassName="max-h-[70vh] overflow-y-auto"
              />
            </Card>
          </TabsContent>
        </Tabs>
      </main>
      <DrillToolsOverlays tools={tools} sport={sport} />
    </div>
  );
}
