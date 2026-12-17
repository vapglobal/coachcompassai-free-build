import { useMemo, useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, ResponsiveContainer, ReferenceLine, Tooltip as RechartsTooltip, Legend } from 'recharts';
import { TrendingUp, TrendingDown, Minus, Download, Info, ArrowUpRight, ArrowDownRight } from 'lucide-react';
import { SKILL_ATTRIBUTES, SkillKey, PlayerAttributeHistory } from '@/types';
import { format } from 'date-fns';

interface PlayerTrend {
  playerId: string;
  playerName: string;
  skill: string;
  slope: number;
  rSquared: number;
  trend: 'improving' | 'declining' | 'stable';
  significance: 'high' | 'medium' | 'low';
  startValue: number;
  endValue: number;
  dataPoints: number;
  history: { date: string; value: number }[];
}

interface SkillRegressionChartProps {
  players: Array<{
    id: string;
    name: string;
    last_name?: string | null;
  }>;
  history: PlayerAttributeHistory[];
}

// Calculate linear regression
function linearRegression(points: { x: number; y: number }[]): { slope: number; intercept: number; rSquared: number } {
  if (points.length < 2) return { slope: 0, intercept: 0, rSquared: 0 };

  const n = points.length;
  const sumX = points.reduce((a, p) => a + p.x, 0);
  const sumY = points.reduce((a, p) => a + p.y, 0);
  const sumXY = points.reduce((a, p) => a + p.x * p.y, 0);
  const sumXX = points.reduce((a, p) => a + p.x * p.x, 0);
  const sumYY = points.reduce((a, p) => a + p.y * p.y, 0);

  const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX);
  const intercept = (sumY - slope * sumX) / n;

  // Calculate R-squared
  const meanY = sumY / n;
  const ssTotal = points.reduce((a, p) => a + Math.pow(p.y - meanY, 2), 0);
  const ssResidual = points.reduce((a, p) => a + Math.pow(p.y - (slope * p.x + intercept), 2), 0);
  const rSquared = ssTotal === 0 ? 0 : 1 - ssResidual / ssTotal;

  return { slope, intercept, rSquared: Math.max(0, rSquared) };
}

export function SkillRegressionChart({ players, history }: SkillRegressionChartProps) {
  const [selectedSkill, setSelectedSkill] = useState<SkillKey>('speed');
  const [viewMode, setViewMode] = useState<'summary' | 'detail'>('summary');
  const [selectedPlayer, setSelectedPlayer] = useState<string | null>(null);

  const playerTrends = useMemo(() => {
    const trends: PlayerTrend[] = [];

    players.forEach(player => {
      const playerHistory = history
        .filter(h => h.player_id === player.id)
        .sort((a, b) => new Date(a.recorded_at).getTime() - new Date(b.recorded_at).getTime());

      if (playerHistory.length < 2) return;

      SKILL_ATTRIBUTES.forEach(skill => {
        const skillKey = skill.key as SkillKey;
        const dataPoints = playerHistory.map((h, i) => ({
          x: i,
          y: h[skillKey] as number,
          date: h.recorded_at,
        }));

        const { slope, rSquared } = linearRegression(dataPoints);
        
        // Determine trend direction and significance
        let trend: 'improving' | 'declining' | 'stable' = 'stable';
        if (Math.abs(slope) > 0.1) {
          trend = slope > 0 ? 'improving' : 'declining';
        }

        let significance: 'high' | 'medium' | 'low' = 'low';
        if (rSquared > 0.7) significance = 'high';
        else if (rSquared > 0.4) significance = 'medium';

        trends.push({
          playerId: player.id,
          playerName: `${player.name}${player.last_name ? ' ' + player.last_name.charAt(0) + '.' : ''}`,
          skill: skillKey,
          slope,
          rSquared,
          trend,
          significance,
          startValue: dataPoints[0]?.y || 0,
          endValue: dataPoints[dataPoints.length - 1]?.y || 0,
          dataPoints: dataPoints.length,
          history: dataPoints.map(d => ({ date: d.date, value: d.y })),
        });
      });
    });

    return trends;
  }, [players, history]);

  // Filter trends for selected skill
  const skillTrends = useMemo(() => 
    playerTrends
      .filter(t => t.skill === selectedSkill)
      .sort((a, b) => b.slope - a.slope),
    [playerTrends, selectedSkill]
  );

  // Summary stats
  const summary = useMemo(() => {
    const improving = skillTrends.filter(t => t.trend === 'improving');
    const declining = skillTrends.filter(t => t.trend === 'declining');
    const stable = skillTrends.filter(t => t.trend === 'stable');
    
    return {
      improving: improving.length,
      declining: declining.length,
      stable: stable.length,
      significantImprovers: improving.filter(t => t.significance === 'high').length,
      significantDecliners: declining.filter(t => t.significance === 'high').length,
    };
  }, [skillTrends]);

  // Chart data for selected player detail view
  const detailChartData = useMemo(() => {
    if (!selectedPlayer) return [];
    
    const playerHistory = history
      .filter(h => h.player_id === selectedPlayer)
      .sort((a, b) => new Date(a.recorded_at).getTime() - new Date(b.recorded_at).getTime());

    return playerHistory.map(h => ({
      date: format(new Date(h.recorded_at), 'MMM d'),
      fullDate: h.recorded_at,
      value: h[selectedSkill] as number,
    }));
  }, [selectedPlayer, history, selectedSkill]);

  const selectedPlayerTrend = skillTrends.find(t => t.playerId === selectedPlayer);

  const getTrendIcon = (trend: 'improving' | 'declining' | 'stable') => {
    switch (trend) {
      case 'improving': return <TrendingUp className="w-4 h-4 text-green-500" />;
      case 'declining': return <TrendingDown className="w-4 h-4 text-red-500" />;
      default: return <Minus className="w-4 h-4 text-muted-foreground" />;
    }
  };

  const getSignificanceBadge = (significance: 'high' | 'medium' | 'low') => {
    switch (significance) {
      case 'high': return <Badge className="bg-primary/20 text-primary text-[10px]">Strong</Badge>;
      case 'medium': return <Badge variant="secondary" className="text-[10px]">Moderate</Badge>;
      default: return <Badge variant="outline" className="text-[10px]">Weak</Badge>;
    }
  };

  const exportData = () => {
    const headers = ['Player', 'Skill', 'Trend', 'Slope', 'R²', 'Significance', 'Start', 'End', 'Change'];
    const rows = playerTrends.map(t => [
      t.playerName,
      t.skill,
      t.trend,
      t.slope.toFixed(3),
      t.rSquared.toFixed(3),
      t.significance,
      t.startValue,
      t.endValue,
      (t.endValue - t.startValue).toFixed(1),
    ]);
    
    const csv = [headers, ...rows].map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'skill-regression-analysis.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <CardTitle className="flex items-center gap-2">
              Skill Regression Analysis
              <Tooltip>
                <TooltipTrigger>
                  <Info className="w-4 h-4 text-muted-foreground" />
                </TooltipTrigger>
                <TooltipContent className="max-w-xs">
                  <p className="text-xs">
                    Analyzes player skill trends over time using linear regression. 
                    R² measures how well the trend fits the data (higher = more reliable).
                  </p>
                </TooltipContent>
              </Tooltip>
            </CardTitle>
            <CardDescription>Players improving vs declining with statistical confidence</CardDescription>
          </div>
          
          <div className="flex items-center gap-2">
            <Select value={selectedSkill} onValueChange={(v) => setSelectedSkill(v as SkillKey)}>
              <SelectTrigger className="w-[140px]">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SKILL_ATTRIBUTES.map(skill => (
                  <SelectItem key={skill.key} value={skill.key}>{skill.label}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button variant="outline" size="icon" onClick={exportData}>
              <Download className="w-4 h-4" />
            </Button>
          </div>
        </div>
      </CardHeader>
      
      <CardContent className="space-y-6">
        {/* Summary Cards */}
        <div className="grid grid-cols-3 gap-4">
          <div className="p-4 rounded-lg bg-green-500/10 border border-green-500/20">
            <div className="flex items-center gap-2 mb-1">
              <ArrowUpRight className="w-5 h-5 text-green-500" />
              <span className="text-2xl font-bold text-green-600">{summary.improving}</span>
            </div>
            <p className="text-xs text-muted-foreground">
              Improving ({summary.significantImprovers} significant)
            </p>
          </div>
          
          <div className="p-4 rounded-lg bg-muted/50 border">
            <div className="flex items-center gap-2 mb-1">
              <Minus className="w-5 h-5 text-muted-foreground" />
              <span className="text-2xl font-bold">{summary.stable}</span>
            </div>
            <p className="text-xs text-muted-foreground">Stable</p>
          </div>
          
          <div className="p-4 rounded-lg bg-red-500/10 border border-red-500/20">
            <div className="flex items-center gap-2 mb-1">
              <ArrowDownRight className="w-5 h-5 text-red-500" />
              <span className="text-2xl font-bold text-red-600">{summary.declining}</span>
            </div>
            <p className="text-xs text-muted-foreground">
              Declining ({summary.significantDecliners} significant)
            </p>
          </div>
        </div>

        {/* Player List */}
        <div className="space-y-2">
          <h4 className="text-sm font-medium flex items-center gap-2">
            {SKILL_ATTRIBUTES.find(s => s.key === selectedSkill)?.label} Trends
            <Badge variant="outline" className="text-[10px]">{skillTrends.length} players</Badge>
          </h4>
          
          <div className="grid gap-2 max-h-[300px] overflow-y-auto pr-2">
            {skillTrends.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">
                Not enough historical data. Complete weekly check-ins to see trends.
              </p>
            ) : (
              skillTrends.map((trend) => (
                <button
                  key={trend.playerId}
                  onClick={() => setSelectedPlayer(selectedPlayer === trend.playerId ? null : trend.playerId)}
                  className={`flex items-center justify-between p-3 rounded-lg border transition-colors text-left w-full ${
                    selectedPlayer === trend.playerId 
                      ? 'bg-primary/10 border-primary' 
                      : 'bg-card hover:bg-muted/50'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    {getTrendIcon(trend.trend)}
                    <div>
                      <p className="font-medium text-sm">{trend.playerName}</p>
                      <p className="text-[10px] text-muted-foreground">
                        {trend.startValue} → {trend.endValue} ({trend.dataPoints} check-ins)
                      </p>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-2">
                    {getSignificanceBadge(trend.significance)}
                    <div className={`text-xs font-mono ${
                      trend.slope > 0 ? 'text-green-600' : trend.slope < 0 ? 'text-red-600' : ''
                    }`}>
                      {trend.slope > 0 ? '+' : ''}{trend.slope.toFixed(2)}/wk
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        {/* Detail Chart */}
        {selectedPlayer && detailChartData.length > 0 && (
          <div className="pt-4 border-t">
            <h4 className="text-sm font-medium mb-4">
              {selectedPlayerTrend?.playerName} - {SKILL_ATTRIBUTES.find(s => s.key === selectedSkill)?.label} Progression
            </h4>
            <div className="h-[200px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={detailChartData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
                  <XAxis 
                    dataKey="date" 
                    tick={{ fontSize: 10 }} 
                    className="fill-muted-foreground"
                  />
                  <YAxis 
                    domain={[1, 10]} 
                    ticks={[1, 3, 5, 7, 10]} 
                    tick={{ fontSize: 10 }}
                    className="fill-muted-foreground"
                  />
                  <RechartsTooltip 
                    contentStyle={{ 
                      backgroundColor: 'hsl(var(--card))',
                      border: '1px solid hsl(var(--border))',
                      borderRadius: '8px',
                    }}
                  />
                  <ReferenceLine y={5} stroke="hsl(var(--muted-foreground))" strokeDasharray="3 3" />
                  <Line 
                    type="monotone" 
                    dataKey="value" 
                    stroke="hsl(var(--primary))" 
                    strokeWidth={2}
                    dot={{ fill: 'hsl(var(--primary))', r: 4 }}
                    activeDot={{ r: 6 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
            {selectedPlayerTrend && (
              <div className="flex items-center justify-center gap-4 mt-3 text-xs text-muted-foreground">
                <span>Trend: <strong className={selectedPlayerTrend.slope > 0 ? 'text-green-600' : selectedPlayerTrend.slope < 0 ? 'text-red-600' : ''}>
                  {selectedPlayerTrend.slope > 0 ? '+' : ''}{selectedPlayerTrend.slope.toFixed(3)}/week
                </strong></span>
                <span>R²: <strong>{(selectedPlayerTrend.rSquared * 100).toFixed(0)}%</strong></span>
                <span>Confidence: <strong>{selectedPlayerTrend.significance}</strong></span>
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
