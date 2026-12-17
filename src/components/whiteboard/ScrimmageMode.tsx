import { useState, useMemo, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Users, Swords, Shield, RotateCw, Save, Shuffle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

interface Player {
  id: string;
  name: string;
  lastName?: string;
  jerseyNumber: number;
  position?: string;
}

interface ScrimmageLineup {
  offense: { position: string; playerId: string; playerName: string }[];
  defense: { position: string; playerId: string; playerName: string }[];
}

interface ScrimmageModeProps {
  players: Player[];
  onLineupChange: (lineup: ScrimmageLineup) => void;
  onSave?: (name: string, lineup: ScrimmageLineup) => void;
  savedConfigs?: { id: string; name: string; lineup: ScrimmageLineup }[];
  onLoadConfig?: (config: { id: string; name: string; lineup: ScrimmageLineup }) => void;
}

const OFFENSE_POSITIONS = ['QB', 'C', 'RB', 'WR1', 'WR2'];
const DEFENSE_POSITIONS = ['Rusher', 'LB', 'Safety', 'CB1', 'CB2'];

export function ScrimmageMode({
  players,
  onLineupChange,
  onSave,
  savedConfigs = [],
  onLoadConfig,
}: ScrimmageModeProps) {
  const [showSetupDialog, setShowSetupDialog] = useState(false);
  const [offenseLineup, setOffenseLineup] = useState<Map<string, string>>(new Map());
  const [defenseLineup, setDefenseLineup] = useState<Map<string, string>>(new Map());
  const [configName, setConfigName] = useState('');
  const [currentSide, setCurrentSide] = useState<'offense' | 'defense'>('offense');

  // Get available players (not assigned to any position)
  const getAvailablePlayers = useCallback((excludeLineup: Map<string, string>) => {
    const assignedIds = new Set(excludeLineup.values());
    return players.filter(p => !assignedIds.has(p.id));
  }, [players]);

  // Assign player to position
  const assignPlayer = useCallback((side: 'offense' | 'defense', position: string, playerId: string) => {
    if (side === 'offense') {
      setOffenseLineup(prev => {
        const next = new Map(prev);
        if (playerId) {
          next.set(position, playerId);
        } else {
          next.delete(position);
        }
        return next;
      });
    } else {
      setDefenseLineup(prev => {
        const next = new Map(prev);
        if (playerId) {
          next.set(position, playerId);
        } else {
          next.delete(position);
        }
        return next;
      });
    }
  }, []);

  // Get player by ID
  const getPlayerById = useCallback((id: string) => {
    return players.find(p => p.id === id);
  }, [players]);

  // Auto-assign random players
  const autoAssign = useCallback((side: 'offense' | 'defense') => {
    const positions = side === 'offense' ? OFFENSE_POSITIONS : DEFENSE_POSITIONS;
    const otherLineup = side === 'offense' ? defenseLineup : offenseLineup;
    const available = getAvailablePlayers(otherLineup);
    
    const shuffled = [...available].sort(() => Math.random() - 0.5);
    const newLineup = new Map<string, string>();
    
    positions.forEach((pos, i) => {
      if (shuffled[i]) {
        newLineup.set(pos, shuffled[i].id);
      }
    });

    if (side === 'offense') {
      setOffenseLineup(newLineup);
    } else {
      setDefenseLineup(newLineup);
    }

    toast.success(`${side} lineup randomized`);
  }, [getAvailablePlayers, offenseLineup, defenseLineup]);

  // Swap offense and defense
  const swapSides = useCallback(() => {
    const tempOffense = new Map(offenseLineup);
    setOffenseLineup(defenseLineup);
    setDefenseLineup(tempOffense);
    toast.info('Teams swapped');
  }, [offenseLineup, defenseLineup]);

  // Apply lineup
  const applyLineup = useCallback(() => {
    const offense = Array.from(offenseLineup.entries()).map(([position, playerId]) => {
      const player = getPlayerById(playerId);
      return {
        position,
        playerId,
        playerName: player ? `${player.name} ${player.lastName || ''}`.trim() : 'Unknown',
      };
    });

    const defense = Array.from(defenseLineup.entries()).map(([position, playerId]) => {
      const player = getPlayerById(playerId);
      return {
        position,
        playerId,
        playerName: player ? `${player.name} ${player.lastName || ''}`.trim() : 'Unknown',
      };
    });

    onLineupChange({ offense, defense });
    setShowSetupDialog(false);
    toast.success('Scrimmage lineup applied');
  }, [offenseLineup, defenseLineup, getPlayerById, onLineupChange]);

  // Save configuration
  const handleSave = useCallback(() => {
    if (!configName.trim() || !onSave) return;

    const offense = Array.from(offenseLineup.entries()).map(([position, playerId]) => {
      const player = getPlayerById(playerId);
      return {
        position,
        playerId,
        playerName: player ? `${player.name} ${player.lastName || ''}`.trim() : 'Unknown',
      };
    });

    const defense = Array.from(defenseLineup.entries()).map(([position, playerId]) => {
      const player = getPlayerById(playerId);
      return {
        position,
        playerId,
        playerName: player ? `${player.name} ${player.lastName || ''}`.trim() : 'Unknown',
      };
    });

    onSave(configName, { offense, defense });
    setConfigName('');
    toast.success(`Saved: ${configName}`);
  }, [configName, offenseLineup, defenseLineup, getPlayerById, onSave]);

  // Render position slot
  const renderPositionSlot = (side: 'offense' | 'defense', position: string) => {
    const lineup = side === 'offense' ? offenseLineup : defenseLineup;
    const playerId = lineup.get(position);
    const player = playerId ? getPlayerById(playerId) : null;
    const otherLineup = side === 'offense' ? defenseLineup : offenseLineup;
    const available = getAvailablePlayers(otherLineup);

    return (
      <div key={position} className="flex items-center gap-2 p-2 rounded-lg border bg-card">
        <Badge 
          variant="outline" 
          className={cn(
            "w-12 justify-center",
            side === 'offense' ? "bg-blue-500/20 text-blue-400" : "bg-red-500/20 text-red-400"
          )}
        >
          {position}
        </Badge>
        <Select
          value={playerId || ''}
          onValueChange={(id) => assignPlayer(side, position, id)}
        >
          <SelectTrigger className="flex-1 h-8">
            <SelectValue placeholder="Select player..." />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="">Unassigned</SelectItem>
            {player && (
              <SelectItem value={player.id}>
                #{player.jerseyNumber} {player.name} {player.lastName || ''}
              </SelectItem>
            )}
            {available.map(p => (
              <SelectItem key={p.id} value={p.id}>
                #{p.jerseyNumber} {p.name} {p.lastName || ''}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
    );
  };

  return (
    <>
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <Users className="w-4 h-4 text-primary" />
            Scrimmage Mode
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-xs text-muted-foreground">
            Set up an internal team scrimmage with players on both sides
          </p>

          <Button 
            className="w-full gap-2"
            onClick={() => setShowSetupDialog(true)}
          >
            <Swords className="w-4 h-4" />
            Setup Scrimmage
          </Button>

          {savedConfigs.length > 0 && (
            <div className="space-y-1">
              <Label className="text-xs">Quick Load:</Label>
              <div className="flex flex-wrap gap-1">
                {savedConfigs.slice(0, 3).map(config => (
                  <Button
                    key={config.id}
                    variant="outline"
                    size="sm"
                    className="text-xs h-7"
                    onClick={() => onLoadConfig?.(config)}
                  >
                    {config.name}
                  </Button>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Setup Dialog */}
      <Dialog open={showSetupDialog} onOpenChange={setShowSetupDialog}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Users className="w-5 h-5" />
              Scrimmage Setup
            </DialogTitle>
            <DialogDescription>
              Assign players from your roster to offense and defense
            </DialogDescription>
          </DialogHeader>

          <div className="flex-1 overflow-hidden grid grid-cols-2 gap-4">
            {/* Offense Side */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Swords className="w-4 h-4 text-blue-500" />
                  <span className="font-medium text-sm">Offense</span>
                  <Badge variant="secondary" className="text-[10px]">
                    {offenseLineup.size}/{OFFENSE_POSITIONS.length}
                  </Badge>
                </div>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => autoAssign('offense')}
                    >
                      <Shuffle className="w-4 h-4" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Auto-assign random players</TooltipContent>
                </Tooltip>
              </div>
              <ScrollArea className="h-[280px] pr-2">
                <div className="space-y-1">
                  {OFFENSE_POSITIONS.map(pos => renderPositionSlot('offense', pos))}
                </div>
              </ScrollArea>
            </div>

            {/* Defense Side */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Shield className="w-4 h-4 text-red-500" />
                  <span className="font-medium text-sm">Defense</span>
                  <Badge variant="secondary" className="text-[10px]">
                    {defenseLineup.size}/{DEFENSE_POSITIONS.length}
                  </Badge>
                </div>
                <Tooltip>
                  <TooltipTrigger asChild>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      onClick={() => autoAssign('defense')}
                    >
                      <Shuffle className="w-4 h-4" />
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent>Auto-assign random players</TooltipContent>
                </Tooltip>
              </div>
              <ScrollArea className="h-[280px] pr-2">
                <div className="space-y-1">
                  {DEFENSE_POSITIONS.map(pos => renderPositionSlot('defense', pos))}
                </div>
              </ScrollArea>
            </div>
          </div>

          {/* Swap Button */}
          <div className="flex justify-center py-2">
            <Button variant="outline" size="sm" className="gap-2" onClick={swapSides}>
              <RotateCw className="w-4 h-4" />
              Swap Sides
            </Button>
          </div>

          {/* Save Config */}
          {onSave && (
            <div className="flex items-center gap-2 pt-2 border-t">
              <Input
                placeholder="Configuration name..."
                value={configName}
                onChange={(e) => setConfigName(e.target.value)}
                className="flex-1"
              />
              <Button
                variant="outline"
                size="sm"
                onClick={handleSave}
                disabled={!configName.trim()}
              >
                <Save className="w-4 h-4 mr-1" />
                Save
              </Button>
            </div>
          )}

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowSetupDialog(false)}>
              Cancel
            </Button>
            <Button 
              onClick={applyLineup}
              disabled={offenseLineup.size === 0 && defenseLineup.size === 0}
            >
              Apply Lineup
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
