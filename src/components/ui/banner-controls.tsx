import { Clock, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { SNOOZE_OPTIONS, type SnoozeId } from '@/lib/bannerSnooze';

/** Snooze menu + dismiss button shared by every persistent banner. */
export function BannerControls({ label, onSnooze, onDismiss }: { label: string; onSnooze: (id: SnoozeId) => void; onDismiss: () => void }) {
  return (
    <div className="flex shrink-0 items-center gap-1">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button type="button" variant="ghost" size="sm" className="min-h-11" aria-label={`Snooze ${label}`}>
            <Clock className="mr-1 h-4 w-4" aria-hidden /> Snooze
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="z-[100]">
          {SNOOZE_OPTIONS.map((o) => <DropdownMenuItem key={o.id} onSelect={() => onSnooze(o.id)}>{o.label}</DropdownMenuItem>)}
        </DropdownMenuContent>
      </DropdownMenu>
      <Button type="button" variant="ghost" size="icon" className="h-11 w-11" aria-label={`Dismiss ${label}`} onClick={onDismiss}>
        <X className="h-4 w-4" />
      </Button>
    </div>
  );
}
