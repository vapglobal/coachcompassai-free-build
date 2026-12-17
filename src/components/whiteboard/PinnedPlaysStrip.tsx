import { usePinnedPlays } from '@/hooks/usePinnedPlays';
import { usePlays } from '@/hooks/usePlaybook';
import { Play } from '@/types/playbook';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Pin, X, Star } from 'lucide-react';
import { cn } from '@/lib/utils';
import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';

interface PinnedPlaysStripProps {
  onPlaySelect: (play: Play) => void;
  activePlayId?: string;
  compact?: boolean;
}

export function PinnedPlaysStrip({ onPlaySelect, activePlayId, compact }: PinnedPlaysStripProps) {
  const { pinnedPlays, unpinPlay } = usePinnedPlays();
  const { data: allPlays = [] } = usePlays();

  if (pinnedPlays.length === 0) return null;

  const resolvedPlays = pinnedPlays
    .map(pin => {
      const play = allPlays.find(p => p.id === pin.play_id);
      return play ? { pin, play } : null;
    })
    .filter(Boolean) as { pin: typeof pinnedPlays[0]; play: Play }[];

  if (resolvedPlays.length === 0) return null;

  return (
    <div className={cn(
      "bg-card/80 backdrop-blur-sm border rounded-lg",
      compact ? "p-1.5" : "p-2"
    )}>
      <div className="flex items-center gap-1.5 mb-1.5">
        <Star className="w-3.5 h-3.5 text-yellow-500 fill-yellow-500" />
        <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
          Pinned Plays
        </span>
        <Badge variant="secondary" className="text-[10px] px-1.5 py-0 h-4">
          {resolvedPlays.length}
        </Badge>
      </div>
      <ScrollArea className="w-full">
        <div className="flex gap-1.5">
          {resolvedPlays.map(({ pin, play }) => {
            const isActive = activePlayId === play.id;
            return (
              <div key={pin.id} className="relative group shrink-0">
                <Button
                  variant={isActive ? 'default' : 'outline'}
                  size="sm"
                  className={cn(
                    "h-8 px-3 text-xs font-bold gap-1.5 whitespace-nowrap",
                    isActive && "ring-2 ring-yellow-500/50"
                  )}
                  onClick={() => onPlaySelect(play)}
                >
                  <Pin className="w-3 h-3" />
                  {pin.label || play.name}
                </Button>
                <button
                  className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-destructive text-destructive-foreground flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity"
                  onClick={(e) => {
                    e.stopPropagation();
                    unpinPlay.mutate(pin.id);
                  }}
                >
                  <X className="w-2.5 h-2.5" />
                </button>
              </div>
            );
          })}
        </div>
        <ScrollBar orientation="horizontal" />
      </ScrollArea>
    </div>
  );
}
