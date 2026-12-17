import { useState, useMemo, useEffect, useCallback } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { usePlayers } from '@/hooks/usePlayers';
import { useLineupProfiles } from '@/hooks/useLineupProfiles';
import { useMultiGameLineup, FullWeekendLineup } from '@/hooks/useMultiGameLineup';
import { usePlayerGameStatus } from '@/hooks/usePlayerGameStatus';
import { useSavedLineups, SavedLineup } from '@/hooks/useSavedLineups';
import { Header } from '@/components/Header';
import { RuleReminders } from '@/components/leagues/RuleReminders';
import { HalfLineupCard } from '@/components/lineup/HalfLineupCard';
import { PlayerAvailabilityPanel } from '@/components/gameday/PlayerAvailabilityPanel';
import { DepthChartPanel } from '@/components/gameday/DepthChartPanel';
import { SmartDepthChartEditor } from '@/components/lineup/SmartDepthChartEditor';
import { PrintableLineup } from '@/components/gameday/PrintableLineup';
import { SaveLineupDialog } from '@/components/lineup/SaveLineupDialog';
import { LoadLineupDialog } from '@/components/lineup/LoadLineupDialog';
import { ExportShareToolbar } from '@/components/ExportShareToolbar';
import { OCRLineupUpload } from '@/components/lineup/OCRLineupUpload';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Users, CalendarDays, Zap, RefreshCw, Check, Layers, Printer, Save, FolderOpen, Settings2, FileText, Radio } from 'lucide-react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { format } from 'date-fns';
import { toast } from 'sonner';
import { exportLineupCSV, exportLineupPDF, formatLineupAsText, ExportFullWeekendLineup } from '@/lib/exports';
import { PlayerHealthStatus } from '@/types/whiteboard';
import { LiveGamePanel } from '@/components/gameplay/LiveGamePanel';
import { useCurrentTeam } from '@/hooks/useTeams';
import { markGameDayOpened } from '@/lib/setupChecklist';

type GameDayTab = 'live' | 'lineup' | 'depth' | 'editor';

export default function GameDay() {
  const { isCoach, isLoading: authLoading } = useAuth();
  const { players, availablePlayers, isLoading } = usePlayers();
  const { currentTeam } = useCurrentTeam();
  // Opening Game Day with players on the team is the last step of new-coach setup (and stops the setup clock).
  useEffect(() => {
    if (!isLoading && players.length > 0) markGameDayOpened(currentTeam?.id, players.length);
  }, [isLoading, players.length, currentTeam?.id]);
  const { profiles, defaultProfile } = useLineupProfiles();
  const { data: statusData = [] } = usePlayerGameStatus();
  
  const [gameDate, setGameDate] = useState<Date>(new Date());
  const [game1ProfileId, setGame1ProfileId] = useState<string | null>(null);
  const [game2ProfileId, setGame2ProfileId] = useState<string | null>(null);
  const [searchParams, setSearchParams] = useSearchParams();
  // Game Day opens on Live (Start Game). ?tab=lineup, depth or editor opens that tab instead.
  const [activeTab, setActiveTab] = useState<GameDayTab>(() => {
    const t = searchParams.get('tab');
    return t === 'lineup' || t === 'depth' || t === 'editor' ? t : 'live';
  });
  /** The plan in the address was started or applied: drop it, so a reload does not apply it again. */
  const clearPlanParams = useCallback(() => {
    setSearchParams((cur) => {
      const next = new URLSearchParams(cur);
      next.delete('plan');
      next.delete('start');
      return next;
    }, { replace: true });
  }, [setSearchParams]);
  const [showSaveDialog, setShowSaveDialog] = useState(false);
  const [showLoadDialog, setShowLoadDialog] = useState(false);
  const [currentLineupId, setCurrentLineupId] = useState<string | null>(null);
  const [lineupBlankMode, setLineupBlankMode] = useState(false);

  const gameDateStr = format(gameDate, 'yyyy-MM-dd');
  const { savedLineups, isLoading: lineupsLoading, saveLineup, updateLineup, deleteLineup } = useSavedLineups();

  // Filter out sick/injured players from available roster
  const healthyPlayers = useMemo(() => {
    return availablePlayers.filter(p => {
      const status = statusData.find(s => s.playerId === p.id);
      return !status || status.status === 'healthy' || status.status === 'limited';
    });
  }, [availablePlayers, statusData]);

  const { lineup, generateAllLineups, setLineupDirectly } = useMultiGameLineup(healthyPlayers);

  const game1Profile = profiles.find(p => p.id === game1ProfileId) || defaultProfile;
  const game2Profile = profiles.find(p => p.id === game2ProfileId) || defaultProfile;

  // Rename strategy labels (remove "Fair")
  const getStrategyDisplayName = (name: string) => {
    return name.replace(/fair\s*/i, '').replace('Rotation', 'Balanced Rotation');
  };

  const handleGenerateBoth = () => {
    if (healthyPlayers.length < 6) {
      toast.error('Need at least 6 healthy/available players');
      return;
    }
    
    try {
      generateAllLineups(game1Profile, game2Profile);
      setCurrentLineupId(null); // New generated lineup, not saved yet
      toast.success('All 4 half-lineups generated!');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to generate lineups');
    }
  };

  const handleSaveLineup = async (name: string, notes?: string) => {
    if (!lineup) return;
    
    if (currentLineupId) {
      // Update existing
      await updateLineup.mutateAsync({
        id: currentLineupId,
        name,
        lineup: lineup,
        game1ProfileId: game1ProfileId,
        game2ProfileId: game2ProfileId,
        notes,
      });
    } else {
      // Create new
      const result = await saveLineup.mutateAsync({
        name,
        lineup,
        gameDate: gameDateStr,
        game1ProfileId,
        game2ProfileId,
        notes,
      });
      setCurrentLineupId(result.id);
    }
  };

  const handleLoadLineup = (saved: SavedLineup) => {
    setLineupDirectly(saved.lineup_data);
    setCurrentLineupId(saved.id);
    if (saved.game1_profile_id) setGame1ProfileId(saved.game1_profile_id);
    if (saved.game2_profile_id) setGame2ProfileId(saved.game2_profile_id);
    toast.success(`Loaded "${saved.name}"`);
  };

  const handleDeleteLineup = async (id: string) => {
    await deleteLineup.mutateAsync(id);
    if (currentLineupId === id) {
      setCurrentLineupId(null);
    }
  };

  if (authLoading || isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!isCoach) {
    return <Navigate to="/" replace />;
  }

  const outCount = players.filter(p => {
    const status = statusData.find(s => s.playerId === p.id);
    return status?.status === 'sick' || status?.status === 'injured';
  }).length;

  const totalPlayers = players.length;

  return (
    <div className="min-h-screen bg-background overflow-x-clip">
      <Header />
      
      <main className="container min-w-0 py-3 space-y-3">
        {/* Live comes first: Start Game, then the play on the board. Lineups, depth chart and the editor are one tap away. */}
        <h1 className="sr-only">Game Day</h1>
        <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as GameDayTab)}>
          <TabsList className="grid h-auto w-full grid-cols-4">
            <TabsTrigger value="live" className="min-h-11 gap-1.5" data-testid="gameday-tab-live">
              <Radio className="w-3.5 h-3.5" />
              Live
            </TabsTrigger>
            <TabsTrigger value="lineup" className="min-h-11 gap-1.5" data-testid="gameday-tab-lineup">
              <Users className="w-3.5 h-3.5" />
              Lineups
            </TabsTrigger>
            <TabsTrigger value="depth" className="min-h-11 gap-1.5">
              <Layers className="w-3.5 h-3.5" />
              Depth
            </TabsTrigger>
            <TabsTrigger value="editor" className="min-h-11 gap-1.5">
              <Settings2 className="w-3.5 h-3.5" />
              Edit
            </TabsTrigger>
          </TabsList>

          <TabsContent value="live" className="mt-3">
            <LiveGamePanel
              planId={searchParams.get('plan')}
              autoStart={searchParams.get('start') === '1'}
              onPlanApplied={clearPlanParams}
            />
          </TabsContent>

          <TabsContent value="lineup" className="mt-4 space-y-4">
            {/* Lineup prep: the date, who is available, league rules and the strategy for each game */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold flex items-center gap-2">
                  <CalendarDays className="w-5 h-5 text-primary" />
                  Game Day lineups
                </h2>
                <p className="text-sm text-muted-foreground">
                  {format(gameDate, 'EEEE, MMMM d')}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline" className="px-2 py-1 text-xs font-bold">
                  <Users className="w-3 h-3 mr-1" />
                  {healthyPlayers.length}/{totalPlayers} Available
                </Badge>
                {outCount > 0 && (
                  <Badge variant="destructive" className="px-2 py-1 text-xs">
                    {outCount} Out
                  </Badge>
                )}

                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" size="sm" className="gap-1.5 h-8">
                      <CalendarDays className="w-3.5 h-3.5" />
                      {format(gameDate, 'MMM d')}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="end">
                    <Calendar
                      mode="single"
                      selected={gameDate}
                      onSelect={(date) => date && setGameDate(date)}
                    />
                  </PopoverContent>
                </Popover>
              </div>
            </div>

            {/* League rules for game day: game length, mercy rule, timeouts, players on the field */}
            <RuleReminders context={{ surface: 'gameday', limit: 4 }} />

            {/* Quick Status Panel */}
            <PlayerAvailabilityPanel 
              players={players} 
              onAvailabilityChange={() => {
                // Regenerate if lineup exists
                if (lineup) {
                  handleGenerateBoth();
                }
              }}
            />

            {/* Strategy & Generate */}
            <Card>
              <CardContent className="pt-4">
                <div className="grid sm:grid-cols-2 gap-3 mb-3">
                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">Game 1 Strategy</label>
                    <Select value={game1ProfileId || defaultProfile?.id || ''} onValueChange={setGame1ProfileId}>
                      <SelectTrigger className="h-9">
                        <SelectValue placeholder="Select..." />
                      </SelectTrigger>
                      <SelectContent>
                        {profiles.map(p => (
                          <SelectItem key={p.id} value={p.id}>
                            {getStrategyDisplayName(p.name)} {p.is_default && '✓'}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-1.5">
                    <label className="text-xs font-medium">Game 2 Strategy</label>
                    <Select value={game2ProfileId || defaultProfile?.id || ''} onValueChange={setGame2ProfileId}>
                      <SelectTrigger className="h-9">
                        <SelectValue placeholder="Select..." />
                      </SelectTrigger>
                      <SelectContent>
                        {profiles.map(p => (
                          <SelectItem key={p.id} value={p.id}>
                            {getStrategyDisplayName(p.name)} {p.is_default && '✓'}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button 
                    onClick={handleGenerateBoth} 
                    className="flex-1 gap-2"
                    disabled={healthyPlayers.length < 6}
                  >
                    <RefreshCw className="w-4 h-4" />
                    Generate All Lineups
                  </Button>

                  <Button 
                    variant="outline"
                    onClick={() => setShowLoadDialog(true)}
                    className="gap-1.5"
                  >
                    <FolderOpen className="w-4 h-4" />
                    <span className="hidden sm:inline">Load</span>
                  </Button>
                  <OCRLineupUpload />
                </div>
              </CardContent>
            </Card>

            {lineup ? (
              <div className="space-y-4">
                {/* Blank toggle for lineups */}
                <div className="flex items-center gap-2 print:hidden">
                  <Button
                    variant={lineupBlankMode ? "default" : "outline"}
                    size="sm"
                    onClick={() => setLineupBlankMode(!lineupBlankMode)}
                    className="gap-1.5 h-7 text-xs"
                  >
                    <FileText className="w-3 h-3" />
                    {lineupBlankMode ? 'Blank Template' : 'Filled'}
                  </Button>
                </div>

                {/* Game 1 */}
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <Badge variant="default" className="text-sm px-2 py-0.5">Game 1</Badge>
                    {game1Profile && (
                      <Badge variant="outline" className="text-xs">{getStrategyDisplayName(game1Profile.name)}</Badge>
                    )}
                  </div>
                  <div className="grid md:grid-cols-2 gap-3">
                    <HalfLineupCard title="1st Half" halfLineup={lineup.game1Half1} isBlank={lineupBlankMode} />
                    <HalfLineupCard title="2nd Half" halfLineup={lineup.game1Half2} isBlank={lineupBlankMode} />
                  </div>
                </div>

                {/* Game 2 */}
                <div>
                  <div className="flex items-center gap-2 mb-2">
                    <Badge variant="secondary" className="text-sm px-2 py-0.5">Game 2</Badge>
                    {game2Profile && (
                      <Badge variant="outline" className="text-xs">{getStrategyDisplayName(game2Profile.name)}</Badge>
                    )}
                  </div>
                  <div className="grid md:grid-cols-2 gap-3">
                    <HalfLineupCard title="1st Half" halfLineup={lineup.game2Half1} isBlank={lineupBlankMode} />
                    <HalfLineupCard title="2nd Half" halfLineup={lineup.game2Half2} isBlank={lineupBlankMode} />
                  </div>
                </div>

                {/* Save & Export Actions */}
                <div className="flex flex-col sm:flex-row items-center justify-between gap-3 p-3 bg-muted/50 rounded-lg print:hidden">
                  <div className="flex items-center gap-2">
                    <div className="flex items-center gap-2 text-xs text-muted-foreground">
                      <Check className="w-3.5 h-3.5 text-success" />
                      Ready for {format(gameDate, 'EEEE')}
                    </div>
                    {currentLineupId && (
                      <Badge variant="outline" className="text-xs">Saved</Badge>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setShowSaveDialog(true)}
                      className="gap-1.5"
                    >
                      <Save className="w-3.5 h-3.5" />
                      {currentLineupId ? 'Update' : 'Save'}
                    </Button>
                    <PrintableLineup lineup={lineup} gameDate={gameDate} />
                    <ExportShareToolbar
                      title={`Lineups - ${format(gameDate, 'MMM d')}`}
                      onExportCSV={() => exportLineupCSV(lineup as unknown as ExportFullWeekendLineup, gameDate)}
                      onExportPDF={() => exportLineupPDF(lineup as unknown as ExportFullWeekendLineup, gameDate)}
                      shareText={formatLineupAsText(lineup as unknown as ExportFullWeekendLineup, gameDate)}
                    />
                  </div>
                </div>
              </div>
            ) : (
              <Card>
                <CardContent className="py-8 text-center">
                  <CalendarDays className="w-10 h-10 mx-auto text-muted-foreground mb-3" />
                  <p className="text-muted-foreground">
                    Select strategies and generate lineups
                  </p>
                </CardContent>
              </Card>
            )}
          </TabsContent>

          <TabsContent value="depth" className="mt-4">
            <DepthChartPanel 
              players={healthyPlayers} 
              title="Current Depth Chart" 
            />
          </TabsContent>

          <TabsContent value="editor" className="mt-4">
            <SmartDepthChartEditor
              players={healthyPlayers}
              onSave={(offense, defense) => {
                toast.success('Depth chart saved - regenerate lineups to apply');
              }}
            />
          </TabsContent>
        </Tabs>
      </main>

      {/* Dialogs */}
      <SaveLineupDialog
        open={showSaveDialog}
        onOpenChange={setShowSaveDialog}
        gameDate={gameDate}
        onSave={handleSaveLineup}
        isEditing={!!currentLineupId}
      />

      <LoadLineupDialog
        open={showLoadDialog}
        onOpenChange={setShowLoadDialog}
        savedLineups={savedLineups}
        isLoading={lineupsLoading}
        onLoad={handleLoadLineup}
        onDelete={handleDeleteLineup}
      />
    </div>
  );
}
