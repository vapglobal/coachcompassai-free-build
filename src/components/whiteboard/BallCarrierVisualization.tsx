import { useState, useEffect, useMemo } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { Target, ArrowRight, Eye, ChevronDown, ChevronUp } from 'lucide-react';

interface CheckdownTarget {
  position: string;
  playerName?: string;
  priority: number;
  routeType?: string;
}

interface BallCarrierVisualizationProps {
  positions: Array<{ position: string; playerName?: string }>;
  currentCarrier?: string;
  checkdownPriorities: CheckdownTarget[];
  onCheckdownChange: (priorities: CheckdownTarget[]) => void;
  showBallGlow: boolean;
  onShowBallGlowChange: (show: boolean) => void;
  animationProgress: number;
}

// Ball possession sequence for standard plays
const POSSESSION_SEQUENCE = ['C', 'QB', 'RB', 'WR1', 'WR2', 'WR3'];

export function BallCarrierVisualization({
  positions,
  currentCarrier,
  checkdownPriorities,
  onCheckdownChange,
  showBallGlow,
  onShowBallGlowChange,
  animationProgress,
}: BallCarrierVisualizationProps) {
  const [expanded, setExpanded] = useState(false);

  // Receivers available for checkdown assignment
  const receivers = useMemo(() => {
    return positions.filter(p => 
      ['WR1', 'WR2', 'WR3', 'RB'].includes(p.position)
    );
  }, [positions]);

  // Calculate current ball carrier based on animation progress
  const activeBallCarrier = useMemo(() => {
    if (animationProgress < 0.1) return 'C'; // Snap
    if (animationProgress < 0.25) return 'QB'; // QB has ball
    
    // After 25% progress, ball could be with any receiver based on play design
    if (checkdownPriorities.length > 0 && animationProgress > 0.4) {
      // Show current target based on progress
      const progressIndex = Math.floor((animationProgress - 0.4) / 0.2);
      const targetIndex = Math.min(progressIndex, checkdownPriorities.length - 1);
      return checkdownPriorities[targetIndex]?.position || 'QB';
    }
    
    return currentCarrier || 'QB';
  }, [animationProgress, currentCarrier, checkdownPriorities]);

  // Move priority up
  const movePriorityUp = (index: number) => {
    if (index === 0) return;
    const newPriorities = [...checkdownPriorities];
    [newPriorities[index - 1], newPriorities[index]] = [newPriorities[index], newPriorities[index - 1]];
    // Update priority numbers
    newPriorities.forEach((p, i) => p.priority = i + 1);
    onCheckdownChange(newPriorities);
  };

  // Move priority down
  const movePriorityDown = (index: number) => {
    if (index === checkdownPriorities.length - 1) return;
    const newPriorities = [...checkdownPriorities];
    [newPriorities[index], newPriorities[index + 1]] = [newPriorities[index + 1], newPriorities[index]];
    // Update priority numbers
    newPriorities.forEach((p, i) => p.priority = i + 1);
    onCheckdownChange(newPriorities);
  };

  // Add receiver to checkdown
  const addToCheckdown = (position: string, playerName?: string) => {
    if (checkdownPriorities.some(p => p.position === position)) return;
    
    const newPriority: CheckdownTarget = {
      position,
      playerName,
      priority: checkdownPriorities.length + 1,
    };
    onCheckdownChange([...checkdownPriorities, newPriority]);
  };

  // Remove from checkdown
  const removeFromCheckdown = (position: string) => {
    const filtered = checkdownPriorities.filter(p => p.position !== position);
    filtered.forEach((p, i) => p.priority = i + 1);
    onCheckdownChange(filtered);
  };

  // Auto-assign default checkdown order
  const autoAssignCheckdowns = () => {
    const defaultOrder: CheckdownTarget[] = receivers.map((r, i) => ({
      position: r.position,
      playerName: r.playerName,
      priority: i + 1,
    }));
    onCheckdownChange(defaultOrder);
  };

  return (
    <div className="bg-card border rounded-lg p-3 space-y-3">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Target className="w-4 h-4 text-primary" />
          <h4 className="font-medium text-sm">Ball Carrier & Checkdowns</h4>
        </div>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </Button>
      </div>

      {/* Ball Glow Toggle */}
      <div className="flex items-center justify-between">
        <Label htmlFor="ball-glow" className="text-xs text-muted-foreground">
          Highlight ball carrier (glow)
        </Label>
        <Switch
          id="ball-glow"
          checked={showBallGlow}
          onCheckedChange={onShowBallGlowChange}
        />
      </div>

      {/* Current Carrier Display */}
      <div className="flex items-center gap-2">
        <span className="text-xs text-muted-foreground">Current:</span>
        <Badge 
          variant={showBallGlow ? "default" : "secondary"}
          className={cn(
            "transition-all",
            showBallGlow && "animate-pulse shadow-lg shadow-primary/50"
          )}
        >
          🏈 {activeBallCarrier}
        </Badge>
        
        {/* Possession sequence visualization */}
        <div className="flex items-center gap-1 ml-auto">
          {POSSESSION_SEQUENCE.slice(0, 3).map((pos, i) => (
            <span key={pos} className="flex items-center">
              <span className={cn(
                "text-[10px] px-1 py-0.5 rounded",
                pos === activeBallCarrier ? "bg-primary text-primary-foreground font-bold" : "text-muted-foreground"
              )}>
                {pos}
              </span>
              {i < 2 && <ArrowRight className="w-3 h-3 text-muted-foreground" />}
            </span>
          ))}
        </div>
      </div>

      {/* Expanded Section: Checkdown Priorities */}
      {expanded && (
        <div className="space-y-3 pt-2 border-t">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium">Checkdown Priority Order</span>
            <Button variant="outline" size="sm" className="h-6 text-xs" onClick={autoAssignCheckdowns}>
              Auto-assign
            </Button>
          </div>

          {/* Priority List */}
          {checkdownPriorities.length > 0 ? (
            <div className="space-y-1">
              {checkdownPriorities.map((target, index) => (
                <div
                  key={target.position}
                  className={cn(
                    "flex items-center gap-2 p-2 rounded-lg border text-sm",
                    target.position === activeBallCarrier && "bg-primary/10 border-primary"
                  )}
                >
                  <Badge variant="outline" className="w-6 h-6 p-0 flex items-center justify-center text-xs">
                    {target.priority}
                  </Badge>
                  <span className="font-medium flex-1">
                    {target.position}
                    {target.playerName && (
                      <span className="text-muted-foreground font-normal ml-1">
                        ({target.playerName})
                      </span>
                    )}
                  </span>
                  
                  {/* Move buttons */}
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6"
                      onClick={() => movePriorityUp(index)}
                      disabled={index === 0}
                    >
                      <ChevronUp className="w-3 h-3" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6"
                      onClick={() => movePriorityDown(index)}
                      disabled={index === checkdownPriorities.length - 1}
                    >
                      <ChevronDown className="w-3 h-3" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-6 w-6 text-destructive"
                      onClick={() => removeFromCheckdown(target.position)}
                    >
                      ×
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground text-center py-2">
              No checkdown order set. Add receivers below.
            </p>
          )}

          {/* Available Receivers */}
          <div className="space-y-1">
            <span className="text-xs text-muted-foreground">Add to checkdown:</span>
            <div className="flex flex-wrap gap-1">
              {receivers
                .filter(r => !checkdownPriorities.some(p => p.position === r.position))
                .map(receiver => (
                  <Tooltip key={receiver.position}>
                    <TooltipTrigger asChild>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-7 text-xs"
                        onClick={() => addToCheckdown(receiver.position, receiver.playerName)}
                      >
                        + {receiver.position}
                      </Button>
                    </TooltipTrigger>
                    <TooltipContent>
                      Add {receiver.playerName || receiver.position} to checkdown list
                    </TooltipContent>
                  </Tooltip>
                ))}
            </div>
          </div>

          {/* Visual explanation */}
          <p className="text-[10px] text-muted-foreground">
            During animation, the highlighted receiver shows who QB is looking at in order.
            If #1 is covered, focus shifts to #2, etc.
          </p>
        </div>
      )}
    </div>
  );
}
