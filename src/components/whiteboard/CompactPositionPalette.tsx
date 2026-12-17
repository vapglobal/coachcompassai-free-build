import { POSITION_COLORS, OFFENSIVE_POSITIONS, DEFENSIVE_POSITIONS, PlayType, FieldPosition } from '@/types/playbook';
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { Check } from 'lucide-react';

interface CompactPositionPaletteProps {
  playType: PlayType;
  onPositionAdd: (position: string) => void;
  currentPositions: FieldPosition[];
  disabled?: boolean;
}

export function CompactPositionPalette({ 
  playType, 
  onPositionAdd, 
  currentPositions,
  disabled 
}: CompactPositionPaletteProps) {
  const positions = playType === 'offense' ? OFFENSIVE_POSITIONS : DEFENSIVE_POSITIONS;
  const placedPositions = currentPositions.map(p => p.position);

  return (
    <TooltipProvider delayDuration={100}>
      <div className="flex items-center gap-1.5 p-2 bg-card/95 backdrop-blur-sm rounded-lg border overflow-x-auto">
        <span className="text-[10px] font-medium text-muted-foreground whitespace-nowrap px-1">
          {playType === 'offense' ? '🏈' : '🛡️'} Add:
        </span>
        {positions.map((pos) => {
          const isPlaced = placedPositions.includes(pos);
          
          return (
            <Tooltip key={pos}>
              <TooltipTrigger asChild>
                <button
                  onClick={() => !isPlaced && onPositionAdd(pos)}
                  disabled={disabled || isPlaced}
                  className={cn(
                    "relative w-10 h-10 rounded-full flex items-center justify-center",
                    "text-[10px] font-bold border-2 transition-all touch-manipulation",
                    !isPlaced && !disabled && "hover:scale-110 active:scale-95",
                    isPlaced && "opacity-40 cursor-not-allowed",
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
                    <Check className="absolute -top-0.5 -right-0.5 w-3 h-3 bg-success rounded-full text-white p-0.5" />
                  )}
                </button>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="text-xs">
                {isPlaced ? `${pos} on field` : `Add ${pos}`}
              </TooltipContent>
            </Tooltip>
          );
        })}
      </div>
    </TooltipProvider>
  );
}
