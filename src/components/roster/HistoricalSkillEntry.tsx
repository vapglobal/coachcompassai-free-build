import { useState, useMemo } from 'react';
import { PlayerWithAttributes, SKILL_ATTRIBUTES, SkillKey } from '@/types';
import { usePlayerHistory } from '@/hooks/usePlayerHistory';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Slider } from '@/components/ui/slider';
import { Calendar, History, Save, Wand2 } from 'lucide-react';
import { format, subWeeks, startOfWeek } from 'date-fns';
import { toast } from 'sonner';

interface HistoricalSkillEntryProps {
  players: PlayerWithAttributes[];
  onBackfillComplete?: () => void;
}

// Generate last N weeks as date options
function getWeekOptions(numWeeks: number) {
  const options = [];
  for (let i = 0; i < numWeeks; i++) {
    const weekStart = startOfWeek(subWeeks(new Date(), i), { weekStartsOn: 1 });
    options.push({
      value: format(weekStart, 'yyyy-MM-dd'),
      label: i === 0 ? 'This Week' : i === 1 ? 'Last Week' : `${i} Weeks Ago`,
      date: weekStart,
    });
  }
  return options;
}

export function HistoricalSkillEntry({ players, onBackfillComplete }: HistoricalSkillEntryProps) {
  const [selectedWeek, setSelectedWeek] = useState<string>(format(startOfWeek(new Date(), { weekStartsOn: 1 }), 'yyyy-MM-dd'));
  const [selectedPlayer, setSelectedPlayer] = useState<string>('');
  const [skills, setSkills] = useState<Record<SkillKey, number>>({
    speed: 5, catching: 5, listening: 5, leadership: 5,
    defense: 5, athleticism: 5, attitude: 5, throwing: 5,
  });
  
  const weekOptions = useMemo(() => getWeekOptions(8), []);
  const player = players.find(p => p.id === selectedPlayer);
  
  const { recordSnapshot, backfillSnapshots, history } = usePlayerHistory(selectedPlayer);

  // When player changes, load their current values as defaults
  const handlePlayerChange = (playerId: string) => {
    setSelectedPlayer(playerId);
    const p = players.find(pl => pl.id === playerId);
    if (p?.attributes) {
      setSkills({
        speed: p.attributes.speed,
        catching: p.attributes.catching,
        listening: p.attributes.listening,
        leadership: p.attributes.leadership,
        defense: p.attributes.defense,
        athleticism: p.attributes.athleticism,
        attitude: p.attributes.attitude,
        throwing: p.attributes.throwing,
      });
    }
  };

  const handleSkillChange = (key: SkillKey, value: number) => {
    setSkills(prev => ({ ...prev, [key]: value }));
  };

  const handleSave = async () => {
    if (!selectedPlayer) {
      toast.error('Select a player first');
      return;
    }

    await recordSnapshot.mutateAsync({
      player_id: selectedPlayer,
      recorded_at: new Date(selectedWeek).toISOString(),
      recorded_by: null,
      notes: `Week of ${format(new Date(selectedWeek), 'MMM d')}`,
      ...skills,
    });

    toast.success(`Saved skills for week of ${format(new Date(selectedWeek), 'MMM d')}`);
  };

  const handleBackfill3Weeks = async () => {
    if (players.length === 0) {
      toast.error('No players to backfill');
      return;
    }

    const snapshots: Array<{
      player_id: string;
      recorded_at: string;
      recorded_by: null;
      notes: string;
      speed: number;
      catching: number;
      listening: number;
      leadership: number;
      defense: number;
      athleticism: number;
      attitude: number;
      throwing: number;
    }> = [];

    // Generate 3 weeks of historical data for all players
    for (let weekOffset = 1; weekOffset <= 3; weekOffset++) {
      const weekDate = startOfWeek(subWeeks(new Date(), weekOffset), { weekStartsOn: 1 });
      
      for (const player of players) {
        if (player.attributes) {
          snapshots.push({
            player_id: player.id,
            recorded_at: weekDate.toISOString(),
            recorded_by: null,
            notes: `Backfill - Week of ${format(weekDate, 'MMM d')}`,
            speed: player.attributes.speed,
            catching: player.attributes.catching,
            listening: player.attributes.listening,
            leadership: player.attributes.leadership,
            defense: player.attributes.defense,
            athleticism: player.attributes.athleticism,
            attitude: player.attributes.attitude,
            throwing: player.attributes.throwing,
          });
        }
      }
    }

    if (snapshots.length > 0) {
      await backfillSnapshots.mutateAsync(snapshots);
      onBackfillComplete?.();
    }
  };

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center justify-between">
          <span className="flex items-center gap-2">
            <History className="w-4 h-4 text-primary" />
            Historical Skill Entry
          </span>
          <Button
            variant="outline"
            size="sm"
            onClick={handleBackfill3Weeks}
            disabled={backfillSnapshots.isPending}
            className="gap-1.5"
          >
            <Wand2 className="w-3.5 h-3.5" />
            Backfill 3 Weeks
          </Button>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Week & Player Selection */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-medium text-muted-foreground">Week</label>
            <Select value={selectedWeek} onValueChange={setSelectedWeek}>
              <SelectTrigger className="mt-1">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {weekOptions.map(opt => (
                  <SelectItem key={opt.value} value={opt.value}>
                    <span className="flex items-center gap-2">
                      <Calendar className="w-3 h-3" />
                      {opt.label} ({format(opt.date, 'MMM d')})
                    </span>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          
          <div>
            <label className="text-xs font-medium text-muted-foreground">Player</label>
            <Select value={selectedPlayer} onValueChange={handlePlayerChange}>
              <SelectTrigger className="mt-1">
                <SelectValue placeholder="Select player..." />
              </SelectTrigger>
              <SelectContent>
                {players.map(p => (
                  <SelectItem key={p.id} value={p.id}>
                    #{p.jersey_number} {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Skill Sliders */}
        {selectedPlayer && (
          <>
            <div className="grid grid-cols-2 gap-x-4 gap-y-3">
              {SKILL_ATTRIBUTES.map(attr => (
                <div key={attr.key} className="space-y-1">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-medium">{attr.shortLabel}</label>
                    <Badge variant="outline" className="h-5 text-xs">
                      {skills[attr.key]}
                    </Badge>
                  </div>
                  <Slider
                    value={[skills[attr.key]]}
                    onValueChange={([v]) => handleSkillChange(attr.key, v)}
                    min={1}
                    max={10}
                    step={1}
                    className="w-full"
                  />
                </div>
              ))}
            </div>

            <Button 
              onClick={handleSave} 
              disabled={recordSnapshot.isPending}
              className="w-full gap-2"
            >
              <Save className="w-4 h-4" />
              Save for {format(new Date(selectedWeek), 'MMM d')}
            </Button>
          </>
        )}

        {/* History count */}
        {selectedPlayer && history.length > 0 && (
          <div className="text-xs text-muted-foreground text-center">
            {history.length} historical snapshots recorded
          </div>
        )}
      </CardContent>
    </Card>
  );
}
