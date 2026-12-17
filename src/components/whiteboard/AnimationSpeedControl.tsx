import { cn } from '@/lib/utils';
import { SPEED_STEPS } from '@/lib/routeAnimation';

interface AnimationSpeedControlProps {
  speed: number;
  onChange: (speed: number) => void;
  className?: string;
}

/** Compact 0.5x / 1x / 1.5x / 2x selector. Every target is at least 44px. */
export function AnimationSpeedControl({ speed, onChange, className }: AnimationSpeedControlProps) {
  return (
    <div role="group" aria-label="Animation speed" className={cn('flex items-center gap-1', className)}>
      {SPEED_STEPS.map((step) => {
        const active = Math.abs(speed - step) < 0.01;
        return (
          <button
            key={step}
            type="button"
            aria-pressed={active}
            aria-label={`${step}x speed`}
            onClick={() => onChange(step)}
            className={cn(
              'flex-1 min-h-[44px] min-w-[44px] rounded-md border text-sm font-semibold transition-colors',
              active
                ? 'bg-primary text-primary-foreground border-primary'
                : 'bg-background text-foreground border-border hover:bg-muted',
            )}
          >
            {step}x
          </button>
        );
      })}
    </div>
  );
}
