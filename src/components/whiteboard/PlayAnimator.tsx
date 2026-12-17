import { useState, useEffect, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import { Play, Pause, RotateCcw, FastForward, Rewind } from 'lucide-react';

interface PlayAnimatorProps {
  isPlaying: boolean;
  onPlayPause: () => void;
  onReset: () => void;
  onProgressChange: (progress: number) => void;
  progress: number;
  speed: number;
  onSpeedChange: (speed: number) => void;
}

export function PlayAnimator({
  isPlaying,
  onPlayPause,
  onReset,
  onProgressChange,
  progress,
  speed,
  onSpeedChange,
}: PlayAnimatorProps) {
  const speeds = [0.25, 0.5, 0.75, 1, 1.5, 2, 3];
  const currentSpeedIndex = speeds.indexOf(speed);

  const decreaseSpeed = () => {
    if (currentSpeedIndex > 0) {
      onSpeedChange(speeds[currentSpeedIndex - 1]);
    }
  };

  const increaseSpeed = () => {
    if (currentSpeedIndex < speeds.length - 1) {
      onSpeedChange(speeds[currentSpeedIndex + 1]);
    }
  };

  return (
    <div className="flex flex-col gap-4 p-4 bg-card rounded-lg border">
      {/* Progress bar */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>Progress</span>
          <span>{Math.round(progress * 100)}%</span>
        </div>
        <Slider
          value={[progress * 100]}
          onValueChange={([v]) => onProgressChange(v / 100)}
          max={100}
          step={1}
          className="w-full"
        />
      </div>

      {/* Controls */}
      <div className="flex items-center justify-center gap-2">
        <Button
          variant="outline"
          size="icon"
          onClick={decreaseSpeed}
          disabled={currentSpeedIndex === 0}
        >
          <Rewind className="w-4 h-4" />
        </Button>

        <Button
          variant="outline"
          size="icon"
          onClick={onReset}
        >
          <RotateCcw className="w-4 h-4" />
        </Button>

        <Button
          size="lg"
          onClick={onPlayPause}
          className="gap-2 min-w-[100px]"
        >
          {isPlaying ? (
            <>
              <Pause className="w-5 h-5" />
              Pause
            </>
          ) : (
            <>
              <Play className="w-5 h-5" />
              Play
            </>
          )}
        </Button>

        <Button
          variant="outline"
          size="icon"
          onClick={increaseSpeed}
          disabled={currentSpeedIndex === speeds.length - 1}
        >
          <FastForward className="w-4 h-4" />
        </Button>
      </div>

      {/* Speed indicator */}
      <div className="flex items-center justify-center gap-2">
        <span className="text-sm text-muted-foreground">Speed:</span>
        <div className="flex gap-1">
          {speeds.map((s) => (
            <button
              key={s}
              onClick={() => onSpeedChange(s)}
              className={cn(
                "px-2 py-1 text-xs rounded transition-colors",
                speed === s
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted hover:bg-muted/80"
              )}
            >
              {s}x
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// Helper
import { cn } from '@/lib/utils';
