import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { WhiteboardMode } from './MobileWhiteboardToolbar';
import { CompactPositionPalette } from './CompactPositionPalette';
import { CompactRouteSelector } from './CompactRouteSelector';
import { CompactDrawingTools } from './CompactDrawingTools';
import { FieldPosition, PlayType } from '@/types/playbook';
import { RouteTemplate } from '@/data/routeLibrary';
import { 
  Play, Pause, RotateCcw, SkipBack, SkipForward,
  Repeat, ChevronUp, ChevronDown, HelpCircle
} from 'lucide-react';

interface MobileBottomPanelProps {
  mode: WhiteboardMode;
  onModeChange: (mode: WhiteboardMode) => void;
  playType: PlayType;
  currentPositions: FieldPosition[];
  onPositionAdd: (position: string) => void;
  selectedRoute: RouteTemplate | null;
  onRouteSelect: (route: RouteTemplate | null) => void;
  drawingColor: string;
  onDrawingColorChange: (color: string) => void;
  onClearDrawings: () => void;
  // Animation
  hasRoutes: boolean;
  isAnimating: boolean;
  onPlayPause: () => void;
  onReset: () => void;
  animationProgress: number;
  onProgressChange: (progress: number) => void;
  animationSpeed: number;
  onSpeedChange: (speed: number) => void;
  loop: boolean;
  onLoopChange: (loop: boolean) => void;
  isFullscreen?: boolean;
}

const SPEEDS = [
  { value: 0.5, label: '½×' },
  { value: 1, label: '1×' },
  { value: 1.5, label: '1.5×' },
  { value: 2, label: '2×' },
];

export function MobileBottomPanel({
  mode,
  onModeChange,
  playType,
  currentPositions,
  onPositionAdd,
  selectedRoute,
  onRouteSelect,
  drawingColor,
  onDrawingColorChange,
  onClearDrawings,
  hasRoutes,
  isAnimating,
  onPlayPause,
  onReset,
  animationProgress,
  onProgressChange,
  animationSpeed,
  onSpeedChange,
  loop,
  onLoopChange,
  isFullscreen,
}: MobileBottomPanelProps) {
  const [expanded, setExpanded] = useState(true);

  // Auto-collapse in fullscreen to maximize field visibility
  const showContent = isFullscreen ? expanded : true;

  return (
    <div className={cn(
      "shrink-0 bg-background/95 backdrop-blur-sm border-t",
      isFullscreen && "absolute bottom-0 left-0 right-0 z-10"
    )}>
      {/* Collapse toggle in fullscreen */}
      {isFullscreen && (
        <button 
          onClick={() => setExpanded(!expanded)}
          className="w-full flex items-center justify-center gap-1 py-1 text-xs text-muted-foreground hover:text-foreground bg-muted/50"
        >
          {expanded ? (
            <>Hide <ChevronDown className="w-3 h-3" /></>
          ) : (
            <>Controls <ChevronUp className="w-3 h-3" /></>
          )}
        </button>
      )}

      {showContent && (
        <div className="p-2 space-y-2">
          {/* Position Mode */}
          {mode === 'position' && (
            <CompactPositionPalette
              playType={playType}
              onPositionAdd={onPositionAdd}
              currentPositions={currentPositions}
            />
          )}

          {/* Route Mode */}
          {mode === 'route' && (
            <CompactRouteSelector
              selectedRoute={selectedRoute}
              onRouteSelect={onRouteSelect}
            />
          )}

          {/* Draw Mode */}
          {mode === 'draw' && (
            <CompactDrawingTools
              drawingColor={drawingColor}
              onColorChange={onDrawingColorChange}
              onClearDrawings={onClearDrawings}
            />
          )}

          {/* Animate Mode */}
          {mode === 'animate' && hasRoutes && (
            <div className="flex flex-col gap-2 p-2 bg-card rounded-lg border">
              {/* Progress bar */}
              <div className="flex items-center gap-2">
                <span className="text-[10px] text-muted-foreground w-8">{Math.round(animationProgress * 100)}%</span>
                <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                  <div 
                    className="h-full bg-green-500 transition-all duration-100"
                    style={{ width: `${animationProgress * 100}%` }}
                  />
                </div>
              </div>

              {/* Controls */}
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1">
                  <Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={() => onProgressChange(Math.max(0, animationProgress - 0.1))}>
                    <SkipBack className="w-4 h-4" />
                  </Button>
                  <Button
                    variant={isAnimating ? 'default' : 'outline'}
                    size="sm"
                    onClick={onPlayPause}
                    className={cn(
                      "h-10 w-10 p-0 rounded-full",
                      isAnimating && "bg-green-500 hover:bg-green-600"
                    )}
                  >
                    {isAnimating ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
                  </Button>
                  <Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={() => onProgressChange(Math.min(1, animationProgress + 0.1))}>
                    <SkipForward className="w-4 h-4" />
                  </Button>
                  <Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={onReset}>
                    <RotateCcw className="w-4 h-4" />
                  </Button>
                  <Button
                    variant={loop ? 'default' : 'ghost'}
                    size="sm"
                    className="h-8 w-8 p-0"
                    onClick={() => onLoopChange(!loop)}
                  >
                    <Repeat className="w-4 h-4" />
                  </Button>
                </div>

                {/* Speed */}
                <div className="flex gap-0.5">
                  {SPEEDS.map((s) => (
                    <button
                      key={s.value}
                      onClick={() => onSpeedChange(s.value)}
                      className={cn(
                        "h-7 px-2 text-[10px] font-medium rounded transition-all",
                        animationSpeed === s.value
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted hover:bg-muted/80 text-muted-foreground"
                      )}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Animate Mode - No Routes */}
          {mode === 'animate' && !hasRoutes && (
            <div className="p-3 bg-muted/50 rounded-lg text-center text-sm text-muted-foreground">
              <HelpCircle className="w-5 h-5 mx-auto mb-1 opacity-50" />
              <p>Add routes first to animate</p>
              <Button 
                variant="link" 
                size="sm"
                onClick={() => onModeChange('route')}
              >
                Go to Route mode
              </Button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
