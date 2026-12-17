import { useState } from 'react';
import { useParams, Navigate, Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { usePlayers } from '@/hooks/usePlayers';
import { usePlayerHistory } from '@/hooks/usePlayerHistory';
import { useMediaItems } from '@/hooks/useMediaItems';
import { Header } from '@/components/Header';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { OptimizedAvatar } from '@/components/ui/optimized-avatar';
import { MediaGallery } from '@/components/media/MediaGallery';
import { SkillProgressionChart } from '@/components/roster/SkillProgressionChart';
import { PlayerTimedResults } from '@/components/stopwatch/PlayerTimedResults';
import { PlayerDetailsCard } from '@/components/roster/PlayerDetailsCard';
import {
  ArrowLeft, User, Zap, BarChart3, Camera, FileText, Star,
  Phone, Mail, Calendar, School, Crown, Printer, Share2, AlertTriangle
} from 'lucide-react';
import { SKILL_ATTRIBUTES, STRING_LABELS, METRIC_LABELS, MetricType } from '@/types';
import { cn } from '@/lib/utils';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { invokeAi, notifyAiBlocked } from '@/lib/aiConsent';
import { useQuery } from '@tanstack/react-query';

export default function PlayerProfile() {
  const { id } = useParams<{ id: string }>();
  const { user, isLoading: authLoading } = useAuth();
  const { players, isLoading } = usePlayers();
  const player = players.find(p => p.id === id);
  const { history, awards } = usePlayerHistory(id);
  const { mediaItems } = useMediaItems({ searchQuery: undefined });
  const [generating, setGenerating] = useState(false);
  const [devPlan, setDevPlan] = useState<string | null>(null);

  // Fetch ALL stats for this player (not just today)
  const { data: playerStats = [] } = useQuery({
    queryKey: ['player-all-stats', id],
    queryFn: async () => {
      if (!id) return [];
      const { data, error } = await supabase
        .from('game_stats')
        .select('*')
        .eq('player_id', id)
        .order('game_date', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    enabled: !!id,
  });

  if (authLoading || isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) return <Navigate to="/auth" replace />;

  // Show a helpful message instead of silently redirecting
  if (!player) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="container py-8 max-w-4xl">
          <Button variant="ghost" size="sm" asChild className="gap-1.5 mb-4">
            <Link to="/skills"><ArrowLeft className="w-4 h-4" /> Back to Roster</Link>
          </Button>
          <Card>
            <CardContent className="py-12 text-center space-y-3">
              <AlertTriangle className="w-10 h-10 mx-auto text-muted-foreground" />
              <h2 className="text-lg font-bold">Player Not Found</h2>
              <p className="text-sm text-muted-foreground">
                This player may belong to a different team. Make sure the correct team is selected.
              </p>
              <Button asChild variant="default" size="sm">
                <Link to="/roster">Go to Roster</Link>
              </Button>
            </CardContent>
          </Card>
        </main>
      </div>
    );
  }

  const playerMedia = mediaItems.filter(m => m.player_ids?.includes(player.id));
  const stringInfo = STRING_LABELS[player.string_assignment || 2];

  // Group stats by type
  const statSummary = playerStats.reduce((acc, s: any) => {
    acc[s.metric_type] = (acc[s.metric_type] || 0) + s.value;
    return acc;
  }, {} as Record<string, number>);

  const handleGenerateDevPlan = async () => {
    setGenerating(true);
    try {
      const { data, error } = await invokeAi('generate-summary', 'Development plan', {
        body: {
          type: 'player-development',
          playerData: {
            name: `${player.name} ${player.last_name || ''}`,
            grade: player.grade,
            age: player.calculated_age,
            skills: player.attributes,
            stats: statSummary,
            awards: awards.map(a => a.award_name),
          },
        },
      });
      if (error) throw error;
      setDevPlan(data?.summary || data?.content || 'No plan generated');
      toast.success('Development plan generated!');
    } catch (err) {
      if (notifyAiBlocked(err)) return;
      toast.error('Failed to generate plan');
    } finally {
      setGenerating(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="container py-4 space-y-4 max-w-4xl">
        {/* Back */}
        <Button variant="ghost" size="sm" asChild className="gap-1.5">
          <Link to="/skills"><ArrowLeft className="w-4 h-4" /> Back to Roster</Link>
        </Button>

        {/* Player Header */}
        <Card>
          <CardContent className="pt-6">
            <div className="flex items-start gap-4">
              <OptimizedAvatar
                src={player.headshot_url}
                fallback={String(player.jersey_number)}
                size="2xl"
                className="border-2 border-primary"
                fallbackClassName="bg-primary text-primary-foreground"
              />
              <div className="flex-1">
                <h1 className="text-2xl font-black">{player.name} {player.last_name}</h1>
                <div className="flex items-center gap-2 mt-1 flex-wrap">
                  <Badge variant="outline" className="text-sm font-black">#{player.jersey_number}</Badge>
                  <Badge variant={stringInfo?.color === 'success' ? 'default' : 'secondary'} className="text-xs">
                    {stringInfo?.label || '2nd String'}
                  </Badge>
                  {player.captain_history && (
                    <Badge variant="outline" className="text-xs gap-1"><Crown className="w-3 h-3" /> Captain</Badge>
                  )}
                </div>
                <div className="flex items-center gap-4 mt-2 text-sm text-muted-foreground flex-wrap">
                  {player.calculated_age && <span className="flex items-center gap-1"><Calendar className="w-3.5 h-3.5" /> {player.calculated_age}y</span>}
                  {player.grade && <span className="flex items-center gap-1"><School className="w-3.5 h-3.5" /> {player.grade}</span>}
                  {player.school && <span>{player.school}</span>}
                </div>
              </div>
              <div className="flex gap-1.5 print:hidden">
                <Button variant="outline" size="icon" onClick={() => window.print()}><Printer className="w-4 h-4" /></Button>
                <Button variant="outline" size="icon" onClick={() => { navigator.clipboard.writeText(window.location.href); toast.success('Link copied'); }}><Share2 className="w-4 h-4" /></Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Tabs */}
        <Tabs defaultValue="skills">
          <TabsList className="grid w-full grid-cols-5">
            <TabsTrigger value="skills" className="gap-1"><Zap className="w-3.5 h-3.5" /> Skills</TabsTrigger>
            <TabsTrigger value="stats" className="gap-1"><BarChart3 className="w-3.5 h-3.5" /> Stats</TabsTrigger>
            <TabsTrigger value="media" className="gap-1"><Camera className="w-3.5 h-3.5" /> Media</TabsTrigger>
            <TabsTrigger value="contacts" className="gap-1"><User className="w-3.5 h-3.5" /> Info</TabsTrigger>
            <TabsTrigger value="plan" className="gap-1"><FileText className="w-3.5 h-3.5" /> Dev Plan</TabsTrigger>
          </TabsList>

          {/* Skills Tab */}
          <TabsContent value="skills" className="mt-4 space-y-4">
            <PlayerDetailsCard player={player} />
            <PlayerTimedResults playerId={player.id} compact />
            {player.attributes && (
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <Zap className="w-4 h-4 text-primary" /> Current Skills
                    {player.horse_score !== undefined && (
                      <Badge variant="outline" className="ml-auto font-mono">CCIndex: {player.horse_score}</Badge>
                    )}
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {SKILL_ATTRIBUTES.map(attr => {
                      const val = player.attributes?.[attr.key as keyof typeof player.attributes] as number;
                      return (
                        <div key={attr.key} className="text-center p-2 bg-muted/50 rounded-lg">
                          <div className="text-xs text-muted-foreground">{attr.shortLabel}</div>
                          <div className="text-2xl font-black">{val ?? '—'}</div>
                          <div className="h-1.5 bg-muted rounded-full mt-1 overflow-hidden">
                            <div className="h-full bg-primary rounded-full" style={{ width: `${((val || 0) / 10) * 100}%` }} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </CardContent>
              </Card>
            )}

            {history.length > 0 && (
              <Card>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm">Skill Progression</CardTitle>
                </CardHeader>
                <CardContent>
                  <SkillProgressionChart history={history} playerName={player.name} />
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* Stats Tab */}
          <TabsContent value="stats" className="mt-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-primary" /> Game Stats
                  <Badge variant="outline" className="ml-auto">{playerStats.length} total</Badge>
                </CardTitle>
              </CardHeader>
              <CardContent>
                {Object.keys(statSummary).length > 0 ? (
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {Object.entries(statSummary).map(([type, count]) => {
                      const info = METRIC_LABELS[type as MetricType];
                      return (
                        <div key={type} className="text-center p-3 bg-muted/50 rounded-lg">
                          <div className="text-2xl">{info?.icon || '📊'}</div>
                          <div className="text-2xl font-black">{count}</div>
                          <div className="text-xs text-muted-foreground">{info?.label || type}</div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground text-center py-6">No stats recorded yet</p>
                )}
              </CardContent>
            </Card>

            {awards.length > 0 && (
              <Card className="mt-4">
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm flex items-center gap-2">
                    <Star className="w-4 h-4 text-primary" /> Awards ({awards.length})
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="flex flex-wrap gap-2">
                    {awards.map(a => (
                      <Badge key={a.id} variant="secondary" className="text-xs gap-1">
                        <Star className="w-3 h-3" /> {a.award_name}
                        {a.season && <span className="text-muted-foreground">• {a.season}</span>}
                      </Badge>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
            <PlayerTimedResults playerId={player.id} />
          </TabsContent>

          {/* Media Tab */}
          <TabsContent value="media" className="mt-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <Camera className="w-4 h-4 text-primary" /> Tagged Media
                  <Badge variant="outline" className="ml-auto">{playerMedia.length} items</Badge>
                </CardTitle>
              </CardHeader>
              <CardContent>
                {playerMedia.length > 0 ? (
                  <MediaGallery items={playerMedia} viewMode="grid" />
                ) : (
                  <p className="text-sm text-muted-foreground text-center py-6">No tagged media yet</p>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          {/* Contacts Tab */}
          <TabsContent value="contacts" className="mt-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Player Information</CardTitle>
              </CardHeader>
              <CardContent className="space-y-3">
                {player.contacts && player.contacts.length > 0 ? (
                  player.contacts.map(c => (
                    <div key={c.id} className="bg-muted/50 rounded-lg p-3 space-y-1">
                      <div className="font-medium text-sm">{c.contact_name}</div>
                      <div className="text-xs text-muted-foreground">{c.relationship}</div>
                      {c.phone && (
                        <a href={`tel:${c.phone}`} className="flex items-center gap-1 text-xs text-primary hover:underline">
                          <Phone className="w-3 h-3" /> {c.phone}
                        </a>
                      )}
                      {c.email && (
                        <a href={`mailto:${c.email}`} className="flex items-center gap-1 text-xs text-primary hover:underline">
                          <Mail className="w-3 h-3" /> {c.email}
                        </a>
                      )}
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-muted-foreground text-center py-6">No contacts on file</p>
                )}

              </CardContent>
            </Card>
          </TabsContent>

          {/* Dev Plan Tab */}
          <TabsContent value="plan" className="mt-4">
            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm flex items-center gap-2">
                  <FileText className="w-4 h-4 text-primary" /> AI Development Plan
                </CardTitle>
              </CardHeader>
              <CardContent>
                {devPlan ? (
                  <div className="space-y-3">
                    <div className="prose prose-sm dark:prose-invert max-w-none whitespace-pre-wrap">{devPlan}</div>
                    <div className="flex gap-2 print:hidden">
                      <Button variant="outline" size="sm" onClick={() => window.print()}>
                        <Printer className="w-3.5 h-3.5 mr-1" /> Print
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => { navigator.clipboard.writeText(devPlan); toast.success('Copied'); }}>
                        <Share2 className="w-3.5 h-3.5 mr-1" /> Copy
                      </Button>
                      <Button variant="outline" size="sm" onClick={handleGenerateDevPlan}>
                        Regenerate
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-8">
                    <FileText className="w-10 h-10 mx-auto text-muted-foreground mb-3" />
                    <p className="text-sm text-muted-foreground mb-4">
                      Generate a personalized development plan based on skills, stats, and game history
                    </p>
                    <Button onClick={handleGenerateDevPlan} disabled={generating} className="gap-2">
                      <Zap className="w-4 h-4" />
                      {generating ? 'Generating...' : 'Generate Development Plan'}
                    </Button>
                  </div>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
