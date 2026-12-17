import { PlayerWithAttributes, Position, STRING_LABELS } from '@/types';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { OptimizedAvatar } from '@/components/ui/optimized-avatar';
import { Crown, AlertCircle, ChevronDown, ChevronUp } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useState } from 'react';

interface DepthChartCardProps {
  position: Position;
  first: PlayerWithAttributes | null;
  second: PlayerWithAttributes | null;
  third: PlayerWithAttributes | null;
  onPlayerClick?: (player: PlayerWithAttributes, depth: 1 | 2 | 3) => void;
  onMarkOut?: (player: PlayerWithAttributes) => void;
  outPlayers?: Set<string>;
  captain?: PlayerWithAttributes;
}

export function DepthChartCard({
  position,
  first,
  second,
  third,
  onPlayerClick,
  onMarkOut,
  outPlayers = new Set(),
  captain,
}: DepthChartCardProps) {
  const [expanded, setExpanded] = useState(false);

  const renderPlayer = (player: PlayerWithAttributes | null, depth: 1 | 2 | 3) => {
    if (!player) {
      return (
        <div className="flex items-center gap-2 p-1.5 rounded bg-muted/50 text-muted-foreground italic text-xs">
          <span className="w-5 text-[10px] font-black">{depth}.</span>
          <span>Empty</span>
        </div>
      );
    }

    const isOut = outPlayers.has(player.id);
    const isCaptain = captain?.id === player.id;

    return (
      <div
        className={cn(
          "flex items-center gap-1.5 p-1.5 rounded transition-colors cursor-pointer",
          depth === 1 && !isOut && "bg-primary/10 border border-primary/20",
          depth === 2 && !isOut && "bg-muted/50 border border-border",
          depth === 3 && !isOut && "bg-muted/30 border border-border/50",
          isOut && "bg-destructive/10 border border-destructive/20 opacity-60 line-through"
        )}
        onClick={() => onPlayerClick?.(player, depth)}
      >
        <span className={cn(
          "w-5 h-5 rounded flex items-center justify-center text-[9px] font-black shrink-0",
          depth === 1 ? "bg-foreground text-background" :
          depth === 2 ? "bg-muted-foreground/20" : "bg-muted"
        )}>{depth}</span>
        <OptimizedAvatar
          src={player.headshot_url}
          fallback={`${player.name?.[0] || ''}${player.last_name?.[0] || ''}`}
          size="sm"
          fallbackClassName="bg-primary/10 text-primary"
        />
        <div className="min-w-0 flex-1">
          <div className={cn(
            "truncate leading-tight",
            depth === 1 ? "text-sm font-black" : "text-xs font-medium text-muted-foreground"
          )}>
            <span className="font-mono font-bold text-primary">#{player.jersey_number}</span>{' '}
            {player.name}
          </div>
        </div>
        {isCaptain && <Crown className="w-3.5 h-3.5 text-primary shrink-0" />}
        {isOut && <AlertCircle className="w-3.5 h-3.5 text-destructive shrink-0" />}
        {onMarkOut && !isOut && (
          <Button
            size="sm"
            variant="ghost"
            className="h-5 w-5 p-0 text-destructive hover:text-destructive shrink-0"
            onClick={(e) => { e.stopPropagation(); onMarkOut(player); }}
          >
            ✕
          </Button>
        )}
      </div>
    );
  };

  const activeStarter = !outPlayers.has(first?.id || '') 
    ? first 
    : !outPlayers.has(second?.id || '')
      ? second
      : third;

  return (
    <div className="border-2 border-foreground/20 rounded-lg overflow-hidden">
      <div className="bg-foreground text-background text-center py-1.5 flex items-center justify-between px-2">
        <span className="text-xs font-black uppercase tracking-wide">{position}</span>
        <Button
          variant="ghost"
          size="sm"
          className="h-5 w-5 p-0 text-background hover:text-background/80"
          onClick={() => setExpanded(!expanded)}
        >
          {expanded ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
        </Button>
      </div>
      <div className="p-1.5 space-y-1">
        {renderPlayer(activeStarter, 1)}
        {expanded && (
          <div className="space-y-1 pt-1 border-t border-border">
            {first && first.id !== activeStarter?.id && renderPlayer(first, 1)}
            {renderPlayer(second, 2)}
            {renderPlayer(third, 3)}
          </div>
        )}
      </div>
    </div>
  );
}