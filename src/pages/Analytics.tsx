import { useMemo, useState } from 'react';
import { Header } from '@/components/Header';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useTeamAnalytics } from '@/hooks/useTeamAnalytics';
import { usePlayers } from '@/hooks/usePlayers';
import { useAllPlayerHistory } from '@/hooks/usePlayerHistory';
import { useAuth } from '@/contexts/AuthContext';
import { Navigate } from 'react-router-dom';
import { 
  TrendingUp, TrendingDown, Minus, Users, Zap, 
  BarChart3, Calendar, AlertCircle, Download, FileText,
  LineChart as LineChartIcon, PieChart, Target, Flame, Activity
} from 'lucide-react';
import { SKILL_ATTRIBUTES } from '@/types';
import { format } from 'date-fns';
import { exportRosterCSV, exportRosterPDF, exportWeeklyReportCSV, exportWeeklyReportPDF } from '@/lib/exports';
import { toast } from 'sonner';
import {
  SkillTimeSeriesChart,
  SkillDistributionChart,
  PlayerComparisonChart,
  ParetoChart,
  SkillLeaderboards,
  ProgressionHeatmap,
  SkillRegressionChart,
  PositionRotationHeatmap,
} from '@/components/analytics';

export default function Analytics() {
  const { isCoach, isLoading: authLoading } = useAuth();
  const { players } = usePlayers();
  const { allHistory, isLoading: historyLoading } = useAllPlayerHistory();
  const [weeksFilter, setWeeksFilter] = useState<string>('24');
  const [customStartDate, setCustomStartDate] = useState<string>('');

  const weeksBackParam = useMemo<number | 'all'>(() => {
    if (weeksFilter === 'all' || weeksFilter === 'custom') return 'all';
    const parsed = parseInt(weeksFilter, 10);
    return isNaN(parsed) ? 24 : parsed;
  }, [weeksFilter]);

  const activeCustomStart = weeksFilter === 'custom' && customStartDate ? customStartDate : undefined;
  const { snapshots, isLoading, teamIndexTrend, currentAverage } = useTeamAnalytics(weeksBackParam, activeCustomStart);

  const getTrendIcon = () => {
    if (teamIndexTrend > 0) return <TrendingUp className="w-5 h-5 text-success" />;
    if (teamIndexTrend < 0) return <TrendingDown className="w-5 h-5 text-destructive" />;
    return <Minus className="w-5 h-5 text-muted-foreground" />;
  };

  const handleExportRosterCSV = () => {
    exportRosterCSV(players);
    toast.success('Roster CSV downloaded');
  };

  const handleExportRosterPDF = () => {
    exportRosterPDF(players, 'Team Roster');
    toast.success('Roster PDF opened - use Print to save');
  };

  const handleExportWeeklyCSV = () => {
    if (snapshots.length === 0) {
      toast.error('No weekly data to export');
      return;
    }
    const latest = snapshots[snapshots.length - 1];
    const data = latest.playerSnapshots.map(p => {
      const player = players.find(pl => pl.id === p.playerId);
      return {
        name: player?.name || 'Unknown',
        jersey: player?.jersey_number || 0,
        ...p,
      };
    });
    exportWeeklyReportCSV(latest.weekLabel, data);
    toast.success('Weekly report CSV downloaded');
  };

  const handleExportWeeklyPDF = () => {
    if (snapshots.length === 0) {
      toast.error('No weekly data to export');
      return;
    }
    const latest = snapshots[snapshots.length - 1];
    const data = latest.playerSnapshots.map(p => {
      const player = players.find(pl => pl.id === p.playerId);
      return {
        name: player?.name || 'Unknown',
        jersey: player?.jersey_number || 0,
        ...p,
      };
    });
    exportWeeklyReportPDF(latest.weekLabel, data, latest.averageComposite);
    toast.success('Weekly report PDF opened - use Print to save');
  };

  if (authLoading || isLoading || historyLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="w-10 h-10 border-3 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!isCoach) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main className="container py-4 space-y-4">
        {/* Header with exports */}
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-xl font-bold flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-primary" />
              Coach Analytics Dashboard
            </h1>
            <p className="text-xs text-muted-foreground">
              {snapshots.length} weeks of skill data • {players.length} players
            </p>
          </div>
          <div className="flex gap-2 flex-wrap items-center">
            <Select value={weeksFilter} onValueChange={setWeeksFilter}>
              <SelectTrigger className="w-32 h-8 text-xs">
                <Calendar className="w-3.5 h-3.5 mr-1" />
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="4">Last 4 weeks</SelectItem>
                <SelectItem value="8">Last 8 weeks</SelectItem>
                <SelectItem value="12">Last 12 weeks</SelectItem>
                <SelectItem value="24">Last 24 weeks</SelectItem>
                <SelectItem value="all">All Time History</SelectItem>
                <SelectItem value="custom">Custom Date Range</SelectItem>
              </SelectContent>
            </Select>

            {weeksFilter === 'custom' && (
              <input
                type="date"
                value={customStartDate}
                onChange={(e) => setCustomStartDate(e.target.value)}
                className="h-8 rounded-md border border-input bg-background px-2 text-xs shadow-sm focus:outline-none focus:ring-1 focus:ring-ring"
                aria-label="Custom Start Date"
              />
            )}

            <Button variant="outline" size="sm" onClick={handleExportRosterCSV} className="gap-1.5 h-8">
              <Download className="w-3.5 h-3.5" />
              Roster
            </Button>
            <Button variant="outline" size="sm" onClick={handleExportWeeklyPDF} className="gap-1.5 h-8">
              <FileText className="w-3.5 h-3.5" />
              Weekly Report
            </Button>
          </div>
        </div>

        {/* Key Metrics */}
        <div className="grid grid-cols-4 gap-3">
          <Card>
            <CardContent className="p-3 text-center">
              <div className="text-3xl font-black text-primary">{currentAverage}</div>
              <div className="text-xs text-muted-foreground">Team Index</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3 text-center">
              <div className="flex items-center justify-center gap-1">
                {getTrendIcon()}
                <span className={`text-2xl font-bold ${
                  teamIndexTrend > 0 ? 'text-success' : 
                  teamIndexTrend < 0 ? 'text-destructive' : 'text-muted-foreground'
                }`}>
                  {teamIndexTrend > 0 ? '+' : ''}{teamIndexTrend}
                </span>
              </div>
              <div className="text-xs text-muted-foreground">Trend</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3 text-center">
              <div className="text-3xl font-black">{players.length}</div>
              <div className="text-xs text-muted-foreground">Players</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="p-3 text-center">
              <div className="text-3xl font-black text-primary">{snapshots.length}</div>
              <div className="text-xs text-muted-foreground">Weeks Data</div>
            </CardContent>
          </Card>
        </div>

        <Tabs defaultValue="trends" className="w-full">
          <TabsList className="w-full grid grid-cols-6">
            <TabsTrigger value="trends" className="gap-1.5">
              <LineChartIcon className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Trends</span>
            </TabsTrigger>
            <TabsTrigger value="rotation" className="gap-1.5">
              <BarChart3 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Rotation</span>
            </TabsTrigger>
            <TabsTrigger value="regression" className="gap-1.5">
              <Activity className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Regression</span>
            </TabsTrigger>
            <TabsTrigger value="distribution" className="gap-1.5">
              <PieChart className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Distribution</span>
            </TabsTrigger>
            <TabsTrigger value="comparison" className="gap-1.5">
              <Users className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Compare</span>
            </TabsTrigger>
            <TabsTrigger value="rankings" className="gap-1.5">
              <Target className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Rankings</span>
            </TabsTrigger>
          </TabsList>

          {/* Trends Tab - Time Series */}
          <TabsContent value="trends" className="space-y-4 mt-4">
            <SkillTimeSeriesChart 
              snapshots={snapshots} 
              players={players}
            />
            <ProgressionHeatmap 
              snapshots={snapshots} 
              players={players}
            />
          </TabsContent>

          {/* Rotation Tab - Position Heatmap */}
          <TabsContent value="rotation" className="space-y-4 mt-4">
            <PositionRotationHeatmap />
          </TabsContent>

          {/* Regression Tab - Statistical Analysis */}
          <TabsContent value="regression" className="space-y-4 mt-4">
            <SkillRegressionChart 
              players={players}
              history={allHistory}
            />
          </TabsContent>

          {/* Distribution Tab - Bell Curves */}
          <TabsContent value="distribution" className="space-y-4 mt-4">
            <SkillDistributionChart players={players} />
            <ParetoChart players={players} />
          </TabsContent>

          {/* Comparison Tab - Radar Charts */}
          <TabsContent value="comparison" className="space-y-4 mt-4">
            <PlayerComparisonChart players={players} />
          </TabsContent>

          {/* Rankings Tab - Leaderboards */}
          <TabsContent value="rankings" className="space-y-4 mt-4">
            <SkillLeaderboards players={players} />
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
