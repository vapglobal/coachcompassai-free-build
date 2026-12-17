import { useState, useEffect, useRef, useCallback } from 'react';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { Play, Pause, RotateCcw, SkipBack, SkipForward, Repeat, Users, Gauge } from 'lucide-react';
import { PlayerAnimationSpeed, calculateAnimationMultiplier } from '@/types/whiteboard';

interface EnhancedPlayAnimatorProps {
  isPlaying: boolean;
  onPlayPause: () => void;
  onReset: () => void;
  onProgressChange: (progress: number) => void;
  progress: number;
  speed: number;
  onSpeedChange: (speed: number) => void;
  loop?: boolean;
  onLoopChange?: (loop: boolean) => void;
  // NEW: Player-specific speed data
  playerSpeeds?: PlayerAnimationSpeed[];
  // NEW: Callback for per-player progress (for staggered animations)
  onPlayerProgressChange?: (playerProgress: Record<string, number>) => void;
}

const SPEEDS = [
  { value: 0.25, label: '¼×', description: 'Very slow - teaching mode' },
  { value: 0.5, label: '½×', description: 'Slow - walk through' },
  { value: 0.75, label: '¾×', description: 'Moderate - practice speed' },
  { value: 1, label: '1×', description: 'Normal - base speed' },
  { value: 1.5, label: '1.5×', description: 'Fast - game speed' },
  { value: 2, label: '2×', description: 'Very fast - quick review' },
  { value: 3, label: '3×', description: 'Fastest - rapid preview' },
];

export function EnhancedPlayAnimator({
  isPlaying,
  onPlayPause,
  onReset,
  onProgressChange,
  progress,
  speed,
  onSpeedChange,
  loop = false,
  onLoopChange,
  playerSpeeds = [],
  onPlayerProgressChange,
}: EnhancedPlayAnimatorProps) {
  const [showSpeedDetails, setShowSpeedDetails] = useState(false);
  const lastProgressRef = useRef(progress);

  // Calculate per-player progress based on their individual speed multipliers
  useEffect(() => {
    if (!onPlayerProgressChange || playerSpeeds.length === 0) return;

    const playerProgress: Record<string, number> = {};
    
    playerSpeeds.forEach((ps) => {
      // Players with higher speed finish their routes earlier (higher progress at same time)
      // Players with lower speed are behind (lower progress at same time)
      const adjustedProgress = Math.min(1, progress * ps.animationMultiplier);
      playerProgress[ps.playerId] = adjustedProgress;
    });

    onPlayerProgressChange(playerProgress);
  }, [progress, playerSpeeds, onPlayerProgressChange]);

  const stepBack = () => {
    onProgressChange(Math.max(0, progress - 0.1));
  };

  const stepForward = () => {
    onProgressChange(Math.min(1, progress + 0.1));
  };

  const currentSpeedInfo = SPEEDS.find(s => s.value === speed) || SPEEDS[3];

  // Calculate average team speed for display
  const avgTeamSpeed = playerSpeeds.length > 0
    ? (playerSpeeds.reduce((sum, p) => sum + p.baseSpeed, 0) / playerSpeeds.length).toFixed(1)
    : null;

  const fastestPlayer = playerSpeeds.length > 0
    ? playerSpeeds.reduce((fastest, p) => p.baseSpeed > fastest.baseSpeed ? p : fastest)
    : null;

  const slowestPlayer = playerSpeeds.length > 0
    ? playerSpeeds.reduce((slowest, p) => p.baseSpeed < slowest.baseSpeed ? p : slowest)
    : null;

  return (
    <div className="bg-card border rounded-lg p-4 space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="font-semibold text-sm flex items-center gap-2">
          <Play className="w-4 h-4 text-primary" />
          Play Animation
        </h3>
        <div className="flex items-center gap-2">
          {playerSpeeds.length > 0 && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Badge 
                  variant="outline" 
                  className="gap-1 cursor-help"
                  onClick={() => setShowSpeedDetails(!showSpeedDetails)}
                >
                  <Users className="w-3 h-3" />
                  Speed Sync
                </Badge>
              </TooltipTrigger>
              <TooltipContent>
                Player speeds are synced to their attributes
              </TooltipContent>
            </Tooltip>
          )}
          <Badge variant={isPlaying ? 'default' : 'secondary'}>
            {isPlaying ? 'Playing' : progress >= 1 ? 'Complete' : 'Paused'}
          </Badge>
        </div>
      </div>

      {/* Player Speed Details */}
      {showSpeedDetails && playerSpeeds.length > 0 && (
        <div className="p-3 bg-muted/50 rounded-lg space-y-2 text-xs">
          <div className="flex items-center justify-between">
            <span className="text-muted-foreground">Team Avg Speed:</span>
            <span className="font-mono font-bold">{avgTeamSpeed}/10</span>
          </div>
          {fastestPlayer && (
            <div className="flex items-center justify-between text-green-400">
              <span>Fastest:</span>
              <span>{fastestPlayer.playerName} ({fastestPlayer.baseSpeed})</span>
            </div>
          )}
          {slowestPlayer && fastestPlayer?.playerId !== slowestPlayer.playerId && (
            <div className="flex items-center justify-between text-orange-400">
              <span>Slowest:</span>
              <span>{slowestPlayer.playerName} ({slowestPlayer.baseSpeed})</span>
            </div>
          )}
          <div className="pt-2 border-t border-border">
            <div className="grid grid-cols-2 gap-1">
              {playerSpeeds.slice(0, 6).map((ps) => (
                <div 
                  key={ps.playerId} 
                  className={cn(
                    "flex items-center justify-between p-1 rounded",
                    ps.status !== 'healthy' && "bg-yellow-500/10"
                  )}
                >
                  <span className="truncate">{ps.playerName}</span>
                  <div className="flex items-center gap-1">
                    <Gauge className="w-3 h-3" />
                    <span className={cn(
                      ps.effectiveSpeed >= 8 ? "text-green-400" :
                      ps.effectiveSpeed >= 6 ? "text-yellow-400" :
                      "text-red-400"
                    )}>
                      {ps.effectiveSpeed.toFixed(1)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Timeline */}
      <div className="space-y-2">
        <div className="relative">
          <Slider
            value={[progress * 100]}
            onValueChange={([v]) => onProgressChange(v / 100)}
            max={100}
            step={1}
            className="w-full"
          />
          {/* Timeline markers */}
          <div className="absolute top-full mt-1 w-full flex justify-between text-[10px] text-muted-foreground">
            <span>Start</span>
            <span>25%</span>
            <span>50%</span>
            <span>75%</span>
            <span>End</span>
          </div>
        </div>
      </div>

      {/* Main Controls */}
      <div className="flex items-center justify-center gap-2 pt-2">
        <Button variant="outline" size="icon" onClick={stepBack} disabled={progress <= 0}>
          <SkipBack className="w-4 h-4" />
        </Button>

        <Button variant="outline" size="icon" onClick={onReset}>
          <RotateCcw className="w-4 h-4" />
        </Button>

        <Button
          size="lg"
          onClick={onPlayPause}
          className={cn(
            "gap-2 min-w-[120px]",
            isPlaying && "bg-orange-500 hover:bg-orange-600"
          )}
        >
          {isPlaying ? (
            <>
              <Pause className="w-5 h-5" />
              Pause
            </>
          ) : (
            <>
              <Play className="w-5 h-5" />
              {progress >= 1 ? 'Replay' : 'Play'}
            </>
          )}
        </Button>

        <Button variant="outline" size="icon" onClick={stepForward} disabled={progress >= 1}>
          <SkipForward className="w-4 h-4" />
        </Button>

        {onLoopChange && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant={loop ? 'default' : 'outline'}
                size="icon"
                onClick={() => onLoopChange(!loop)}
              >
                <Repeat className="w-4 h-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Loop animation continuously</TooltipContent>
          </Tooltip>
        )}
      </div>

      {/* Speed Controls */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Animation Speed</span>
          <Tooltip>
            <TooltipTrigger asChild>
              <span className="font-mono font-bold cursor-help">{speed}×</span>
            </TooltipTrigger>
            <TooltipContent>{currentSpeedInfo.description}</TooltipContent>
          </Tooltip>
        </div>
        <div className="flex gap-1">
          {SPEEDS.map((s) => (
            <Tooltip key={s.value}>
              <TooltipTrigger asChild>
                <button
                  onClick={() => onSpeedChange(s.value)}
                  className={cn(
                    "flex-1 px-2 py-1.5 text-xs font-medium rounded transition-all",
                    speed === s.value
                      ? "bg-primary text-primary-foreground"
                      : "bg-muted hover:bg-muted/80 text-muted-foreground"
                  )}
                >
                  {s.label}
                </button>
              </TooltipTrigger>
              <TooltipContent>{s.description}</TooltipContent>
            </Tooltip>
          ))}
        </div>
        <p className="text-[10px] text-muted-foreground text-center">
          {playerSpeeds.length > 0 
            ? "Player speeds are auto-adjusted based on their attributes"
            : "Slower speeds help players learn; faster speeds show game-time execution"}
        </p>
      </div>
    </div>
  );
}
