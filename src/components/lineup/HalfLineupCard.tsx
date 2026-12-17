import { PlayerWithAttributes, Position } from '@/types';
import { HalfSlot, HalfLineup } from '@/hooks/useMultiGameLineup';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Crown, Swords, Shield } from 'lucide-react';
import { cn } from '@/lib/utils';

interface HalfLineupCardProps {
  title: string;
  halfLineup: HalfLineup;
  variant?: 'default' | 'highlight';
  isBlank?: boolean;
}

export function HalfLineupCard({ title, halfLineup, variant = 'default', isBlank = false }: HalfLineupCardProps) {
  return (
    <Card className={cn(
      "h-full",
      variant === 'highlight' && "border-primary/50 bg-primary/5"
    )}>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-semibold flex items-center justify-between">
          <span>{title}</span>
          {halfLineup.captain && !isBlank && (
            <Badge variant="outline" className="gap-1 text-xs">
              <Crown className="w-3 h-3 text-primary" />
              #{halfLineup.captain.jersey_number}
            </Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {/* Offense */}
        <div>
          <div className="flex items-center gap-1 mb-1.5">
            <Swords className="w-3 h-3 text-primary" />
            <span className="text-xs font-medium text-primary uppercase">Offense</span>
          </div>
          <div className="grid grid-cols-3 gap-1">
            {halfLineup.offense.map(slot => (
              <PositionSlot key={slot.position} slot={slot} isBlank={isBlank} />
            ))}
          </div>
        </div>

        {/* Defense */}
        <div>
          <div className="flex items-center gap-1 mb-1.5">
            <Shield className="w-3 h-3 text-primary" />
            <span className="text-xs font-medium text-primary uppercase">Defense</span>
          </div>
          <div className="grid grid-cols-3 gap-1">
            {halfLineup.defense.map(slot => (
              <PositionSlot key={slot.position} slot={slot} isBlank={isBlank} />
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function PositionSlot({ slot, isBlank = false }: { slot: HalfSlot; isBlank?: boolean }) {
  return (
    <div className="bg-muted/50 rounded p-1.5 text-center">
      <div className="text-[10px] font-bold text-muted-foreground uppercase tracking-wide">{slot.position}</div>
      {slot.starter && !isBlank ? (
        <>
          <div className="text-base font-black text-primary">#{slot.starter.jersey_number}</div>
          <div className="text-sm font-bold truncate">{slot.starter.name}</div>
        </>
      ) : (
        <div className="h-8 border-b border-dashed border-muted-foreground/40 mx-2 mt-1" />
      )}
      {slot.backup && !isBlank && (
        <div className="text-[10px] text-muted-foreground mt-0.5 font-medium">
          BU: #{slot.backup.jersey_number} {slot.backup.name}
        </div>
      )}
    </div>
  );
}
