import { GameLineup, Position, OFFENSIVE_POSITIONS, DEFENSIVE_POSITIONS, PlayerWithAttributes } from '@/types';
import { PlayerCard } from './PlayerCard';
import { Crown } from 'lucide-react';

interface LineupGridProps {
  lineup: GameLineup;
  onPlayerClick?: (half: 'firstHalf' | 'secondHalf', side: 'offense' | 'defense', position: Position) => void;
}

export function LineupGrid({ lineup, onPlayerClick }: LineupGridProps) {
  const renderHalf = (
    halfKey: 'firstHalf' | 'secondHalf',
    label: string
  ) => {
    const half = lineup[halfKey];

    return (
      <div className="space-y-4">
        <h3 className="text-lg font-bold text-center border-b border-border pb-2">
          {label}
        </h3>
        
        <div className="grid md:grid-cols-2 gap-4">
          {/* Offense */}
          <div className="space-y-2">
            <h4 className="text-sm font-semibold text-primary uppercase tracking-wider">
              Offense
            </h4>
            <div className="space-y-1">
              {half.offense.map((slot) => (
                <div 
                  key={slot.position}
                  className="flex items-center gap-2 p-2 rounded-lg bg-card border border-border hover:border-primary transition-colors cursor-pointer"
                  onClick={() => onPlayerClick?.(halfKey, 'offense', slot.position)}
                >
                  <span className="w-12 text-xs font-bold text-muted-foreground">
                    {slot.position}
                  </span>
                  {slot.player ? (
                    <div className="flex items-center gap-2 flex-1">
                      <span className="font-bold text-primary">#{slot.player.jersey_number}</span>
                      <span className="font-medium">{slot.player.name}</span>
                      {lineup.captain?.id === slot.player.id && (
                        <Crown className="w-4 h-4 text-primary" />
                      )}
                    </div>
                  ) : (
                    <span className="text-muted-foreground italic">Empty</span>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Defense */}
          <div className="space-y-2">
            <h4 className="text-sm font-semibold text-primary uppercase tracking-wider">
              Defense
            </h4>
            <div className="space-y-1">
              {half.defense.map((slot) => (
                <div 
                  key={slot.position}
                  className="flex items-center gap-2 p-2 rounded-lg bg-card border border-border hover:border-primary transition-colors cursor-pointer"
                  onClick={() => onPlayerClick?.(halfKey, 'defense', slot.position)}
                >
                  <span className="w-12 text-xs font-bold text-muted-foreground">
                    {slot.position}
                  </span>
                  {slot.player ? (
                    <div className="flex items-center gap-2 flex-1">
                      <span className="font-bold text-primary">#{slot.player.jersey_number}</span>
                      <span className="font-medium">{slot.player.name}</span>
                      {lineup.captain?.id === slot.player.id && (
                        <Crown className="w-4 h-4 text-primary" />
                      )}
                    </div>
                  ) : (
                    <span className="text-muted-foreground italic">Empty</span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Captain Display */}
      {lineup.captain && (
        <div className="flex items-center justify-center gap-3 p-4 rounded-xl bg-primary/10 border-2 border-primary">
          <Crown className="w-6 h-6 text-primary" />
          <div className="text-center">
            <p className="text-xs text-muted-foreground uppercase tracking-wider">Today's Captain</p>
            <p className="text-xl font-bold">
              <span className="text-primary">#{lineup.captain.jersey_number}</span> {lineup.captain.name}
            </p>
          </div>
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-6">
        {renderHalf('firstHalf', '1st Half')}
        {renderHalf('secondHalf', '2nd Half')}
      </div>
    </div>
  );
}
