import { useMemo, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Trophy, Download, Medal, Award } from 'lucide-react';
import { SKILL_ATTRIBUTES, PlayerWithAttributes } from '@/types';
import { format } from 'date-fns';

interface SkillLeaderboardsProps {
  players: PlayerWithAttributes[];
}

export function SkillLeaderboards({ players }: SkillLeaderboardsProps) {
  const [selectedSkill, setSelectedSkill] = useState<string>('composite');

  const leaderboards = useMemo(() => {
    const boards: Record<string, { player: PlayerWithAttributes; value: number; rank: number }[]> = {};
    
    // Composite leaderboard
    const compositeSorted = [...players]
      .sort((a, b) => (b.composite_score ?? 0) - (a.composite_score ?? 0))
      .map((p, i) => ({ player: p, value: p.composite_score ?? 0, rank: i + 1 }));
    boards.composite = compositeSorted;
    
    // Individual skill leaderboards
    SKILL_ATTRIBUTES.forEach(attr => {
      const sorted = [...players]
        .sort((a, b) => {
          const aVal = (a.attributes as any)?.[attr.key] ?? 5;
          const bVal = (b.attributes as any)?.[attr.key] ?? 5;
          return bVal - aVal;
        })
        .map((p, i) => ({ 
          player: p, 
          value: (p.attributes as any)?.[attr.key] ?? 5, 
          rank: i + 1 
        }));
      boards[attr.key] = sorted;
    });
    
    return boards;
  }, [players]);

  const currentBoard = leaderboards[selectedSkill] || [];

  const exportData = () => {
    const label = selectedSkill === 'composite' 
      ? 'Composite Score' 
      : SKILL_ATTRIBUTES.find(a => a.key === selectedSkill)?.label || selectedSkill;
    
    const headers = ['Rank', 'Jersey', 'Name', label];
    const rows = currentBoard.map(item => [
      item.rank,
      item.player.jersey_number,
      `${item.player.name} ${item.player.last_name || ''}`.trim(),
      item.value,
    ]);
    
    const csvContent = [
      headers.join(','),
      ...rows.map(r => r.join(',')),
    ].join('\n');
    
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `leaderboard_${selectedSkill}_${format(new Date(), 'yyyy-MM-dd')}.csv`;
    link.click();
  };

  const getRankIcon = (rank: number) => {
    switch (rank) {
      case 1: return <Trophy className="w-4 h-4 text-yellow-500" />;
      case 2: return <Medal className="w-4 h-4 text-gray-400" />;
      case 3: return <Award className="w-4 h-4 text-amber-600" />;
      default: return null;
    }
  };

  const getRankBg = (rank: number) => {
    switch (rank) {
      case 1: return 'bg-gradient-to-r from-yellow-500/20 to-transparent border-yellow-500/30';
      case 2: return 'bg-gradient-to-r from-gray-400/20 to-transparent border-gray-400/30';
      case 3: return 'bg-gradient-to-r from-amber-600/20 to-transparent border-amber-600/30';
      default: return 'bg-muted/30';
    }
  };

  return (
    <Card>
      <CardHeader className="p-3 pb-2">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <Trophy className="w-4 h-4 text-primary" />
            Skill Leaderboards
          </CardTitle>
          <Button variant="outline" size="sm" onClick={exportData} className="h-8">
            <Download className="w-3.5 h-3.5" />
          </Button>
        </div>
      </CardHeader>
      <CardContent className="p-3 pt-0">
        {/* Skill selector tabs */}
        <div className="mb-3">
          <ScrollArea className="w-full">
            <div className="flex gap-1 pb-2">
              <Button
                size="sm"
                variant={selectedSkill === 'composite' ? 'default' : 'ghost'}
                className="h-7 text-xs whitespace-nowrap"
                onClick={() => setSelectedSkill('composite')}
              >
                Total
              </Button>
              {SKILL_ATTRIBUTES.map(attr => (
                <Button
                  key={attr.key}
                  size="sm"
                  variant={selectedSkill === attr.key ? 'default' : 'ghost'}
                  className="h-7 text-xs whitespace-nowrap"
                  onClick={() => setSelectedSkill(attr.key)}
                >
                  {attr.shortLabel}
                </Button>
              ))}
            </div>
          </ScrollArea>
        </div>

        {/* Leaderboard list */}
        <ScrollArea className="h-[300px]">
          <div className="space-y-1.5">
            {currentBoard.map(item => (
              <div
                key={item.player.id}
                className={`flex items-center gap-3 p-2 rounded-lg border ${getRankBg(item.rank)}`}
              >
                <div className="w-8 h-8 rounded-lg bg-background flex items-center justify-center font-bold text-sm">
                  {getRankIcon(item.rank) || item.rank}
                </div>
                <div className="w-10 h-10 rounded-lg bg-primary/10 border flex items-center justify-center font-bold text-primary">
                  {item.player.jersey_number}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="font-medium text-sm truncate">
                    {item.player.name} {item.player.last_name}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    {item.player.grade && `${item.player.grade} • `}
                    String {item.player.string_assignment}
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-lg font-bold text-primary">{item.value}</div>
                  <div className="text-xs text-muted-foreground">
                    {selectedSkill === 'composite' ? '/80' : '/10'}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
