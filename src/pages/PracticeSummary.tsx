import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { usePlayers } from '@/hooks/usePlayers';
import { useSummaries, useGenerateSummary, useSuggestDrills, useDrillLibrary, DrillSuggestion } from '@/hooks/useSummaries';
import { Header } from '@/components/Header';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Progress } from '@/components/ui/progress';
import { 
  FileText, Sparkles, Target, TrendingUp, Users, 
  Mail, Calendar, Play, BookOpen, ExternalLink, 
  Loader2, AlertTriangle, Trophy, Zap, Copy, Check
} from 'lucide-react';
import { Navigate } from 'react-router-dom';
import { format } from 'date-fns';
import { toast } from 'sonner';

export default function PracticeSummary() {
  const { isCoach, isLoading: authLoading } = useAuth();
  const { players } = usePlayers();
  const { data: summaries, isLoading: summariesLoading } = useSummaries();
  const { data: drills } = useDrillLibrary();
  const generateSummary = useGenerateSummary();
  const suggestDrills = useSuggestDrills();
  
  const [drillSuggestions, setDrillSuggestions] = useState<DrillSuggestion | null>(null);
  const [copied, setCopied] = useState(false);
  const [selectedSummary, setSelectedSummary] = useState<string | null>(null);

  // Calculate team skill averages
  const calculateAvg = (skill: string) => {
    const vals = players?.map(p => (p as any)[skill]).filter(v => v != null) || [];
    return vals.length ? vals.reduce((a: number, b: number) => a + b, 0) / vals.length : 0;
  };

  const skillAverages = {
    speed: calculateAvg('speed'),
    catching: calculateAvg('catching'),
    defense: calculateAvg('defense'),
    leadership: calculateAvg('leadership'),
    athleticism: calculateAvg('athleticism'),
    attitude: calculateAvg('attitude'),
    listening: calculateAvg('listening'),
  };

  const skillGaps = Object.entries(skillAverages)
    .filter(([_, avg]) => avg < 5)
    .sort((a, b) => a[1] - b[1]);

  const handleGenerateSummary = async (type: 'game' | 'practice' | 'weekly') => {
    await generateSummary.mutateAsync({ type });
  };

  const handleGetDrillSuggestions = async () => {
    const result = await suggestDrills.mutateAsync({
      skillFocus: skillGaps.slice(0, 3).map(([skill]) => skill),
    });
    setDrillSuggestions(result);
  };

  const handleCopySummary = async (content: string) => {
    await navigator.clipboard.writeText(content);
    setCopied(true);
    toast.success('Summary copied to clipboard!');
    setTimeout(() => setCopied(false), 2000);
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!isCoach) {
    return <Navigate to="/" replace />;
  }

  const currentSummary = selectedSummary 
    ? summaries?.find(s => s.id === selectedSummary)
    : summaries?.[0];

  return (
    <div className="min-h-screen bg-background">
      <Header />
      
      <main className="container py-6 space-y-6">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <FileText className="w-6 h-6 text-primary" />
              Practice & Game Summaries
            </h1>
            <p className="text-muted-foreground">
              AI-powered summaries, KPI tracking, and practice planning
            </p>
          </div>
          
          <div className="flex flex-wrap gap-2">
            <Button 
              onClick={() => handleGenerateSummary('weekly')}
              disabled={generateSummary.isPending}
              className="gap-2"
            >
              {generateSummary.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              Generate Weekly Summary
            </Button>
            <Button 
              variant="outline" 
              onClick={handleGetDrillSuggestions}
              disabled={suggestDrills.isPending}
              className="gap-2"
            >
              {suggestDrills.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Target className="w-4 h-4" />
              )}
              Get Practice Suggestions
            </Button>
          </div>
        </div>

        {/* KPI Overview */}
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card>
            <CardContent className="pt-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Team Size</p>
                  <p className="text-2xl font-bold">{players?.length || 0}</p>
                </div>
                <Users className="w-8 h-8 text-primary/30" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Skill Gaps</p>
                  <p className="text-2xl font-bold">{skillGaps.length}</p>
                </div>
                <AlertTriangle className="w-8 h-8 text-destructive/30" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Summaries</p>
                  <p className="text-2xl font-bold">{summaries?.length || 0}</p>
                </div>
                <FileText className="w-8 h-8 text-primary/30" />
              </div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="pt-4">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-sm text-muted-foreground">Drills Available</p>
                  <p className="text-2xl font-bold">{drills?.length || 0}</p>
                </div>
                <Play className="w-8 h-8 text-primary/30" />
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Skill Gaps Alert */}
        {skillGaps.length > 0 && (
          <Card className="border-destructive/50 bg-destructive/5">
            <CardHeader className="pb-2">
              <CardTitle className="text-base flex items-center gap-2 text-destructive">
                <AlertTriangle className="w-4 h-4" />
                Team Skill Gaps Detected
              </CardTitle>
              <CardDescription>
                These skills are below 5/10 average and need focused practice
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex flex-wrap gap-2">
                {skillGaps.map(([skill, avg]) => (
                  <Badge key={skill} variant="outline" className="gap-2">
                    <span className="capitalize">{skill}</span>
                    <span className="text-destructive font-bold">{avg.toFixed(1)}</span>
                  </Badge>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        <Tabs defaultValue="summaries" className="space-y-4">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="summaries" className="gap-2">
              <FileText className="w-4 h-4" />
              Summaries
            </TabsTrigger>
            <TabsTrigger value="practice" className="gap-2">
              <Target className="w-4 h-4" />
              Practice Plans
            </TabsTrigger>
            <TabsTrigger value="drills" className="gap-2">
              <BookOpen className="w-4 h-4" />
              Drill Library
            </TabsTrigger>
          </TabsList>

          {/* Summaries Tab */}
          <TabsContent value="summaries" className="space-y-4">
            <div className="grid lg:grid-cols-3 gap-4">
              {/* Summary List */}
              <Card className="lg:col-span-1">
                <CardHeader className="pb-2">
                  <CardTitle className="text-base">Recent Summaries</CardTitle>
                </CardHeader>
                <CardContent>
                  <ScrollArea className="h-[400px]">
                    {summariesLoading ? (
                      <div className="flex items-center justify-center py-8">
                        <Loader2 className="w-6 h-6 animate-spin" />
                      </div>
                    ) : summaries?.length === 0 ? (
                      <div className="text-center py-8 text-muted-foreground">
                        <FileText className="w-12 h-12 mx-auto mb-2 opacity-50" />
                        <p>No summaries yet</p>
                        <p className="text-sm">Generate your first summary above</p>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {summaries?.map(summary => (
                          <button
                            key={summary.id}
                            onClick={() => setSelectedSummary(summary.id)}
                            className={`w-full text-left p-3 rounded-lg border transition-colors ${
                              currentSummary?.id === summary.id
                                ? 'border-primary bg-primary/5'
                                : 'hover:bg-muted'
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              <Badge variant="secondary" className="text-[10px]">
                                {summary.summary_type}
                              </Badge>
                              {summary.email_sent && (
                                <Mail className="w-3 h-3 text-success" />
                              )}
                            </div>
                            <p className="font-medium text-sm mt-1 line-clamp-1">
                              {summary.title}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              {format(new Date(summary.summary_date), 'MMM d, yyyy')}
                            </p>
                          </button>
                        ))}
                      </div>
                    )}
                  </ScrollArea>
                </CardContent>
              </Card>

              {/* Summary Detail */}
              <Card className="lg:col-span-2">
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle>{currentSummary?.title || 'Select a Summary'}</CardTitle>
                      {currentSummary && (
                        <CardDescription>
                          {format(new Date(currentSummary.summary_date), 'EEEE, MMMM d, yyyy')}
                        </CardDescription>
                      )}
                    </div>
                    {currentSummary && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleCopySummary(currentSummary.content)}
                        className="gap-2"
                      >
                        {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                        {copied ? 'Copied!' : 'Copy'}
                      </Button>
                    )}
                  </div>
                </CardHeader>
                <CardContent>
                  {currentSummary ? (
                    <div className="space-y-4">
                      {/* Highlights */}
                      {currentSummary.highlights?.length > 0 && (
                        <div className="flex flex-wrap gap-2">
                          {currentSummary.highlights.map((h: any, i: number) => (
                            <Badge key={i} variant="default" className="gap-1">
                              <Trophy className="w-3 h-3" />
                              {h.type}: {h.playerName}
                            </Badge>
                          ))}
                        </div>
                      )}

                      <Separator />

                      {/* Content */}
                      <div className="prose prose-sm max-w-none">
                        <p className="whitespace-pre-wrap">{currentSummary.content}</p>
                      </div>

                      {/* Player Spotlights */}
                      {currentSummary.player_spotlights?.length > 0 && (
                        <>
                          <Separator />
                          <div>
                            <h4 className="font-semibold mb-2 flex items-center gap-2">
                              <Zap className="w-4 h-4 text-primary" />
                              Player Spotlights
                            </h4>
                            <div className="grid sm:grid-cols-2 gap-2">
                              {currentSummary.player_spotlights.map((p: any, i: number) => (
                                <div key={i} className="p-2 rounded bg-muted/50 text-sm">
                                  <span className="font-medium">{p.name}:</span> {p.highlight}
                                </div>
                              ))}
                            </div>
                          </div>
                        </>
                      )}

                      {/* Recommendations */}
                      {currentSummary.recommendations?.length > 0 && (
                        <>
                          <Separator />
                          <div>
                            <h4 className="font-semibold mb-2 flex items-center gap-2">
                              <Target className="w-4 h-4 text-primary" />
                              Recommendations
                            </h4>
                            <div className="space-y-2">
                              {currentSummary.recommendations.map((r: any, i: number) => (
                                <div key={i} className="flex items-start gap-2 text-sm">
                                  <Badge variant="outline" className="text-[10px] shrink-0">
                                    {r.type}
                                  </Badge>
                                  <span>{r.title || r.skill}: {r.reason}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  ) : (
                    <div className="text-center py-12 text-muted-foreground">
                      <FileText className="w-16 h-16 mx-auto mb-4 opacity-30" />
                      <p>Generate or select a summary to view</p>
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Practice Plans Tab */}
          <TabsContent value="practice" className="space-y-4">
            {drillSuggestions ? (
              <div className="grid lg:grid-cols-2 gap-4">
                {/* Practice Plan */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <Calendar className="w-5 h-5 text-primary" />
                      Suggested Practice Plan
                    </CardTitle>
                    <CardDescription>
                      {drillSuggestions.practicePlan?.totalDuration || 45} minute session
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div>
                      <h4 className="font-semibold text-sm mb-1">Focus Areas</h4>
                      <div className="flex flex-wrap gap-1">
                        {drillSuggestions.focusAreas?.map((area, i) => (
                          <Badge key={i} variant="secondary" className="capitalize">
                            {area}
                          </Badge>
                        ))}
                      </div>
                    </div>

                    <Separator />

                    <div>
                      <h4 className="font-semibold text-sm mb-2">Warmup</h4>
                      <p className="text-sm text-muted-foreground">
                        {drillSuggestions.practicePlan?.warmup || 'Dynamic stretching and light jogging'}
                      </p>
                    </div>

                    <div>
                      <h4 className="font-semibold text-sm mb-2">Main Drills</h4>
                      <div className="space-y-2">
                        {drillSuggestions.practicePlan?.mainDrills?.map((drill, i) => (
                          <div key={i} className="p-2 rounded bg-muted/50">
                            <div className="flex items-center justify-between">
                              <span className="font-medium text-sm">{drill.name}</span>
                              <Badge variant="outline" className="text-[10px]">
                                {drill.duration} min
                              </Badge>
                            </div>
                            <p className="text-xs text-muted-foreground mt-1">
                              {drill.instructions}
                            </p>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div>
                      <h4 className="font-semibold text-sm mb-2">Cooldown</h4>
                      <p className="text-sm text-muted-foreground">
                        {drillSuggestions.practicePlan?.cooldown || 'Static stretching and team huddle'}
                      </p>
                    </div>
                  </CardContent>
                </Card>

                {/* Web Resources */}
                <Card>
                  <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                      <ExternalLink className="w-5 h-5 text-primary" />
                      Training Videos
                    </CardTitle>
                    <CardDescription>
                      Recommended from Next Level Flag Football
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <div className="space-y-3">
                      {drillSuggestions.webResources?.map((resource, i) => (
                        <a
                          key={i}
                          href={resource.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block p-3 rounded-lg border hover:border-primary hover:bg-primary/5 transition-colors"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="font-medium text-sm">{resource.title}</p>
                              <p className="text-xs text-muted-foreground mt-1">
                                {resource.description}
                              </p>
                              <Badge variant="secondary" className="mt-2 text-[10px]">
                                {resource.skillFocus}
                              </Badge>
                            </div>
                            <ExternalLink className="w-4 h-4 shrink-0 text-muted-foreground" />
                          </div>
                        </a>
                      )) || (
                        <p className="text-sm text-muted-foreground text-center py-4">
                          No web resources suggested yet
                        </p>
                      )}
                    </div>

                    {drillSuggestions.coachingNotes?.length > 0 && (
                      <>
                        <Separator className="my-4" />
                        <div>
                          <h4 className="font-semibold text-sm mb-2">Coaching Notes</h4>
                          <ul className="space-y-1 text-sm text-muted-foreground">
                            {drillSuggestions.coachingNotes.map((note, i) => (
                              <li key={i}>• {note}</li>
                            ))}
                          </ul>
                        </div>
                      </>
                    )}
                  </CardContent>
                </Card>
              </div>
            ) : (
              <Card>
                <CardContent className="py-12 text-center">
                  <Target className="w-16 h-16 mx-auto text-muted-foreground/30 mb-4" />
                  <h3 className="text-lg font-semibold mb-2">No Practice Plan Yet</h3>
                  <p className="text-muted-foreground mb-4">
                    Click "Get Practice Suggestions" to generate an AI-powered practice plan
                    based on your team's skill gaps
                  </p>
                  <Button 
                    onClick={handleGetDrillSuggestions}
                    disabled={suggestDrills.isPending}
                    className="gap-2"
                  >
                    {suggestDrills.isPending ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Sparkles className="w-4 h-4" />
                    )}
                    Generate Practice Plan
                  </Button>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* Drill Library Tab */}
          <TabsContent value="drills" className="space-y-4">
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {drills?.map(drill => (
                <Card key={drill.id} className="hover:border-primary/50 transition-colors">
                  <CardHeader className="pb-2">
                    <div className="flex items-center justify-between">
                      <Badge variant="secondary" className="capitalize">
                        {drill.category}
                      </Badge>
                      <Badge variant="outline" className="text-[10px]">
                        {drill.duration_minutes} min
                      </Badge>
                    </div>
                    <CardTitle className="text-base mt-2">{drill.title}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm text-muted-foreground mb-3">
                      {drill.description}
                    </p>
                    <div className="flex flex-wrap gap-1">
                      {drill.skill_focus?.map((skill: string, i: number) => (
                        <Badge key={i} variant="outline" className="text-[10px] capitalize">
                          {skill}
                        </Badge>
                      ))}
                    </div>
                    {drill.video_url && (
                      <a
                        href={drill.video_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-3 flex items-center gap-1 text-xs text-primary hover:underline"
                      >
                        <Play className="w-3 h-3" />
                        Watch Video
                      </a>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
