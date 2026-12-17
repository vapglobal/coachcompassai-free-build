import { LayoutGrid, ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { SELECTABLE_SURFACES, SURFACES, isSurfaceId, type SurfaceId } from '@/lib/surfaces';
import { cn } from '@/lib/utils';

interface SurfaceSelectorProps {
  surface: SurfaceId;
  onChange: (surface: SurfaceId) => void;
  /** The surface that follows the team's sport, marked in the menu. */
  teamDefault?: SurfaceId;
  /** Icon plus short label only (phone toolbar). */
  compact?: boolean;
  className?: string;
}

/** Playing-surface picker: Football 5v5, Basketball half / full court, Soccer, Baseball diamond. */
export function SurfaceSelector({ surface, onChange, teamDefault, compact = false, className }: SurfaceSelectorProps) {
  const current = SURFACES[surface];
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="outline"
          size="sm"
          aria-label="Playing surface"
          data-surface-current={surface}
          className={cn('h-9 max-md:h-11 [@media(pointer:coarse)]:h-11 shrink-0 gap-1.5 px-2 text-xs', className)}
        >
          <LayoutGrid className="w-4 h-4" />
          {compact ? <span className="sr-only">{current.label}</span> : <span>{current.shortLabel}</span>}
          <ChevronDown className="w-3 h-3" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="w-72">
        <DropdownMenuLabel className="text-xs">Playing surface</DropdownMenuLabel>
        <DropdownMenuRadioGroup
          value={surface}
          onValueChange={(v) => {
            if (isSurfaceId(v)) onChange(v);
          }}
        >
          {SELECTABLE_SURFACES.map((s) => (
            <DropdownMenuRadioItem key={s.id} value={s.id} aria-label={s.label} data-testid={`surface-option-${s.id}`}>
              <div>
                <div className="text-sm font-medium">
                  {s.label}
                  {teamDefault === s.id && <span className="ml-2 text-[10px] font-normal text-muted-foreground">team default</span>}
                </div>
                <div className="text-xs text-muted-foreground">{s.description}</div>
              </div>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
