import { useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { Flame, Download, TrendingUp, TrendingDown, Minus } from 'lucide-react';
import { SKILL_ATTRIBUTES, PlayerWithAttributes } from '@/types';
import { TeamWeeklySnapshot } from '@/hooks/useTeamAnalytics';
import { format } from 'date-fns';

interface ProgressionHeatmapProps {
  snapshots: TeamWeeklySnapshot[];
  players: PlayerWithAttributes[];
}

export function ProgressionHeatmap({ snapshots, players }: ProgressionHeatmapProps) {
  const [showChange, setShowChange] = useState(false);

  const heatmapData = useMemo(() => {
    if (snapshots.length === 0) return [];

    // Get last N weeks
    const recentSnapshots = snapshots.slice(-8);
    
    return players.slice(0, 20).map(player => {
      const weeklyScores = recentSnapshots.map(snap => {
        const playerSnap = snap.playerSnapshots.find(p => p.playerId === player.id);
        return {
          week: snap.weekLabel,
          composite: playerSnap?.composite ?? null,
          change: 0,
        };
      });

      // Calculate changes
      for (let i = 1; i < weeklyScores.length; i++) {
        if (weeklyScores[i].composite !== null && weeklyScores[i - 1].composite !== null) {
          weeklyScores[i].change = (weeklyScores[i].composite ?? 0) - (weeklyScores[i - 1].composite ?? 0);
        }
      }

      // Overall trend
      const firstScore = weeklyScores.find(w => w.composite !== null)?.composite ?? 0;
      const lastScore = weeklyScores.filter(w => w.composite !== null).pop()?.composite ?? 0;
      const trend = lastScore - firstScore;

      return {
        player,
        weeklyScores,
        trend,
        latestScore: lastScore,
      };
    }).sort((a, b) => b.latestScore - a.latestScore);
  }, [snapshots, players]);

  const weeks = snapshots.slice(-8).map(s => s.weekLabel);

  const getHeatColor = (value: number | null, isChange = false) => {
    if (value === null) return 'bg-muted/20';
    
    if (isChange) {
      if (value > 3) return 'bg-green-500/80 text-white';
      if (value > 0) return 'bg-green-500/40';
      if (value < -3) return 'bg-red-500/80 text-white';
      if (value < 0) return 'bg-red-500/40';
      return 'bg-muted/50';
    }
    
    // Composite score heatmap (out of 80)
    const normalized = value / 80;
    if (normalized >= 0.75) return 'bg-primary/80 text-primary-foreground';
    if (normalized >= 0.6) return 'bg-primary/50';
    if (normalized >= 0.45) return 'bg-primary/30';
    if (normalized >= 0.3) return 'bg-muted/60';
    return 'bg-muted/30';
  };

  const exportData = () => {
    const headers = ['Jersey', 'Name', 'Trend', ...weeks];
    const rows = heatmapData.map(row => [
      row.player.jersey_number,
      `${row.player.name} ${row.player.last_name || ''}`.trim(),
      row.trend > 0 ? `+${row.trend}` : row.trend,
      ...row.weeklyScores.map(w => w.composite ?? '-'),
    ]);
    
    const csvContent = [
      headers.join(','),
      ...rows.map(r => r.join(',')),
    ].join('\n');
    
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `progression_heatmap_${format(new Date(), 'yyyy-MM-dd')}.csv`;
    link.click();
  };

  if (snapshots.length === 0) {
    return (
      <Card>
        <CardHeader className="p-3">
          <CardTitle className="text-sm flex items-center gap-2">
            <Flame className="w-4 h-4 text-primary" />
            Player Progression Heatmap
          </CardTitle>
        </CardHeader>
        <CardContent className="p-3 pt-0">
          <div className="h-48 flex items-center justify-center text-muted-foreground text-sm">
            No weekly data available yet
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="p-3 pb-2">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <Flame className="w-4 h-4 text-primary" />
            Player Progression Heatmap
          </CardTitle>
          <div className="flex gap-2">
            <Button
              variant={showChange ? 'default' : 'outline'}
              size="sm"
              className="h-8 text-xs"
              onClick={() => setShowChange(!showChange)}
            >
              {showChange ? 'Showing Changes' : 'Showing Scores'}
            </Button>
            <Button variant="outline" size="sm" onClick={exportData} className="h-8">
              <Download className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-3 pt-0">
        <ScrollArea className="w-full">
          <div className="min-w-[600px]">
            {/* Header row */}
            <div className="flex items-center gap-1 mb-2 sticky top-0 bg-card z-10">
              <div className="w-28 text-xs font-medium text-muted-foreground">Player</div>
              <div className="w-14 text-xs font-medium text-muted-foreground text-center">Trend</div>
              {weeks.map(week => (
                <div key={week} className="w-12 text-xs font-medium text-muted-foreground text-center">
                  {week}
                </div>
              ))}
            </div>

            {/* Data rows */}
            <div className="space-y-1">
              {heatmapData.map(row => (
                <div key={row.player.id} className="flex items-center gap-1">
                  <div className="w-28 flex items-center gap-1.5 truncate">
                    <span className="text-xs font-bold">#{row.player.jersey_number}</span>
                    <span className="text-xs truncate">{row.player.name}</span>
                  </div>
                  <div className="w-14 flex items-center justify-center">
                    {row.trend > 0 ? (
                      <Badge variant="outline" className="text-green-500 border-green-500/50 text-xs px-1">
                        <TrendingUp className="w-3 h-3 mr-0.5" />
                        +{row.trend}
                      </Badge>
                    ) : row.trend < 0 ? (
                      <Badge variant="outline" className="text-red-500 border-red-500/50 text-xs px-1">
                        <TrendingDown className="w-3 h-3 mr-0.5" />
                        {row.trend}
                      </Badge>
                    ) : (
                      <Badge variant="outline" className="text-muted-foreground text-xs px-1">
                        <Minus className="w-3 h-3" />
                      </Badge>
                    )}
                  </div>
                  {row.weeklyScores.map((ws, idx) => (
                    <TooltipProvider key={idx}>
                      <Tooltip>
                        <TooltipTrigger asChild>
                          <div
                            className={`w-12 h-8 rounded flex items-center justify-center text-xs font-medium ${getHeatColor(
                              showChange ? ws.change : ws.composite,
                              showChange
                            )}`}
                          >
                            {ws.composite === null
                              ? '-'
                              : showChange
                              ? (ws.change > 0 ? `+${ws.change}` : ws.change || '—')
                              : ws.composite}
                          </div>
                        </TooltipTrigger>
                        <TooltipContent>
                          <p className="font-medium">#{row.player.jersey_number} {row.player.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {ws.week}: Score {ws.composite ?? 'N/A'}
                            {ws.change !== 0 && ` (${ws.change > 0 ? '+' : ''}${ws.change})`}
                          </p>
                        </TooltipContent>
                      </Tooltip>
                    </TooltipProvider>
                  ))}
                </div>
              ))}
            </div>
          </div>
          <ScrollBar orientation="horizontal" />
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
