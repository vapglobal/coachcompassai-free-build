import { Slider } from '@/components/ui/slider';
import { cn } from '@/lib/utils';

interface SkillSliderProps {
  label: string;
  shortLabel: string;
  value: number;
  onChange: (value: number) => void;
  disabled?: boolean;
  showValue?: boolean;
}

export function SkillSlider({
  label,
  shortLabel,
  value,
  onChange,
  disabled = false,
  showValue = true,
}: SkillSliderProps) {
  const getColorClass = (v: number) => {
    if (v >= 9) return 'text-primary';
    if (v >= 7) return 'text-success';
    if (v >= 5) return 'text-foreground';
    if (v >= 3) return 'text-warning';
    return 'text-destructive';
  };

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground" title={label}>
          {shortLabel}
        </span>
        {showValue && (
          <span className={cn("text-sm font-bold tabular-nums", getColorClass(value))}>
            {value}
          </span>
        )}
      </div>
      <Slider
        value={[value]}
        onValueChange={([v]) => onChange(v)}
        min={1}
        max={10}
        step={1}
        disabled={disabled}
        className={cn(
          "cursor-pointer",
          disabled && "opacity-50 cursor-not-allowed"
        )}
      />
    </div>
  );
}
