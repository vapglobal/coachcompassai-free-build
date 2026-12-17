import { useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { 
  ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, 
  Tooltip, ResponsiveContainer, ReferenceLine
} from 'recharts';
import { Target, Download } from 'lucide-react';
import { SKILL_ATTRIBUTES, PlayerWithAttributes } from '@/types';
import { format } from 'date-fns';

interface ParetoChartProps {
  players: PlayerWithAttributes[];
}

type SortMetric = 'composite' | 'speed' | 'catching' | 'throwing' | 'defense' | 'athleticism' | 'leadership' | 'listening' | 'attitude';

export function ParetoChart({ players }: ParetoChartProps) {
  const [sortBy, setSortBy] = useState<SortMetric>('composite');

  const paretoData = useMemo(() => {
    // Sort players by selected metric (descending)
    const sorted = [...players].sort((a, b) => {
      if (sortBy === 'composite') {
        return (b.composite_score ?? 0) - (a.composite_score ?? 0);
      }
      const aVal = (a.attributes as any)?.[sortBy] ?? 5;
      const bVal = (b.attributes as any)?.[sortBy] ?? 5;
      return bVal - aVal;
    });

    // Calculate total
    const total = sorted.reduce((sum, p) => {
      if (sortBy === 'composite') {
        return sum + (p.composite_score ?? 0);
      }
      return sum + ((p.attributes as any)?.[sortBy] ?? 5);
    }, 0);

    // Build pareto data
    let cumulative = 0;
    return sorted.slice(0, 15).map((p, idx) => {
      const value = sortBy === 'composite' 
        ? (p.composite_score ?? 0) 
        : ((p.attributes as any)?.[sortBy] ?? 5);
      cumulative += value;
      
      return {
        name: `#${p.jersey_number}`,
        fullName: `${p.name} ${p.last_name || ''}`.trim(),
        value,
        cumulative: total > 0 ? Math.round((cumulative / total) * 100) : 0,
        rank: idx + 1,
      };
    });
  }, [players, sortBy]);

  const exportData = () => {
    const headers = ['Rank', 'Jersey', 'Name', 'Value', 'Cumulative %'];
    const rows = paretoData.map(d => [
      d.rank,
      d.name,
      d.fullName,
      d.value,
      `${d.cumulative}%`,
    ]);
    
    const csvContent = [
      `# Pareto Analysis by ${sortBy}`,
      headers.join(','),
      ...rows.map(r => r.join(',')),
    ].join('\n');
    
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `pareto_${sortBy}_${format(new Date(), 'yyyy-MM-dd')}.csv`;
    link.click();
  };

  const metricLabel = sortBy === 'composite' 
    ? 'Composite Score' 
    : SKILL_ATTRIBUTES.find(a => a.key === sortBy)?.label || sortBy;

  return (
    <Card>
      <CardHeader className="p-3 pb-2">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <Target className="w-4 h-4 text-primary" />
            Pareto Analysis (Top Contributors)
          </CardTitle>
          <div className="flex gap-2">
            <Select value={sortBy} onValueChange={(v: SortMetric) => setSortBy(v)}>
              <SelectTrigger className="w-32 h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="composite">Composite</SelectItem>
                {SKILL_ATTRIBUTES.map(attr => (
                  <SelectItem key={attr.key} value={attr.key}>
                    {attr.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button variant="outline" size="sm" onClick={exportData} className="h-8">
              <Download className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>
        <p className="text-xs text-muted-foreground mt-1">
          Top 15 players account for the majority of team {metricLabel.toLowerCase()}
        </p>
      </CardHeader>
      <CardContent className="p-3 pt-0">
        <ResponsiveContainer width="100%" height={280}>
          <ComposedChart data={paretoData} margin={{ top: 5, right: 30, left: 0, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
            <XAxis 
              dataKey="name" 
              tick={{ fontSize: 9, fill: 'hsl(var(--muted-foreground))' }}
              interval={0}
            />
            <YAxis 
              yAxisId="left"
              tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
              label={{ 
                value: metricLabel, 
                angle: -90, 
                position: 'insideLeft', 
                fontSize: 10,
                fill: 'hsl(var(--muted-foreground))'
              }}
            />
            <YAxis 
              yAxisId="right"
              orientation="right"
              domain={[0, 100]}
              tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
              label={{ 
                value: 'Cumulative %', 
                angle: 90, 
                position: 'insideRight', 
                fontSize: 10,
                fill: 'hsl(var(--muted-foreground))'
              }}
            />
            <Tooltip 
              contentStyle={{ 
                backgroundColor: 'hsl(var(--card))', 
                border: '1px solid hsl(var(--border))',
                borderRadius: '8px',
                fontSize: 11
              }}
              formatter={(value: number, name: string) => {
                if (name === 'cumulative') return [`${value}%`, 'Cumulative'];
                return [value, metricLabel];
              }}
              labelFormatter={(label, payload) => {
                const item = payload?.[0]?.payload;
                return item?.fullName || label;
              }}
            />
            <ReferenceLine 
              yAxisId="right"
              y={80} 
              stroke="hsl(var(--destructive))" 
              strokeDasharray="5 5"
              label={{ value: '80%', position: 'right', fontSize: 9, fill: 'hsl(var(--destructive))' }}
            />
            <Bar 
              yAxisId="left"
              dataKey="value" 
              fill="hsl(var(--primary))" 
              fillOpacity={0.8}
              radius={[4, 4, 0, 0]}
            />
            <Line 
              yAxisId="right"
              type="monotone" 
              dataKey="cumulative" 
              stroke="hsl(var(--warning))" 
              strokeWidth={2}
              dot={{ r: 3, fill: 'hsl(var(--warning))' }}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}
