import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { 
  Move, Route, Play, Pencil, Save, Trash2, 
  Swords, Shield, RotateCcw, Pause, FastForward,
  Undo2, Maximize, Minimize
} from 'lucide-react';

export type WhiteboardMode = 'position' | 'route' | 'animate' | 'draw';

interface CompactToolbarProps {
  mode: WhiteboardMode;
  onModeChange: (mode: WhiteboardMode) => void;
  playType: 'offense' | 'defense';
  onPlayTypeChange: (type: 'offense' | 'defense') => void;
  hasPositions: boolean;
  hasRoutes: boolean;
  isAnimating: boolean;
  onPlayPause: () => void;
  onReset: () => void;
  onSave: () => void;
  onClear: () => void;
  onUndo?: () => void;
  isFullscreen?: boolean;
  onToggleFullscreen?: () => void;
}

const MODE_CONFIG: Record<WhiteboardMode, {
  icon: typeof Move;
  label: string;
  shortcut: string;
}> = {
  position: { icon: Move, label: 'Move', shortcut: '1' },
  route: { icon: Route, label: 'Route', shortcut: '2' },
  animate: { icon: Play, label: 'Play', shortcut: '3' },
  draw: { icon: Pencil, label: 'Draw', shortcut: '4' },
};

export function CompactToolbar({
  mode,
  onModeChange,
  playType,
  onPlayTypeChange,
  hasPositions,
  hasRoutes,
  isAnimating,
  onPlayPause,
  onReset,
  onSave,
  onClear,
  onUndo,
  isFullscreen,
  onToggleFullscreen,
}: CompactToolbarProps) {
  return (
    <TooltipProvider delayDuration={100}>
      <div className="flex items-center gap-1 p-2 bg-card/95 backdrop-blur-sm rounded-lg border shadow-lg">
        {/* Play Type Toggle - Compact */}
        <div className="flex rounded-md overflow-hidden border mr-2">
          <Button
            variant={playType === 'offense' ? 'default' : 'ghost'}
            size="sm"
            className="h-8 px-2 rounded-none"
            onClick={() => onPlayTypeChange('offense')}
          >
            <Swords className="w-4 h-4" />
          </Button>
          <Button
            variant={playType === 'defense' ? 'default' : 'ghost'}
            size="sm"
            className="h-8 px-2 rounded-none border-l"
            onClick={() => onPlayTypeChange('defense')}
          >
            <Shield className="w-4 h-4" />
          </Button>
        </div>

        {/* Mode Buttons */}
        <div className="flex gap-0.5">
          {(Object.entries(MODE_CONFIG) as [WhiteboardMode, typeof MODE_CONFIG[WhiteboardMode]][]).map(([key, config]) => {
            const isActive = mode === key;
            const Icon = config.icon;
            const isDisabled = key === 'animate' && !hasRoutes;
            
            return (
              <Tooltip key={key}>
                <TooltipTrigger asChild>
                  <Button
                    variant={isActive ? 'default' : 'ghost'}
                    size="sm"
                    className={cn(
                      "h-8 w-8 p-0",
                      isActive && key === 'position' && "bg-blue-500 hover:bg-blue-600",
                      isActive && key === 'route' && "bg-orange-500 hover:bg-orange-600",
                      isActive && key === 'animate' && "bg-green-500 hover:bg-green-600",
                      isActive && key === 'draw' && "bg-pink-500 hover:bg-pink-600",
                    )}
                    onClick={() => !isDisabled && onModeChange(key)}
                    disabled={isDisabled}
                  >
                    <Icon className="w-4 h-4" />
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="bottom" className="text-xs">
                  <p>{config.label} ({config.shortcut})</p>
                </TooltipContent>
              </Tooltip>
            );
          })}
        </div>

        {/* Divider */}
        <div className="w-px h-6 bg-border mx-1" />

        {/* Animation Controls - Show when animating or in animate mode */}
        {(mode === 'animate' || isAnimating) && (
          <div className="flex gap-0.5">
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant={isAnimating ? 'default' : 'outline'}
                  size="sm"
                  className={cn("h-8 w-8 p-0", isAnimating && "bg-orange-500")}
                  onClick={onPlayPause}
                >
                  {isAnimating ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                </Button>
              </TooltipTrigger>
              <TooltipContent>{isAnimating ? 'Pause' : 'Play'}</TooltipContent>
            </Tooltip>
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={onReset}>
                  <RotateCcw className="w-4 h-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Reset</TooltipContent>
            </Tooltip>
          </div>
        )}

        {/* Spacer */}
        <div className="flex-1" />

        {/* Actions */}
        <div className="flex gap-0.5">
          {onUndo && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={onUndo}>
                  <Undo2 className="w-4 h-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Undo</TooltipContent>
            </Tooltip>
          )}
          <Tooltip>
            <TooltipTrigger asChild>
              <Button 
                variant="ghost" 
                size="sm" 
                className="h-8 w-8 p-0" 
                onClick={onClear}
              >
                <Trash2 className="w-4 h-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Clear Field</TooltipContent>
          </Tooltip>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button 
                variant="default" 
                size="sm" 
                className="h-8 gap-1 px-2"
                onClick={onSave}
                disabled={!hasPositions}
              >
                <Save className="w-4 h-4" />
                <span className="hidden sm:inline text-xs">Save</span>
              </Button>
            </TooltipTrigger>
            <TooltipContent>Save Play</TooltipContent>
          </Tooltip>
          
          {/* Fullscreen Toggle */}
          {onToggleFullscreen && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button 
                  variant="outline" 
                  size="sm" 
                  className="h-8 w-8 p-0"
                  onClick={onToggleFullscreen}
                >
                  {isFullscreen ? (
                    <Minimize className="w-4 h-4" />
                  ) : (
                    <Maximize className="w-4 h-4" />
                  )}
                </Button>
              </TooltipTrigger>
              <TooltipContent>{isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}</TooltipContent>
            </Tooltip>
          )}
        </div>
      </div>
    </TooltipProvider>
  );
}
