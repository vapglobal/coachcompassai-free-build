import { Button } from '@/components/ui/button';
import { Pencil, Eraser, Trash2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface DrawingToolsProps {
  isDrawingMode: boolean;
  onDrawingModeChange: (enabled: boolean) => void;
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
  '#9B59B6', // Purple
];

export function DrawingTools({
  isDrawingMode,
  onDrawingModeChange,
  drawingColor,
  onColorChange,
  onClearDrawings,
}: DrawingToolsProps) {
  return (
    <div className="flex items-center gap-3 p-3 bg-card rounded-lg border">
      {/* Drawing mode toggle */}
      <Button
        variant={isDrawingMode ? 'default' : 'outline'}
        size="sm"
        onClick={() => onDrawingModeChange(!isDrawingMode)}
        className="gap-2"
      >
        <Pencil className="w-4 h-4" />
        Draw
      </Button>

      {/* Color palette */}
      {isDrawingMode && (
        <div className="flex items-center gap-1">
          {COLORS.map((color) => (
            <button
              key={color}
              onClick={() => onColorChange(color)}
              className={cn(
                "w-6 h-6 rounded-full border-2 transition-transform hover:scale-110",
                drawingColor === color ? "border-foreground scale-110" : "border-transparent"
              )}
              style={{ backgroundColor: color }}
            />
          ))}
        </div>
      )}

      {/* Clear drawings */}
      <Button
        variant="outline"
        size="sm"
        onClick={onClearDrawings}
        className="gap-2 ml-auto"
      >
        <Trash2 className="w-4 h-4" />
        Clear
      </Button>
    </div>
  );
}
