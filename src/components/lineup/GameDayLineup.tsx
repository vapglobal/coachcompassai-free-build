import { useState } from 'react';
import { PlayerWithAttributes, OFFENSIVE_POSITIONS, DEFENSIVE_POSITIONS, LineupProfile } from '@/types';
import { DepthChartCard } from './DepthChartCard';
import { generateDepthChart } from '@/hooks/useGameLineups';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Crown, AlertTriangle, RefreshCw, Swords, Shield } from 'lucide-react';
import { toast } from 'sonner';

interface GameDayLineupProps {
  gameNumber: 1 | 2;
  players: PlayerWithAttributes[];
  profile: LineupProfile | null;
  onGenerate: () => void;
  captain?: PlayerWithAttributes;
  onSetCaptain?: (player: PlayerWithAttributes) => void;
}

export function GameDayLineup({
  gameNumber,
  players,
  profile,
  onGenerate,
  captain,
  onSetCaptain,
}: GameDayLineupProps) {
  const [activeHalf, setActiveHalf] = useState<'1' | '2'>('1');
  const [outPlayers, setOutPlayers] = useState<Set<string>>(new Set());
  const [markingOut, setMarkingOut] = useState<PlayerWithAttributes | null>(null);
  const [outReason, setOutReason] = useState('');

  // Filter available players (not marked out)
  const availablePlayers = players.filter(p => !outPlayers.has(p.id) && p.availability);

  // Generate depth charts
  const offenseDepth = generateDepthChart(availablePlayers, 'offense');
  const defenseDepth = generateDepthChart(availablePlayers, 'defense');

  const handleMarkOut = (player: PlayerWithAttributes) => {
    setMarkingOut(player);
    setOutReason('');
  };

  const confirmMarkOut = () => {
    if (markingOut) {
      setOutPlayers(prev => new Set([...prev, markingOut.id]));
      toast.warning(`${markingOut.name} marked as OUT - ${outReason || 'No reason'}`);
      setMarkingOut(null);
    }
  };

  const handleMarkIn = (playerId: string) => {
    setOutPlayers(prev => {
      const next = new Set(prev);
      next.delete(playerId);
      return next;
    });
  };

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="flex items-center gap-2">
            <Badge variant={gameNumber === 1 ? 'default' : 'secondary'} className="text-lg px-3 py-1">
              Game {gameNumber}
            </Badge>
            {profile && (
              <Badge variant="outline">{profile.name}</Badge>
            )}
          </CardTitle>
          <Button size="sm" variant="outline" onClick={onGenerate} className="gap-1">
            <RefreshCw className="w-4 h-4" />
            Regenerate
          </Button>
        </div>
        
        {/* Captain Display */}
        {captain && (
          <div className="flex items-center gap-2 mt-2 p-2 rounded-lg bg-primary/10 border border-primary/20">
            <Crown className="w-5 h-5 text-primary" />
            <span className="text-sm font-medium">Captain:</span>
            <span className="font-bold text-primary">#{captain.jersey_number}</span>
            <span>{captain.name}</span>
          </div>
        )}

        {/* Out Players */}
        {outPlayers.size > 0 && (
          <div className="flex flex-wrap items-center gap-2 mt-2">
            <AlertTriangle className="w-4 h-4 text-warning" />
            <span className="text-sm text-muted-foreground">Out:</span>
            {Array.from(outPlayers).map(id => {
              const player = players.find(p => p.id === id);
              if (!player) return null;
              return (
                <Badge 
                  key={id} 
                  variant="destructive" 
                  className="cursor-pointer"
                  onClick={() => handleMarkIn(id)}
                >
                  #{player.jersey_number} {player.name} ✕
                </Badge>
              );
            })}
          </div>
        )}
      </CardHeader>

      <CardContent>
        <Tabs value={activeHalf} onValueChange={(v) => setActiveHalf(v as '1' | '2')}>
          <TabsList className="grid w-full grid-cols-2 mb-4">
            <TabsTrigger value="1">1st Half</TabsTrigger>
            <TabsTrigger value="2">2nd Half</TabsTrigger>
          </TabsList>

          <TabsContent value="1" className="space-y-4">
            {/* Offense */}
            <div>
              <h4 className="text-sm font-semibold text-primary uppercase tracking-wider flex items-center gap-2 mb-2">
                <Swords className="w-4 h-4" />
                Offense
              </h4>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2">
                {offenseDepth.map(depth => (
                  <DepthChartCard
                    key={depth.position}
                    {...depth}
                    outPlayers={outPlayers}
                    onMarkOut={handleMarkOut}
                    captain={captain}
                    onPlayerClick={(player) => onSetCaptain?.(player)}
                  />
                ))}
              </div>
            </div>

            {/* Defense */}
            <div>
              <h4 className="text-sm font-semibold text-primary uppercase tracking-wider flex items-center gap-2 mb-2">
                <Shield className="w-4 h-4" />
                Defense
              </h4>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2">
                {defenseDepth.map(depth => (
                  <DepthChartCard
                    key={depth.position}
                    {...depth}
                    outPlayers={outPlayers}
                    onMarkOut={handleMarkOut}
                    captain={captain}
                    onPlayerClick={(player) => onSetCaptain?.(player)}
                  />
                ))}
              </div>
            </div>
          </TabsContent>

          <TabsContent value="2" className="space-y-4">
            {/* Second half shows rotated lineup */}
            <div>
              <h4 className="text-sm font-semibold text-primary uppercase tracking-wider flex items-center gap-2 mb-2">
                <Swords className="w-4 h-4" />
                Offense (Rotated)
              </h4>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2">
                {offenseDepth.map(depth => (
                  <DepthChartCard
                    key={depth.position}
                    position={depth.position}
                    first={depth.second}
                    second={depth.third}
                    third={depth.first}
                    outPlayers={outPlayers}
                    onMarkOut={handleMarkOut}
                    captain={captain}
                  />
                ))}
              </div>
            </div>

            <div>
              <h4 className="text-sm font-semibold text-primary uppercase tracking-wider flex items-center gap-2 mb-2">
                <Shield className="w-4 h-4" />
                Defense (Rotated)
              </h4>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-2">
                {defenseDepth.map(depth => (
                  <DepthChartCard
                    key={depth.position}
                    position={depth.position}
                    first={depth.second}
                    second={depth.third}
                    third={depth.first}
                    outPlayers={outPlayers}
                    onMarkOut={handleMarkOut}
                    captain={captain}
                  />
                ))}
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </CardContent>

      {/* Mark Out Dialog */}
      <Dialog open={!!markingOut} onOpenChange={() => setMarkingOut(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Mark Player as Out</DialogTitle>
          </DialogHeader>
          {markingOut && (
            <div className="space-y-4">
              <p>
                <strong>#{markingOut.jersey_number} {markingOut.name}</strong> will be marked as unavailable for this game.
              </p>
              <div className="space-y-2">
                <Label htmlFor="reason">Reason (optional)</Label>
                <Input
                  id="reason"
                  placeholder="Tired, injury, no-show..."
                  value={outReason}
                  onChange={(e) => setOutReason(e.target.value)}
                />
              </div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setMarkingOut(null)}>Cancel</Button>
            <Button variant="destructive" onClick={confirmMarkOut}>Mark Out</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}
