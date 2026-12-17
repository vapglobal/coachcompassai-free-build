import { useState, useMemo } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Checkbox } from '@/components/ui/checkbox';
import { Slider } from '@/components/ui/slider';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { User, Users, Play, Pause, RotateCcw, Eye, EyeOff } from 'lucide-react';
import { FieldPosition, PlayerRoute, POSITION_COLORS } from '@/types/playbook';

interface IndividualPlayerPlaybackProps {
  positions: FieldPosition[];
  routes: PlayerRoute[];
  selectedPlayers: string[];
  onSelectedPlayersChange: (players: string[]) => void;
  playbackMode: 'all' | 'selected' | 'sequential';
  onPlaybackModeChange: (mode: 'all' | 'selected' | 'sequential') => void;
  isPlaying: boolean;
  onPlayPause: () => void;
  onReset: () => void;
  currentSequentialIndex?: number;
}

export function IndividualPlayerPlayback({
  positions,
  routes,
  selectedPlayers,
  onSelectedPlayersChange,
  playbackMode,
  onPlaybackModeChange,
  isPlaying,
  onPlayPause,
  onReset,
  currentSequentialIndex = 0,
}: IndividualPlayerPlaybackProps) {
  const [showGhosts, setShowGhosts] = useState(true);

  // Players with routes
  const playersWithRoutes = useMemo(() => {
    return positions.filter(pos => 
      routes.some(r => r.player === pos.position)
    );
  }, [positions, routes]);

  // Toggle player selection
  const togglePlayer = (position: string) => {
    if (selectedPlayers.includes(position)) {
      onSelectedPlayersChange(selectedPlayers.filter(p => p !== position));
    } else {
      onSelectedPlayersChange([...selectedPlayers, position]);
    }
  };

  // Select all players
  const selectAll = () => {
    onSelectedPlayersChange(playersWithRoutes.map(p => p.position));
  };

  // Clear selection
  const clearSelection = () => {
    onSelectedPlayersChange([]);
  };

  // Select single player for teaching mode
  const selectSingle = (position: string) => {
    onSelectedPlayersChange([position]);
    onPlaybackModeChange('selected');
  };

  return (
    <div className="bg-card border rounded-lg p-3 space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <User className="w-4 h-4 text-primary" />
          <h4 className="font-medium text-sm">Player Playback</h4>
        </div>
        <Badge variant="outline" className="text-xs">
          {selectedPlayers.length}/{playersWithRoutes.length}
        </Badge>
      </div>

      {/* Playback Mode Toggle */}
      <div className="flex gap-1">
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant={playbackMode === 'all' ? 'default' : 'outline'}
              size="sm"
              className="flex-1 text-xs h-8"
              onClick={() => onPlaybackModeChange('all')}
            >
              <Users className="w-3 h-3 mr-1" />
              All
            </Button>
          </TooltipTrigger>
          <TooltipContent>Animate all players together</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant={playbackMode === 'selected' ? 'default' : 'outline'}
              size="sm"
              className="flex-1 text-xs h-8"
              onClick={() => onPlaybackModeChange('selected')}
              disabled={selectedPlayers.length === 0}
            >
              <User className="w-3 h-3 mr-1" />
              Selected
            </Button>
          </TooltipTrigger>
          <TooltipContent>Animate only selected players</TooltipContent>
        </Tooltip>

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant={playbackMode === 'sequential' ? 'default' : 'outline'}
              size="sm"
              className="flex-1 text-xs h-8"
              onClick={() => onPlaybackModeChange('sequential')}
            >
              <span className="font-mono mr-1">1→2</span>
              Seq
            </Button>
          </TooltipTrigger>
          <TooltipContent>Animate one player at a time (teaching mode)</TooltipContent>
        </Tooltip>
      </div>

      {/* Player Selection Grid */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <Label className="text-xs text-muted-foreground">Select Players:</Label>
          <div className="flex gap-1">
            <Button variant="ghost" size="sm" className="h-6 text-xs px-2" onClick={selectAll}>
              All
            </Button>
            <Button variant="ghost" size="sm" className="h-6 text-xs px-2" onClick={clearSelection}>
              None
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1">
          {playersWithRoutes.map((pos, index) => {
            const route = routes.find(r => r.player === pos.position);
            const isSelected = selectedPlayers.includes(pos.position);
            const isSequentialActive = playbackMode === 'sequential' && index === currentSequentialIndex;
            const color = POSITION_COLORS[pos.position] || route?.color || '#888';

            return (
              <button
                key={pos.position}
                onClick={() => togglePlayer(pos.position)}
                onDoubleClick={() => selectSingle(pos.position)}
                className={cn(
                  "flex items-center gap-2 p-2 rounded-lg border text-left transition-all",
                  isSelected && "border-primary bg-primary/10",
                  isSequentialActive && "ring-2 ring-primary animate-pulse",
                  !isSelected && "opacity-60 hover:opacity-100"
                )}
              >
                <div
                  className="w-4 h-4 rounded-full shrink-0"
                  style={{ backgroundColor: color }}
                />
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium truncate">
                    {pos.position}
                  </div>
                  {pos.playerName && (
                    <div className="text-[10px] text-muted-foreground truncate">
                      {pos.playerName}
                    </div>
                  )}
                </div>
                {isSelected && (
                  <Eye className="w-3 h-3 text-primary shrink-0" />
                )}
              </button>
            );
          })}
        </div>

        {playersWithRoutes.length === 0 && (
          <p className="text-xs text-muted-foreground text-center py-4">
            No players have routes assigned
          </p>
        )}
      </div>

      {/* Ghost Players Toggle */}
      <div className="flex items-center justify-between pt-2 border-t">
        <Label htmlFor="show-ghosts" className="text-xs text-muted-foreground">
          Show unselected players (ghosts)
        </Label>
        <Switch
          id="show-ghosts"
          checked={showGhosts}
          onCheckedChange={setShowGhosts}
        />
      </div>

      {/* Playback Controls */}
      <div className="flex items-center justify-center gap-2 pt-2 border-t">
        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8"
          onClick={onReset}
        >
          <RotateCcw className="w-4 h-4" />
        </Button>

        <Button
          size="default"
          className={cn(
            "gap-2 min-w-[100px]",
            isPlaying && "bg-orange-500 hover:bg-orange-600"
          )}
          onClick={onPlayPause}
        >
          {isPlaying ? (
            <>
              <Pause className="w-4 h-4" />
              Pause
            </>
          ) : (
            <>
              <Play className="w-4 h-4" />
              Play
            </>
          )}
        </Button>
      </div>

      {/* Teaching Mode Tip */}
      {playbackMode === 'selected' && selectedPlayers.length === 1 && (
        <p className="text-[10px] text-center text-muted-foreground bg-muted/50 rounded p-2">
          🎓 Teaching Mode: Double-tap any player to isolate their route
        </p>
      )}

      {playbackMode === 'sequential' && (
        <p className="text-[10px] text-center text-muted-foreground bg-muted/50 rounded p-2">
          📚 Sequential Mode: Players animate one at a time. Currently showing: {playersWithRoutes[currentSequentialIndex]?.position || 'None'}
        </p>
      )}
    </div>
  );
}
