import { useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { 
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, 
  ResponsiveContainer, Legend 
} from 'recharts';
import { TrendingUp, Download, Calendar } from 'lucide-react';
import { SKILL_ATTRIBUTES, SkillKey } from '@/types';
import { TeamWeeklySnapshot } from '@/hooks/useTeamAnalytics';
import { PlayerWithAttributes } from '@/types';
import { format } from 'date-fns';

interface SkillTimeSeriesChartProps {
  snapshots: TeamWeeklySnapshot[];
  players: PlayerWithAttributes[];
  selectedPlayerId?: string;
}

const SKILL_COLORS: Record<string, string> = {
  speed: 'hsl(var(--primary))',
  catching: 'hsl(142, 76%, 36%)',
  throwing: 'hsl(280, 80%, 60%)',
  listening: 'hsl(200, 80%, 50%)',
  leadership: 'hsl(340, 80%, 55%)',
  defense: 'hsl(45, 93%, 47%)',
  athleticism: 'hsl(262, 83%, 58%)',
  attitude: 'hsl(12, 76%, 61%)',
};

export function SkillTimeSeriesChart({ snapshots, players, selectedPlayerId }: SkillTimeSeriesChartProps) {
  const [selectedSkills, setSelectedSkills] = useState<Set<string>>(
    new Set(['speed', 'catching', 'throwing', 'defense'])
  );
  const [viewMode, setViewMode] = useState<'team' | 'player'>('team');
  const [playerId, setPlayerId] = useState<string>(selectedPlayerId || 'all');

  const chartData = useMemo(() => {
    if (viewMode === 'team') {
      return snapshots.map(s => {
        const skillAverages: Record<string, number> = {};
        const count = s.playerSnapshots.length || 1;
        
        SKILL_ATTRIBUTES.forEach(attr => {
          const total = s.playerSnapshots.reduce((sum, p) => {
            return sum + ((p as any)[attr.key] || 0);
          }, 0);
          skillAverages[attr.key] = Math.round((total / count) * 10) / 10;
        });
        
        return {
          week: s.weekLabel,
          fullDate: s.weekStart,
          ...skillAverages,
        };
      });
    } else {
      return snapshots.map(s => {
        const playerSnap = s.playerSnapshots.find(p => p.playerId === playerId);
        if (!playerSnap) return null;
        
        const data: Record<string, any> = {
          week: s.weekLabel,
          fullDate: s.weekStart,
        };
        
        SKILL_ATTRIBUTES.forEach(attr => {
          data[attr.key] = (playerSnap as any)[attr.key] || 0;
        });
        
        return data;
      }).filter(Boolean);
    }
  }, [snapshots, viewMode, playerId]);

  const toggleSkill = (skill: string) => {
    const newSet = new Set(selectedSkills);
    if (newSet.has(skill)) {
      newSet.delete(skill);
    } else {
      newSet.add(skill);
    }
    setSelectedSkills(newSet);
  };

  const exportChartData = () => {
    const headers = ['Week', ...SKILL_ATTRIBUTES.map(a => a.label)];
    const rows = chartData.map((d: any) => [
      d.week,
      ...SKILL_ATTRIBUTES.map(a => d[a.key] ?? '-'),
    ]);
    
    const csvContent = [
      headers.join(','),
      ...rows.map(r => r.join(',')),
    ].join('\n');
    
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `skill_trends_${format(new Date(), 'yyyy-MM-dd')}.csv`;
    link.click();
  };

  return (
    <Card>
      <CardHeader className="p-3 pb-2">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-primary" />
            Skill Trends Over Time
          </CardTitle>
          <div className="flex gap-2">
            <Select value={viewMode} onValueChange={(v: 'team' | 'player') => setViewMode(v)}>
              <SelectTrigger className="w-24 h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="team">Team Avg</SelectItem>
                <SelectItem value="player">Player</SelectItem>
              </SelectContent>
            </Select>
            {viewMode === 'player' && (
              <Select value={playerId} onValueChange={setPlayerId}>
                <SelectTrigger className="w-36 h-8 text-xs">
                  <SelectValue placeholder="Select player" />
                </SelectTrigger>
                <SelectContent>
                  {players.map(p => (
                    <SelectItem key={p.id} value={p.id}>
                      #{p.jersey_number} {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <Button variant="outline" size="sm" onClick={exportChartData} className="h-8">
              <Download className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-3 pt-0">
        {/* Skill toggles */}
        <div className="flex flex-wrap gap-2 mb-3">
          {SKILL_ATTRIBUTES.map(attr => (
            <div key={attr.key} className="flex items-center gap-1.5">
              <Checkbox 
                id={`skill-${attr.key}`}
                checked={selectedSkills.has(attr.key)}
                onCheckedChange={() => toggleSkill(attr.key)}
                className="h-3.5 w-3.5"
              />
              <Label 
                htmlFor={`skill-${attr.key}`}
                className="text-xs cursor-pointer flex items-center gap-1"
              >
                <span 
                  className="w-2 h-2 rounded-full" 
                  style={{ backgroundColor: SKILL_COLORS[attr.key] }}
                />
                {attr.shortLabel}
              </Label>
            </div>
          ))}
        </div>

        {chartData.length > 0 ? (
          <ResponsiveContainer width="100%" height={280}>
            <LineChart data={chartData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis 
                dataKey="week" 
                tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
              />
              <YAxis 
                domain={[1, 10]}
                tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
              />
              <Tooltip 
                contentStyle={{ 
                  backgroundColor: 'hsl(var(--card))', 
                  border: '1px solid hsl(var(--border))',
                  borderRadius: '8px',
                  fontSize: 11
                }}
              />
              <Legend wrapperStyle={{ fontSize: 10, paddingTop: 10 }} />
              {SKILL_ATTRIBUTES.filter(a => selectedSkills.has(a.key)).map(attr => (
                <Line
                  key={attr.key}
                  type="monotone"
                  dataKey={attr.key}
                  name={attr.label}
                  stroke={SKILL_COLORS[attr.key]}
                  strokeWidth={2}
                  dot={{ r: 3 }}
                  activeDot={{ r: 5 }}
                />
              ))}
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-[280px] flex items-center justify-center text-muted-foreground text-sm">
            No time series data available
          </div>
        )}
      </CardContent>
    </Card>
  );
}
