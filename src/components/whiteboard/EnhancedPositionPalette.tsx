import { POSITION_COLORS, OFFENSIVE_POSITIONS, DEFENSIVE_POSITIONS, PlayType, FieldPosition } from '@/types/playbook';
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { Check, Plus } from 'lucide-react';

interface EnhancedPositionPaletteProps {
  playType: PlayType;
  onPositionAdd: (position: string) => void;
  currentPositions: FieldPosition[];
  disabled?: boolean;
}

const POSITION_DESCRIPTIONS: Record<string, string> = {
  QB: 'Quarterback - throws the ball',
  C: 'Center - snaps to QB, blocks',
  RB: 'Running Back - runs or catches',
  WR1: 'Wide Receiver 1 - primary target',
  WR2: 'Wide Receiver 2 - secondary target',
  WR3: 'Wide Receiver 3 - slot receiver',
  Rusher: 'Pass Rusher - rushes the QB',
  LB: 'Linebacker - covers middle',
  Safety: 'Safety - deep coverage',
  CB1: 'Cornerback 1 - covers WR1',
  CB2: 'Cornerback 2 - covers WR2',
  CB3: 'Cornerback 3 - covers slot',
};

export function EnhancedPositionPalette({ 
  playType, 
  onPositionAdd, 
  currentPositions,
  disabled 
}: EnhancedPositionPaletteProps) {
  const positions = playType === 'offense' ? OFFENSIVE_POSITIONS : DEFENSIVE_POSITIONS;
  const placedPositions = currentPositions.map(p => p.position);

  return (
    <TooltipProvider delayDuration={200}>
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium">
            {playType === 'offense' ? '🏈 Offense' : '🛡️ Defense'} Positions
          </p>
          <span className="text-xs text-muted-foreground">
            {placedPositions.length}/{positions.length} on field
          </span>
        </div>
        
        <div className="flex flex-wrap gap-2">
          {positions.map((pos) => {
            const isPlaced = placedPositions.includes(pos);
            
            return (
              <Tooltip key={pos}>
                <TooltipTrigger asChild>
                  <button
                    onClick={() => !isPlaced && onPositionAdd(pos)}
                    disabled={disabled || isPlaced}
                    className={cn(
                      "relative w-14 h-14 rounded-full flex items-center justify-center",
                      "text-xs font-bold border-2 transition-all",
                      !isPlaced && !disabled && "hover:scale-110 active:scale-95 cursor-pointer",
                      isPlaced && "opacity-50 cursor-not-allowed",
                      disabled && "opacity-30 cursor-not-allowed"
                    )}
                    style={{
                      backgroundColor: POSITION_COLORS[pos],
                      borderColor: isPlaced ? '#22c55e' : '#000',
                      color: pos === 'QB' ? '#000' : '#FFF',
                    }}
                  >
                    {pos}
                    {isPlaced && (
                      <div className="absolute -top-1 -right-1 w-5 h-5 bg-success rounded-full flex items-center justify-center">
                        <Check className="w-3 h-3 text-white" />
                      </div>
                    )}
                    {!isPlaced && (
                      <div className="absolute -bottom-1 -right-1 w-4 h-4 bg-primary rounded-full flex items-center justify-center">
                        <Plus className="w-3 h-3 text-white" />
                      </div>
                    )}
                  </button>
                </TooltipTrigger>
                <TooltipContent side="top">
                  <p className="font-semibold">{pos}</p>
                  <p className="text-xs text-muted-foreground">{POSITION_DESCRIPTIONS[pos]}</p>
                  {isPlaced && (
                    <p className="text-xs text-success mt-1">✓ Already on field</p>
                  )}
                </TooltipContent>
              </Tooltip>
            );
          })}
        </div>
        
        <p className="text-[10px] text-muted-foreground">
          Click to add • Drag on field to position • Tap player to assign route
        </p>
      </div>
    </TooltipProvider>
  );
}
