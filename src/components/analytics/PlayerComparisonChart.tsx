import { useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { 
  RadarChart, Radar, PolarGrid, PolarAngleAxis, PolarRadiusAxis,
  ResponsiveContainer, Tooltip, Legend
} from 'recharts';
import { Users, Download, X } from 'lucide-react';
import { SKILL_ATTRIBUTES, PlayerWithAttributes } from '@/types';
import { format } from 'date-fns';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from '@/components/ui/command';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';

interface PlayerComparisonChartProps {
  players: PlayerWithAttributes[];
}

const PLAYER_COLORS = [
  'hsl(var(--primary))',
  'hsl(142, 76%, 36%)',
  'hsl(280, 80%, 60%)',
  'hsl(45, 93%, 47%)',
  'hsl(200, 80%, 50%)',
];

export function PlayerComparisonChart({ players }: PlayerComparisonChartProps) {
  const [selectedPlayerIds, setSelectedPlayerIds] = useState<string[]>([]);
  const [open, setOpen] = useState(false);

  const selectedPlayers = useMemo(() => {
    return players.filter(p => selectedPlayerIds.includes(p.id));
  }, [players, selectedPlayerIds]);

  const comparisonData = useMemo(() => {
    if (selectedPlayers.length === 0) return [];
    
    return SKILL_ATTRIBUTES.map(attr => {
      const dataPoint: Record<string, any> = {
        skill: attr.shortLabel,
        fullSkill: attr.label,
      };
      
      selectedPlayers.forEach((player, idx) => {
        const value = (player.attributes as any)?.[attr.key] ?? 5;
        dataPoint[`player${idx}`] = value;
        dataPoint[`name${idx}`] = `#${player.jersey_number} ${player.name}`;
      });
      
      // Add team average
      const teamAvg = players.reduce((sum, p) => {
        return sum + ((p.attributes as any)?.[attr.key] ?? 5);
      }, 0) / (players.length || 1);
      dataPoint.teamAvg = Math.round(teamAvg * 10) / 10;
      
      return dataPoint;
    });
  }, [selectedPlayers, players]);

  const addPlayer = (playerId: string) => {
    if (selectedPlayerIds.length < 5 && !selectedPlayerIds.includes(playerId)) {
      setSelectedPlayerIds([...selectedPlayerIds, playerId]);
    }
    setOpen(false);
  };

  const removePlayer = (playerId: string) => {
    setSelectedPlayerIds(selectedPlayerIds.filter(id => id !== playerId));
  };

  const exportData = () => {
    if (comparisonData.length === 0) return;
    
    const headers = ['Skill', ...selectedPlayers.map(p => `#${p.jersey_number} ${p.name}`), 'Team Avg'];
    const rows = comparisonData.map(d => [
      d.fullSkill,
      ...selectedPlayers.map((_, idx) => d[`player${idx}`]),
      d.teamAvg,
    ]);
    
    const csvContent = [
      headers.join(','),
      ...rows.map(r => r.join(',')),
    ].join('\n');
    
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `player_comparison_${format(new Date(), 'yyyy-MM-dd')}.csv`;
    link.click();
  };

  return (
    <Card>
      <CardHeader className="p-3 pb-2">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <Users className="w-4 h-4 text-primary" />
            Player Comparison
          </CardTitle>
          <div className="flex gap-2">
            <Popover open={open} onOpenChange={setOpen}>
              <PopoverTrigger asChild>
                <Button variant="outline" size="sm" className="h-8 text-xs">
                  + Add Player ({selectedPlayerIds.length}/5)
                </Button>
              </PopoverTrigger>
              <PopoverContent className="p-0 w-60" align="end">
                <Command>
                  <CommandInput placeholder="Search players..." className="h-9" />
                  <CommandList>
                    <CommandEmpty>No players found.</CommandEmpty>
                    <CommandGroup>
                      {players
                        .filter(p => !selectedPlayerIds.includes(p.id))
                        .map(p => (
                          <CommandItem
                            key={p.id}
                            value={`${p.jersey_number} ${p.name} ${p.last_name || ''}`}
                            onSelect={() => addPlayer(p.id)}
                          >
                            #{p.jersey_number} {p.name} {p.last_name}
                          </CommandItem>
                        ))}
                    </CommandGroup>
                  </CommandList>
                </Command>
              </PopoverContent>
            </Popover>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={exportData} 
              className="h-8"
              disabled={selectedPlayers.length === 0}
            >
              <Download className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="p-3 pt-0">
        {/* Selected players badges */}
        <div className="flex flex-wrap gap-1.5 mb-3">
          {selectedPlayers.map((player, idx) => (
            <Badge 
              key={player.id}
              variant="secondary"
              className="flex items-center gap-1 pr-1"
              style={{ borderColor: PLAYER_COLORS[idx] }}
            >
              <span 
                className="w-2 h-2 rounded-full" 
                style={{ backgroundColor: PLAYER_COLORS[idx] }}
              />
              #{player.jersey_number} {player.name}
              <button
                onClick={() => removePlayer(player.id)}
                className="ml-1 p-0.5 hover:bg-muted rounded"
              >
                <X className="w-3 h-3" />
              </button>
            </Badge>
          ))}
          {selectedPlayers.length > 0 && (
            <Badge variant="outline" className="text-muted-foreground">
              <span className="w-2 h-2 rounded-full bg-muted-foreground mr-1" />
              Team Avg
            </Badge>
          )}
        </div>

        {selectedPlayers.length > 0 ? (
          <ResponsiveContainer width="100%" height={300}>
            <RadarChart data={comparisonData}>
              <PolarGrid stroke="hsl(var(--border))" />
              <PolarAngleAxis 
                dataKey="skill" 
                tick={{ fontSize: 10, fill: 'hsl(var(--foreground))' }}
              />
              <PolarRadiusAxis 
                angle={30} 
                domain={[0, 10]} 
                tick={{ fontSize: 8, fill: 'hsl(var(--muted-foreground))' }}
              />
              <Tooltip 
                contentStyle={{ 
                  backgroundColor: 'hsl(var(--card))', 
                  border: '1px solid hsl(var(--border))',
                  borderRadius: '8px',
                  fontSize: 11
                }}
              />
              {selectedPlayers.map((player, idx) => (
                <Radar
                  key={player.id}
                  name={`#${player.jersey_number} ${player.name}`}
                  dataKey={`player${idx}`}
                  stroke={PLAYER_COLORS[idx]}
                  fill={PLAYER_COLORS[idx]}
                  fillOpacity={0.15}
                  strokeWidth={2}
                />
              ))}
              <Radar
                name="Team Average"
                dataKey="teamAvg"
                stroke="hsl(var(--muted-foreground))"
                fill="hsl(var(--muted-foreground))"
                fillOpacity={0.1}
                strokeWidth={1}
                strokeDasharray="4 4"
              />
              <Legend wrapperStyle={{ fontSize: 10, paddingTop: 10 }} />
            </RadarChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-[300px] flex flex-col items-center justify-center text-muted-foreground text-sm">
            <Users className="w-8 h-8 mb-2 opacity-50" />
            <p>Select up to 5 players to compare</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
