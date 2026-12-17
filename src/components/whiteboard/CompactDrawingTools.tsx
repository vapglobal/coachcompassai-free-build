import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from '@/components/ui/tooltip';
import { Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface CompactDrawingToolsProps {
  drawingColor: string;
  onColorChange: (color: string) => void;
  onClearDrawings: () => void;
}

const COLORS = [
  '#FF1493', // Hot pink
  '#FFD700', // Gold
  '#00FF00', // Green
  '#00BFFF', // Light blue
  '#FF4444', // Red
  '#FFFFFF', // White
];

export function CompactDrawingTools({
  drawingColor,
  onColorChange,
  onClearDrawings,
}: CompactDrawingToolsProps) {
  return (
    <TooltipProvider delayDuration={100}>
      <div className="flex items-center gap-1.5 p-2 bg-card/95 backdrop-blur-sm rounded-lg border">
        <span className="text-[10px] font-medium text-muted-foreground whitespace-nowrap px-1">
          ✏️ Draw:
        </span>
        
        <div className="flex items-center gap-1">
          {COLORS.map((color) => (
            <button
              key={color}
              onClick={() => onColorChange(color)}
              className={cn(
                "w-7 h-7 rounded-full border-2 transition-transform touch-manipulation",
                "hover:scale-110 active:scale-95",
                drawingColor === color ? "border-foreground scale-110 ring-2 ring-foreground/30" : "border-transparent"
              )}
              style={{ backgroundColor: color }}
            />
          ))}
        </div>

        <div className="w-px h-6 bg-border mx-1" />

        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              variant="ghost"
              size="sm"
              onClick={onClearDrawings}
              className="h-8 w-8 p-0"
            >
              <Trash2 className="w-4 h-4" />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Clear Drawings</TooltipContent>
        </Tooltip>
        
        <span className="text-[10px] text-muted-foreground ml-1">
          Drag to draw
        </span>
      </div>
    </TooltipProvider>
  );
}
