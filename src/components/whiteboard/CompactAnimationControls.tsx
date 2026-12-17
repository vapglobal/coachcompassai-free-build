import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { Play, Pause, RotateCcw, Repeat, SkipBack, SkipForward } from 'lucide-react';

interface CompactAnimationControlsProps {
  isPlaying: boolean;
  onPlayPause: () => void;
  onReset: () => void;
  progress: number;
  onProgressChange: (progress: number) => void;
  speed: number;
  onSpeedChange: (speed: number) => void;
  loop?: boolean;
  onLoopChange?: (loop: boolean) => void;
}

const SPEEDS = [
  { value: 0.5, label: '½×' },
  { value: 1, label: '1×' },
  { value: 1.5, label: '1.5×' },
  { value: 2, label: '2×' },
];

export function CompactAnimationControls({
  isPlaying,
  onPlayPause,
  onReset,
  progress,
  onProgressChange,
  speed,
  onSpeedChange,
  loop = false,
  onLoopChange,
}: CompactAnimationControlsProps) {
  const stepBack = () => onProgressChange(Math.max(0, progress - 0.1));
  const stepForward = () => onProgressChange(Math.min(1, progress + 0.1));

  return (
    <TooltipProvider delayDuration={100}>
      <div className="flex flex-col gap-2 p-2 bg-card/95 backdrop-blur-sm rounded-lg border">
        {/* Progress Bar */}
        <div className="flex items-center gap-2">
          <span className="text-[10px] text-muted-foreground w-8">{Math.round(progress * 100)}%</span>
          <Slider
            value={[progress * 100]}
            onValueChange={([v]) => onProgressChange(v / 100)}
            max={100}
            step={1}
            className="flex-1"
          />
        </div>

        {/* Controls Row */}
        <div className="flex items-center gap-1">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={stepBack}>
                <SkipBack className="w-4 h-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Step Back</TooltipContent>
          </Tooltip>

          <Button
            variant={isPlaying ? 'default' : 'outline'}
            size="sm"
            onClick={onPlayPause}
            className={cn(
              "h-10 w-10 p-0 rounded-full",
              isPlaying && "bg-green-500 hover:bg-green-600"
            )}
          >
            {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
          </Button>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={stepForward}>
                <SkipForward className="w-4 h-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Step Forward</TooltipContent>
          </Tooltip>

          <Tooltip>
            <TooltipTrigger asChild>
              <Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={onReset}>
                <RotateCcw className="w-4 h-4" />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Reset</TooltipContent>
          </Tooltip>

          {onLoopChange && (
            <Tooltip>
              <TooltipTrigger asChild>
                <Button
                  variant={loop ? 'default' : 'ghost'}
                  size="sm"
                  className="h-8 w-8 p-0"
                  onClick={() => onLoopChange(!loop)}
                >
                  <Repeat className="w-4 h-4" />
                </Button>
              </TooltipTrigger>
              <TooltipContent>Loop</TooltipContent>
            </Tooltip>
          )}

          <div className="w-px h-6 bg-border mx-1" />

          {/* Speed buttons */}
          <div className="flex gap-0.5">
            {SPEEDS.map((s) => (
              <button
                key={s.value}
                onClick={() => onSpeedChange(s.value)}
                className={cn(
                  "h-7 px-2 text-[10px] font-medium rounded transition-all",
                  speed === s.value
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
    </TooltipProvider>
  );
}
