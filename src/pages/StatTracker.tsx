import { useState, useMemo, useCallback } from 'react';
import { usePlayers } from '@/hooks/usePlayers';
import { useGameStats, useGames } from '@/hooks/useGameStats';
import { useOpponentTeams } from '@/hooks/useOpponentTeams';
import { Header } from '@/components/Header';
import { StatGrid } from '@/components/stats/StatGrid';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { 
  BarChart3, 
  Users, 
  Zap, 
  Trophy,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { QuickStatKey, STAT_TO_METRIC, QUICK_STATS } from '@/types/quickStats';
import { MetricType } from '@/types';
import { toast } from 'sonner';
import { format, addDays, subDays } from 'date-fns';

export default function StatTracker() {
  const { players, availablePlayers, isLoading } = usePlayers();
  const { data: games = [] } = useGames();
  const { data: opponents = [] } = useOpponentTeams();
  
  // Game context state
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [selectedGameNum, setSelectedGameNum] = useState<'1' | '2'>('1');
  const [selectedHalf, setSelectedHalf] = useState<'1' | '2'>('1');
  const [selectedOpponent, setSelectedOpponent] = useState<string>('');
  
  const dateStr = format(selectedDate, 'yyyy-MM-dd');
  const { stats, recordStat, getStatCount } = useGameStats({ gameDate: dateStr });
  
  // Build stats map from database
  const statsMap = useMemo(() => {
    const map: Record<string, Record<QuickStatKey, number>> = {};
    
    availablePlayers.forEach(player => {
      map[player.id] = {
        td: getStatCount(player.id, 'td'),
        big_run: getStatCount(player.id, 'big_run'),
        big_catch: getStatCount(player.id, 'big_catch'),
        flag_pull: getStatCount(player.id, 'flag_pull'),
        interception: getStatCount(player.id, 'interception'),
        leadership_moment: getStatCount(player.id, 'leadership_moment'),
      };
    });
    
    return map;
  }, [availablePlayers, stats, getStatCount]);

  // Calculate totals
  const totals = useMemo(() => {
    const result: Record<QuickStatKey, number> = {
      td: 0, big_run: 0, big_catch: 0, flag_pull: 0, interception: 0, leadership_moment: 0
    };
    
    Object.values(statsMap).forEach(playerStats => {
      (Object.keys(result) as QuickStatKey[]).forEach(key => {
        result[key] += playerStats[key] || 0;
      });
    });
    
    return result;
  }, [statsMap]);

  // Find MVP
  const mvp = useMemo(() => {
    let best = availablePlayers[0];
    let bestTotal = 0;
    
    availablePlayers.forEach(player => {
      const total = Object.values(statsMap[player.id] || {}).reduce((a, b) => a + b, 0);
      if (total > bestTotal) {
        bestTotal = total;
        best = player;
      }
    });
    
    return bestTotal > 0 ? best : null;
  }, [availablePlayers, statsMap]);

  // Handle tap to record stat
  const handleTap = useCallback((playerId: string, statKey: QuickStatKey) => {
    const metricType = STAT_TO_METRIC[statKey];
    recordStat.mutate({ 
      playerId, 
      metricType,
      gameDate: dateStr,
    });
    
    // Haptic feedback
    if ('vibrate' in navigator) {
      navigator.vibrate(50);
    }
  }, [recordStat, dateStr]);

  // Navigate dates
  const goToPrevDay = () => setSelectedDate(d => subDays(d, 1));
  const goToNextDay = () => setSelectedDate(d => addDays(d, 1));
  const goToToday = () => setSelectedDate(new Date());

  // Filter players
  const filteredPlayers = useMemo(() => {
    return [...availablePlayers].sort((a, b) => a.jersey_number - b.jersey_number);
  }, [availablePlayers]);

  const { error: playersError } = usePlayers();
  
  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center flex-col gap-4">
        <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
        <p className="text-sm text-muted-foreground">Loading players...</p>
      </div>
    );
  }

  if (playersError) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center flex-col gap-4">
        <p className="text-destructive">Failed to load. Check your connection.</p>
        <Button onClick={() => window.location.reload()}>Retry</Button>
      </div>
    );
  }

  const isToday = format(selectedDate, 'yyyy-MM-dd') === format(new Date(), 'yyyy-MM-dd');

  return (
    <div className="min-h-screen bg-background">
      <Header />
      
      <main className="container py-4 space-y-4 max-w-4xl">
        {/* Header with Game Context */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-xl font-bold flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-primary" />
                Live Stats
              </h1>
            </div>
            <Badge variant="outline" className="gap-1">
              <Users className="w-3 h-3" />
              {availablePlayers.length}
            </Badge>
          </div>

          {/* Game Context Selectors */}
          <Card>
            <CardContent className="p-3 space-y-3">
              {/* Date Navigation */}
              <div className="flex items-center justify-between gap-2">
                <Button variant="ghost" size="icon" onClick={goToPrevDay}>
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                
                <Popover>
                  <PopoverTrigger asChild>
                    <Button variant="outline" size="sm" className="gap-2 flex-1 max-w-[200px]">
                      <CalendarDays className="w-4 h-4" />
                      {format(selectedDate, 'EEE, MMM d')}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="center">
                    <Calendar
                      mode="single"
                      selected={selectedDate}
                      onSelect={(d) => d && setSelectedDate(d)}
                    />
                  </PopoverContent>
                </Popover>
                
                <Button variant="ghost" size="icon" onClick={goToNextDay}>
                  <ChevronRight className="w-4 h-4" />
                </Button>
                
                {!isToday && (
                  <Button variant="outline" size="sm" onClick={goToToday}>
                    Today
                  </Button>
                )}
              </div>

              {/* Game/Half/Opponent */}
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="text-[10px] text-muted-foreground uppercase">Game</label>
                  <Select value={selectedGameNum} onValueChange={(v) => setSelectedGameNum(v as '1' | '2')}>
                    <SelectTrigger className="h-8">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1">Game 1</SelectItem>
                      <SelectItem value="2">Game 2</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                
                <div>
                  <label className="text-[10px] text-muted-foreground uppercase">Half</label>
                  <Select value={selectedHalf} onValueChange={(v) => setSelectedHalf(v as '1' | '2')}>
                    <SelectTrigger className="h-8">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1">1st Half</SelectItem>
                      <SelectItem value="2">2nd Half</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                
                <div>
                  <label className="text-[10px] text-muted-foreground uppercase">Opponent</label>
                  <Select value={selectedOpponent || "none"} onValueChange={(v) => setSelectedOpponent(v === "none" ? "" : v)}>
                    <SelectTrigger className="h-8">
                      <SelectValue placeholder="Select..." />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">-- None --</SelectItem>
                      {opponents.map(opp => (
                        <SelectItem key={opp.id} value={opp.id}>
                          {opp.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
              
              {/* Context Badge */}
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Badge variant="secondary" className="text-xs">
                  G{selectedGameNum} • H{selectedHalf}
                </Badge>
                {selectedOpponent && opponents.find(o => o.id === selectedOpponent) && (
                  <span>vs {opponents.find(o => o.id === selectedOpponent)?.name}</span>
                )}
                {!isToday && (
                  <Badge variant="outline" className="text-warning">Backfilling</Badge>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Quick Stats Summary */}
        <div className="grid grid-cols-6 gap-2">
          {(Object.keys(QUICK_STATS) as QuickStatKey[]).map((key) => (
            <Card key={key} className="text-center p-2">
              <div className="text-lg">{QUICK_STATS[key].icon}</div>
              <div className="text-xl font-black text-primary">{totals[key]}</div>
              <div className="text-[10px] text-muted-foreground">{QUICK_STATS[key].label}</div>
            </Card>
          ))}
        </div>

        {/* MVP Callout */}
        {mvp && (
          <Card className="bg-primary/10 border-primary/20">
            <CardContent className="py-3 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Trophy className="w-5 h-5 text-primary" />
                <span className="text-sm font-medium">MVP:</span>
                <span className="font-bold text-primary">#{mvp.jersey_number}</span>
                <span className="font-medium">{mvp.name}</span>
              </div>
              <Badge variant="default">
                {Object.values(statsMap[mvp.id] || {}).reduce((a, b) => a + b, 0)} plays
              </Badge>
            </CardContent>
          </Card>
        )}

        {/* Instructions */}
        <div className="flex items-center gap-2 text-xs text-muted-foreground bg-muted/50 rounded-lg p-2">
          <Zap className="w-4 h-4 text-primary" />
          <span>Tap cells to count stats. Each tap = +1. Auto-saves.</span>
        </div>

        {/* Main Grid */}
        <Card>
          <CardContent className="p-2">
            <StatGrid
              players={filteredPlayers}
              stats={statsMap}
              onTap={handleTap}
              captain={mvp}
              disabled={recordStat.isPending}
            />
          </CardContent>
        </Card>

        {/* Legend */}
        <div className="grid grid-cols-3 gap-2 text-xs">
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded border-2 border-border bg-card" />
            <span className="text-muted-foreground">No stats</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded border-2 border-success/50 bg-success/10" />
            <span className="text-muted-foreground">1-2 plays</span>
          </div>
          <div className="flex items-center gap-2">
            <div className="w-4 h-4 rounded border-2 border-primary bg-primary/20" />
            <span className="text-muted-foreground">3+ plays</span>
          </div>
        </div>
      </main>
    </div>
  );
}
