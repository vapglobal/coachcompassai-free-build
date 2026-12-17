import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { LeagueRulesBrowser } from '@/components/leagues/LeagueRulesBrowser';
import { useContentVisibility } from '@/hooks/useContentVisibility';
import { MARIN_HEAT_SLUG } from '@/lib/contentVisibility/registry';
import { Header } from '@/components/Header';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import {
  Search,
  BookOpen,
  Shield,
  Users,
  Trophy,
  Clock,
  AlertTriangle,
  FileText,
  Download,
  ExternalLink,
} from 'lucide-react';
import {
  ALL_RULE_SECTIONS,
  DEFENSIVE_PENALTIES,
  OFFENSIVE_PENALTIES,
  FIELD_FACTS,
  SCORING,
  searchRules,
  searchPenalties,
  type RuleItem,
  type Penalty,
} from '@/data/rulesReference';

const iconMap: Record<string, React.ReactNode> = {
  BookOpen: <BookOpen className="h-5 w-5" />,
  Shield: <Shield className="h-5 w-5" />,
  Users: <Users className="h-5 w-5" />,
  Trophy: <Trophy className="h-5 w-5" />,
  Clock: <Clock className="h-5 w-5" />,
};

export default function Rules() {
  const [searchQuery, setSearchQuery] = useState('');
  const [params] = useSearchParams();
  // An admin can hide the built-in Marin Heat quick reference (tabs and PDF); the league library stays.
  const { isVisible } = useContentVisibility();
  const marinShown = isVisible('league_rules', MARIN_HEAT_SLUG);
  // League library is the default view; Marin Heat quick reference keeps its own tabs.
  const [pickedTab, setActiveTab] = useState(params.get('view') === 'marin' ? 'overview' : 'library');
  const activeTab = marinShown ? pickedTab : 'library';

  const searchResults = searchQuery.length > 1 ? searchRules(searchQuery) : [];
  const penaltyResults = searchQuery.length > 1 ? searchPenalties(searchQuery) : [];
  const hasResults = searchResults.length > 0 || penaltyResults.length > 0;

  const renderPenaltyCard = (penalty: Penalty, index: number) => (
    <div
      key={penalty.id}
      className={`flex items-center justify-between p-4 rounded-lg border ${
        penalty.team === 'defense'
          ? 'border-blue-500/30 bg-blue-500/5'
          : 'border-destructive/30 bg-destructive/5'
      }`}
    >
      <div className="flex-1">
        <p className="font-semibold">{penalty.name}</p>
        <div className="flex items-center gap-2 mt-1">
          {penalty.additionalEffect && (
            <span className="text-sm text-muted-foreground">{penalty.additionalEffect}</span>
          )}
          {penalty.isSpotFoul && (
            <Badge variant="outline" className="text-xs">Spot Foul</Badge>
          )}
        </div>
      </div>
      <Badge
        variant={penalty.team === 'defense' ? 'default' : 'destructive'}
        className="text-lg px-3 py-1"
      >
        {penalty.team === 'defense' ? '+' : '-'}{penalty.yards} yds
      </Badge>
    </div>
  );

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main className="container mx-auto px-4 py-6 max-w-6xl">
        {/* Page Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Rules Reference</h1>
            <p className="text-muted-foreground mt-1">
              {activeTab === 'library'
                ? 'Youth league rulebooks: search the rules, open the PDF, follow the source'
                : 'Marin Heat Girls On Fire - 5v5 Flag Football (quick reference)'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {marinShown && (
              <a href="/docs/MARIN_HEAT_GIRLS_ON_FIRE_RULEBOOK.pdf" target="_blank" rel="noopener noreferrer">
                <Button className="h-[44px] gap-2">
                  <FileText className="h-4 w-4" />
                  League rulebook (PDF)
                  <ExternalLink className="h-3 w-3" />
                </Button>
              </a>
            )}
            <a href="https://nflflag.com/rules" target="_blank" rel="noopener noreferrer">
              <Button variant="outline" className="h-[44px] gap-2">
                NFL FLAG rules (reference)
                <ExternalLink className="h-3 w-3" />
              </Button>
            </a>
          </div>
        </div>

        {/* Search (quick reference tabs) */}
        {activeTab !== 'library' && (
        <Card className="mb-6">
          <CardContent className="pt-6">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-5 w-5 text-muted-foreground" />
              <Input
                placeholder="Search rules, penalties, definitions..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 text-lg h-12"
              />
            </div>

            {/* Search Results */}
            {searchQuery.length > 1 && (
              <div className="mt-4 pt-4 border-t">
                {hasResults ? (
                  <div className="space-y-4">
                    <p className="text-sm font-medium">
                      Found {searchResults.length + penaltyResults.length} results for "{searchQuery}"
                    </p>
                    <div className="grid gap-3 md:grid-cols-2">
                      {searchResults.map((item) => (
                        <div key={item.id} className="bg-muted/50 rounded-lg p-4">
                          <p className="font-semibold">{item.term}</p>
                          <p className="text-sm text-muted-foreground mt-1">{item.definition}</p>
                          {item.tags && (
                            <div className="flex gap-1 mt-2">
                              {item.tags.map(tag => (
                                <Badge key={tag} variant="outline" className="text-xs">{tag}</Badge>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                      {penaltyResults.map(renderPenaltyCard)}
                    </div>
                  </div>
                ) : (
                  <p className="text-muted-foreground">No results found for "{searchQuery}"</p>
                )}
              </div>
            )}
          </CardContent>
        </Card>
        )}

        {/* Main Content Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="mb-6 grid h-auto w-full grid-cols-2 gap-1 sm:grid-cols-5">
            <TabsTrigger value="library" className="min-h-[44px]" data-testid="tab-library">League library</TabsTrigger>
            {marinShown && <TabsTrigger value="overview" className="min-h-[44px]">Overview</TabsTrigger>}
            {marinShown && <TabsTrigger value="rules" className="min-h-[44px]">Full Rules</TabsTrigger>}
            {marinShown && <TabsTrigger value="penalties" className="min-h-[44px]">Penalties</TabsTrigger>}
            {marinShown && <TabsTrigger value="field" className="min-h-[44px]">Field & Scoring</TabsTrigger>}
          </TabsList>

          <TabsContent value="library" className="space-y-6">
            <LeagueRulesBrowser />
          </TabsContent>

          {/* Overview Tab */}
          <TabsContent value="overview" className="space-y-6">
            {/* Quick Stats Grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <Card className="bg-primary/10 border-primary/20">
                <CardContent className="pt-6 text-center">
                  <p className="text-4xl font-bold text-primary">{FIELD_FACTS.playersOnField}</p>
                  <p className="text-sm text-muted-foreground">Players per side</p>
                </CardContent>
              </Card>
              <Card className="bg-muted">
                <CardContent className="pt-6 text-center">
                  <p className="text-4xl font-bold">{FIELD_FACTS.passClock}s</p>
                  <p className="text-sm text-muted-foreground">Pass clock</p>
                </CardContent>
              </Card>
              <Card className="bg-destructive/10 border-destructive/20">
                <CardContent className="pt-6 text-center">
                  <p className="text-4xl font-bold text-destructive">{FIELD_FACTS.rushLine}</p>
                  <p className="text-sm text-muted-foreground">Yards to rush</p>
                </CardContent>
              </Card>
              <Card className="bg-amber-500/10 border-amber-500/20">
                <CardContent className="pt-6 text-center">
                  <p className="text-4xl font-bold text-amber-500">{FIELD_FACTS.noRunZone}</p>
                  <p className="text-sm text-muted-foreground">No-run zone yards</p>
                </CardContent>
              </Card>
            </div>

            {/* Critical Rules Cards */}
            <div className="grid md:grid-cols-2 gap-4">
              <Card className="border-destructive/30">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-destructive">
                    <AlertTriangle className="h-5 w-5" />
                    QB Cannot Run Directly
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-muted-foreground">
                    The quarterback cannot directly run with the ball across the line of scrimmage. 
                    Must handoff first, then can receive a handoff back or catch a pass.
                  </p>
                </CardContent>
              </Card>

              <Card className="border-amber-500/30">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-amber-500">
                    <AlertTriangle className="h-5 w-5" />
                    No-Run Zone
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-muted-foreground">
                    Within 5 yards of the end zone, teams MUST pass. No runs allowed. 
                    This means 1-point PAT attempts are pass-only.
                  </p>
                </CardContent>
              </Card>

              <Card className="border-blue-500/30">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-blue-500">
                    <Shield className="h-5 w-5" />
                    Blitzer Rules
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-muted-foreground">
                    Must be 7+ yards from LOS, raise hand to declare. Only ONE blitz allowed per possession.
                    Rush must be immediate and straight to QB position.
                  </p>
                </CardContent>
              </Card>

              <Card className="border-green-500/30">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-green-500">
                    <Trophy className="h-5 w-5" />
                    Interceptions
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <p className="text-muted-foreground">
                    Interceptions are RETURNABLE! This is the only change of possession that doesn't 
                    start at the 5-yard line. Defense can score on PAT returns (2 pts).
                  </p>
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Full Rules Tab */}
          <TabsContent value="rules" className="space-y-6">
            <Accordion type="multiple" className="space-y-4">
              {ALL_RULE_SECTIONS.map((section) => (
                <AccordionItem key={section.id} value={section.id} className="border rounded-lg px-4">
                  <AccordionTrigger className="hover:no-underline">
                    <div className="flex items-center gap-3">
                      <div className="p-2 rounded-lg bg-primary/10 text-primary">
                        {iconMap[section.icon]}
                      </div>
                      <span className="font-semibold text-lg">{section.title}</span>
                      <Badge variant="secondary">{section.items.length}</Badge>
                    </div>
                  </AccordionTrigger>
                  <AccordionContent>
                    <div className="grid gap-3 py-4">
                      {section.items.map((item) => (
                        <div key={item.id} className="bg-muted/50 rounded-lg p-4">
                          <div className="flex items-start justify-between gap-4">
                            <div>
                              <p className="font-semibold">{item.term}</p>
                              <p className="text-sm text-muted-foreground mt-1">{item.definition}</p>
                            </div>
                            {item.tags && (
                              <div className="flex gap-1 flex-wrap justify-end">
                                {item.tags.slice(0, 2).map(tag => (
                                  <Badge key={tag} variant="outline" className="text-xs">{tag}</Badge>
                                ))}
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </TabsContent>

          {/* Penalties Tab */}
          <TabsContent value="penalties" className="space-y-6">
            <div className="grid md:grid-cols-2 gap-6">
              {/* Defensive Penalties */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-blue-500">
                    <Shield className="h-5 w-5" />
                    Defensive Penalties
                    <Badge variant="secondary">{DEFENSIVE_PENALTIES.length}</Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {DEFENSIVE_PENALTIES.map((penalty, index) => renderPenaltyCard(penalty, index))}
                </CardContent>
              </Card>

              {/* Offensive Penalties */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-destructive">
                    <AlertTriangle className="h-5 w-5" />
                    Offensive Penalties
                    <Badge variant="secondary">{OFFENSIVE_PENALTIES.length}</Badge>
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {OFFENSIVE_PENALTIES.map((penalty, index) => renderPenaltyCard(penalty, index))}
                </CardContent>
              </Card>
            </div>
          </TabsContent>

          {/* Field & Scoring Tab */}
          <TabsContent value="field" className="space-y-6">
            <div className="grid md:grid-cols-2 gap-6">
              {/* Field Dimensions */}
              <Card>
                <CardHeader>
                  <CardTitle>Field Dimensions</CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="aspect-[25/70] bg-emerald-800 rounded-lg relative overflow-hidden max-h-[300px] mx-auto">
                    {/* Simple field diagram */}
                    <div className="absolute inset-x-0 top-0 h-[14.3%] bg-red-800/40 flex items-center justify-center">
                      <span className="text-white/60 text-xs font-bold">END ZONE (10 yds)</span>
                    </div>
                    <div className="absolute inset-x-0 bottom-0 h-[14.3%] bg-red-800/40 flex items-center justify-center">
                      <span className="text-white/60 text-xs font-bold">END ZONE (10 yds)</span>
                    </div>
                    <div className="absolute inset-x-0 top-[14.3%] h-[10%] bg-amber-500/20 flex items-center justify-center">
                      <span className="text-amber-200/60 text-xs">No-Run Zone</span>
                    </div>
                    <div className="absolute inset-x-0 bottom-[14.3%] h-[10%] bg-amber-500/20 flex items-center justify-center">
                      <span className="text-amber-200/60 text-xs">No-Run Zone</span>
                    </div>
                    <div className="absolute inset-x-0 top-1/2 -translate-y-1/2 border-t-2 border-white/50" />
                    <span className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 text-white/60 text-xs font-bold bg-emerald-800/80 px-2">MIDFIELD</span>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="text-center p-3 bg-muted rounded-lg">
                      <p className="text-2xl font-bold">{FIELD_FACTS.fieldWidth}</p>
                      <p className="text-sm text-muted-foreground">Width (yards)</p>
                    </div>
                    <div className="text-center p-3 bg-muted rounded-lg">
                      <p className="text-2xl font-bold">{FIELD_FACTS.fieldLength}</p>
                      <p className="text-sm text-muted-foreground">Total Length (yards)</p>
                    </div>
                  </div>
                </CardContent>
              </Card>

              {/* Scoring */}
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Trophy className="h-5 w-5 text-amber-500" />
                    Scoring
                  </CardTitle>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="flex items-center justify-between p-4 bg-amber-500/10 rounded-lg border border-amber-500/30">
                    <span className="font-semibold">Touchdown</span>
                    <Badge className="bg-amber-500 text-lg px-4">{SCORING.touchdown} pts</Badge>
                  </div>
                  <div className="flex items-center justify-between p-4 bg-muted rounded-lg">
                    <div>
                      <span className="font-semibold">PAT - 1 Point</span>
                      <p className="text-sm text-muted-foreground">From 5-yard line (pass only)</p>
                    </div>
                    <Badge variant="secondary" className="text-lg px-4">1 pt</Badge>
                  </div>
                  <div className="flex items-center justify-between p-4 bg-muted rounded-lg">
                    <div>
                      <span className="font-semibold">PAT - 2 Points</span>
                      <p className="text-sm text-muted-foreground">From 10-yard line (run/pass)</p>
                    </div>
                    <Badge variant="secondary" className="text-lg px-4">2 pts</Badge>
                  </div>
                  <div className="flex items-center justify-between p-4 bg-blue-500/10 rounded-lg border border-blue-500/30">
                    <span className="font-semibold">Safety</span>
                    <Badge className="bg-blue-500 text-lg px-4">2 pts</Badge>
                  </div>
                  <div className="flex items-center justify-between p-4 bg-green-500/10 rounded-lg border border-green-500/30">
                    <div>
                      <span className="font-semibold">Defense Return on PAT</span>
                      <p className="text-sm text-muted-foreground">Interception returned</p>
                    </div>
                    <Badge className="bg-green-500 text-lg px-4">2 pts</Badge>
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* Game Clock */}
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Clock className="h-5 w-5" />
                  Game Timing
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="text-center p-4 bg-muted rounded-lg">
                    <p className="text-3xl font-bold">{FIELD_FACTS.halfLength}</p>
                    <p className="text-sm text-muted-foreground">Minutes per half</p>
                  </div>
                  <div className="text-center p-4 bg-muted rounded-lg">
                    <p className="text-3xl font-bold">{FIELD_FACTS.halftime}</p>
                    <p className="text-sm text-muted-foreground">Halftime (min)</p>
                  </div>
                  <div className="text-center p-4 bg-amber-500/10 rounded-lg border border-amber-500/30">
                    <p className="text-3xl font-bold text-amber-500">{FIELD_FACTS.playClock}</p>
                    <p className="text-sm text-muted-foreground">Play clock (sec)</p>
                  </div>
                  <div className="text-center p-4 bg-destructive/10 rounded-lg border border-destructive/30">
                    <p className="text-3xl font-bold text-destructive">{FIELD_FACTS.passClock}</p>
                    <p className="text-sm text-muted-foreground">Pass clock (sec)</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
