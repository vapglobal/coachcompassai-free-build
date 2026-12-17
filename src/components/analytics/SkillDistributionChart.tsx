import { useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { 
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, 
  ResponsiveContainer, Cell, ReferenceLine
} from 'recharts';
import { BarChart3, Download } from 'lucide-react';
import { SKILL_ATTRIBUTES, PlayerWithAttributes } from '@/types';
import { format } from 'date-fns';

interface SkillDistributionChartProps {
  players: PlayerWithAttributes[];
}

export function SkillDistributionChart({ players }: SkillDistributionChartProps) {
  const [selectedSkill, setSelectedSkill] = useState<string>('speed');

  // Generate bell curve / histogram data
  const distributionData = useMemo(() => {
    const values = players
      .map(p => (p.attributes as any)?.[selectedSkill] ?? 5)
      .filter(v => typeof v === 'number');

    // Count distribution across 1-10 scale
    const distribution: Record<number, number> = {};
    for (let i = 1; i <= 10; i++) {
      distribution[i] = 0;
    }
    values.forEach(v => {
      const rounded = Math.round(v);
      if (rounded >= 1 && rounded <= 10) {
        distribution[rounded]++;
      }
    });

    // Calculate mean and std deviation
    const mean = values.length > 0 ? values.reduce((a, b) => a + b, 0) / values.length : 5;
    const variance = values.length > 0 
      ? values.reduce((sum, v) => sum + Math.pow(v - mean, 2), 0) / values.length 
      : 0;
    const stdDev = Math.sqrt(variance);

    return {
      histogram: Object.entries(distribution).map(([score, count]) => ({
        score: parseInt(score),
        count,
        isAboveMean: parseInt(score) >= mean,
      })),
      mean: Math.round(mean * 10) / 10,
      stdDev: Math.round(stdDev * 10) / 10,
      total: values.length,
    };
  }, [players, selectedSkill]);

  const exportData = () => {
    const attr = SKILL_ATTRIBUTES.find(a => a.key === selectedSkill);
    const headers = ['Score', 'Player Count', 'Percentage'];
    const rows = distributionData.histogram.map(d => [
      d.score,
      d.count,
      distributionData.total > 0 ? `${Math.round((d.count / distributionData.total) * 100)}%` : '0%',
    ]);
    
    const csvContent = [
      `# ${attr?.label || selectedSkill} Distribution`,
      `# Mean: ${distributionData.mean}, Std Dev: ${distributionData.stdDev}`,
      headers.join(','),
      ...rows.map(r => r.join(',')),
    ].join('\n');
    
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `skill_distribution_${selectedSkill}_${format(new Date(), 'yyyy-MM-dd')}.csv`;
    link.click();
  };

  const skillAttr = SKILL_ATTRIBUTES.find(a => a.key === selectedSkill);

  return (
    <Card>
      <CardHeader className="p-3 pb-2">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-primary" />
            Skill Distribution (Bell Curve)
          </CardTitle>
          <div className="flex gap-2">
            <Select value={selectedSkill} onValueChange={setSelectedSkill}>
              <SelectTrigger className="w-32 h-8 text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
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
      </CardHeader>
      <CardContent className="p-3 pt-0">
        {/* Stats summary */}
        <div className="flex gap-4 mb-3 text-xs">
          <div className="flex items-center gap-1.5">
            <span className="text-muted-foreground">Mean:</span>
            <span className="font-bold text-primary">{distributionData.mean}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-muted-foreground">Std Dev:</span>
            <span className="font-bold">{distributionData.stdDev}</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="text-muted-foreground">Players:</span>
            <span className="font-bold">{distributionData.total}</span>
          </div>
        </div>

        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={distributionData.histogram} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
            <XAxis 
              dataKey="score" 
              tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
              label={{ value: skillAttr?.label || 'Score', position: 'bottom', fontSize: 10, offset: -5 }}
            />
            <YAxis 
              tick={{ fontSize: 10, fill: 'hsl(var(--muted-foreground))' }}
              label={{ value: 'Players', angle: -90, position: 'insideLeft', fontSize: 10 }}
            />
            <Tooltip 
              contentStyle={{ 
                backgroundColor: 'hsl(var(--card))', 
                border: '1px solid hsl(var(--border))',
                borderRadius: '8px',
                fontSize: 11
              }}
              formatter={(value: number) => [value, 'Players']}
            />
            <ReferenceLine 
              x={Math.round(distributionData.mean)} 
              stroke="hsl(var(--primary))" 
              strokeDasharray="5 5"
              label={{ value: 'Mean', position: 'top', fontSize: 9, fill: 'hsl(var(--primary))' }}
            />
            <Bar dataKey="count" radius={[4, 4, 0, 0]}>
              {distributionData.histogram.map((entry, index) => (
                <Cell 
                  key={`cell-${index}`}
                  fill={entry.isAboveMean ? 'hsl(var(--primary))' : 'hsl(var(--muted-foreground))'}
                  fillOpacity={entry.isAboveMean ? 0.8 : 0.4}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}
