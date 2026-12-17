import { PlayerWithAttributes, STRING_LABELS } from '@/types';
import { Crown, ChevronRight } from 'lucide-react';
import { cn } from '@/lib/utils';

interface PlayerCardProps {
  player: PlayerWithAttributes;
  showAttributes?: boolean;
  isCaptain?: boolean;
  compact?: boolean;
  onClick?: () => void;
}

export function PlayerCard({ 
  player, 
  showAttributes = false, 
  isCaptain = false,
  compact = false,
  onClick 
}: PlayerCardProps) {
  const stringInfo = STRING_LABELS[player.string_assignment || 2];

  return (
    <div 
      className={cn(
        "rounded border transition-all duration-150 cursor-pointer group",
        "hover:border-primary/50 active:scale-[0.98]",
        compact ? "p-2" : "p-2.5",
        player.availability 
          ? "bg-card border-border" 
          : "bg-muted/20 border-muted/50 opacity-60",
        isCaptain && "border-primary/50 bg-primary/5"
      )}
      onClick={onClick}
    >
      <div className="flex items-center gap-2">
        {/* Jersey number */}
        <span className={cn(
          "font-black text-primary tabular-nums",
          compact ? "text-base" : "text-lg"
        )}>
          #{player.jersey_number}
        </span>
        
        {/* Name */}
        <span className={cn(
          "font-medium truncate flex-1",
          compact ? "text-sm" : "text-base"
        )}>
          {player.name}
        </span>

        {/* Captain badge */}
        {isCaptain && (
          <span className="flex items-center gap-0.5 text-[10px] font-bold text-primary uppercase tracking-wide">
            <Crown className="w-3 h-3" />
          </span>
        )}

        {/* Drill-down indicator */}
        {onClick && (
          <ChevronRight className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors" />
        )}
      </div>

      {/* Quick attributes row */}
      {showAttributes && player.attributes && !compact && (
        <div className="flex items-center gap-1 mt-1.5">
          <AttrChip label="S" value={player.attributes.speed} />
          <AttrChip label="C" value={player.attributes.catching} />
          <AttrChip label="D" value={player.attributes.defense} />
          <AttrChip label="A" value={player.attributes.athleticism} />
          {player.composite_score && (
            <span className="ml-auto text-[10px] text-muted-foreground font-mono">
              Σ{player.composite_score}
            </span>
          )}
        </div>
      )}
    </div>
  );
}

function AttrChip({ label, value }: { label: string; value: number }) {
  return (
    <span className={cn(
      "text-[10px] font-medium px-1 py-0.5 rounded",
      value >= 5 && "bg-primary/20 text-primary",
      value === 4 && "bg-success/20 text-success",
      value === 3 && "bg-muted text-muted-foreground",
      value < 3 && "bg-destructive/20 text-destructive"
    )}>
      {label}{value}
    </span>
  );
}
