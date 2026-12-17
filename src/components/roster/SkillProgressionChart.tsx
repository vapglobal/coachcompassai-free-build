import { useMemo } from 'react';
import { PlayerAttributeHistory, SKILL_ATTRIBUTES } from '@/types';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
} from '@/components/ui/chart';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, ResponsiveContainer } from 'recharts';
import { format } from 'date-fns';

interface SkillProgressionChartProps {
  history: PlayerAttributeHistory[];
  playerName: string;
}

const chartConfig = {
  speed: { label: 'Speed', color: 'hsl(var(--primary))' },
  catching: { label: 'Catching', color: 'hsl(var(--success))' },
  defense: { label: 'Defense', color: 'hsl(var(--warning))' },
  athleticism: { label: 'Athleticism', color: 'hsl(var(--accent))' },
  leadership: { label: 'Leadership', color: 'hsl(340, 80%, 60%)' },
  listening: { label: 'Listening', color: 'hsl(200, 80%, 60%)' },
  attitude: { label: 'Attitude', color: 'hsl(280, 80%, 60%)' },
};

export function SkillProgressionChart({ history, playerName }: SkillProgressionChartProps) {
  const chartData = useMemo(() => {
    return history.map((h) => ({
      date: format(new Date(h.recorded_at), 'MMM d'),
      fullDate: format(new Date(h.recorded_at), 'MMM d, yyyy'),
      speed: h.speed,
      catching: h.catching,
      defense: h.defense,
      athleticism: h.athleticism,
      leadership: h.leadership,
      listening: h.listening,
      attitude: h.attitude,
    }));
  }, [history]);

  if (history.length === 0) {
    return (
      <div className="flex items-center justify-center h-48 text-muted-foreground">
        No skill history recorded yet. Save skill changes to start tracking progress.
      </div>
    );
  }

  if (history.length === 1) {
    return (
      <div className="space-y-4">
        <p className="text-sm text-muted-foreground text-center">
          First snapshot recorded on {format(new Date(history[0].recorded_at), 'MMM d, yyyy')}
        </p>
        <div className="grid grid-cols-2 gap-2">
          {SKILL_ATTRIBUTES.map((attr) => (
            <div key={attr.key} className="flex justify-between text-sm">
              <span className="text-muted-foreground">{attr.label}:</span>
              <span className="font-bold">{history[0][attr.key as keyof PlayerAttributeHistory]}</span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <ChartContainer config={chartConfig} className="h-64 w-full">
      <LineChart data={chartData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
        <CartesianGrid strokeDasharray="3 3" className="stroke-muted" />
        <XAxis 
          dataKey="date" 
          tick={{ fontSize: 10 }} 
          tickLine={false}
          axisLine={false}
        />
        <YAxis 
          domain={[1, 10]} 
          tick={{ fontSize: 10 }} 
          tickLine={false}
          axisLine={false}
          width={25}
        />
        <ChartTooltip content={<ChartTooltipContent />} />
        <ChartLegend content={<ChartLegendContent />} />
        <Line 
          type="monotone" 
          dataKey="speed" 
          stroke="var(--color-speed)" 
          strokeWidth={2}
          dot={{ r: 3 }}
        />
        <Line 
          type="monotone" 
          dataKey="catching" 
          stroke="var(--color-catching)" 
          strokeWidth={2}
          dot={{ r: 3 }}
        />
        <Line 
          type="monotone" 
          dataKey="defense" 
          stroke="var(--color-defense)" 
          strokeWidth={2}
          dot={{ r: 3 }}
        />
        <Line 
          type="monotone" 
          dataKey="athleticism" 
          stroke="var(--color-athleticism)" 
          strokeWidth={2}
          dot={{ r: 3 }}
        />
      </LineChart>
    </ChartContainer>
  );
}
