import { Gamepad2, Pencil, Dumbbell } from 'lucide-react';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { cn } from '@/lib/utils';

export type ViewMode = 'design' | 'gameday' | 'drills';

const ON = 'data-[state=on]:bg-primary data-[state=on]:text-primary-foreground';

/** Game Day / Design / Drills switch shared by every whiteboard layout. */
export function WhiteboardViewToggle({
  value,
  onChange,
  compact = false,
}: {
  value: ViewMode;
  onChange: (mode: ViewMode) => void;
  compact?: boolean;
}) {
  const pad = compact ? 'px-2 min-h-11' : 'px-3';
  return (
    <ToggleGroup
      type="single"
      value={value}
      onValueChange={(v) => v && onChange(v as ViewMode)}
      size="sm"
      aria-label="Whiteboard view"
    >
      <ToggleGroupItem value="gameday" aria-label="Game Day view" className={cn('gap-1 text-xs', pad, ON)}>
        <Gamepad2 className="h-3.5 w-3.5" /> {compact ? 'Game' : 'Game Day'}
      </ToggleGroupItem>
      <ToggleGroupItem value="design" aria-label="Design view" className={cn('gap-1 text-xs', pad, ON)}>
        <Pencil className="h-3.5 w-3.5" /> Design
      </ToggleGroupItem>
      <ToggleGroupItem value="drills" aria-label="Drills view" className={cn('gap-1 text-xs', pad, ON)}>
        <Dumbbell className="h-3.5 w-3.5" /> Drills
      </ToggleGroupItem>
    </ToggleGroup>
  );
}
