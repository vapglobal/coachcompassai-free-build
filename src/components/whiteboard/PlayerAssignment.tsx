import { useState, useEffect } from 'react';
import { PlayerWithAttributes } from '@/types';
import { FieldPosition, POSITION_COLORS } from '@/types/playbook';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Button } from '@/components/ui/button';
import { Search, X, UserMinus } from 'lucide-react';
import { triggerHaptic } from '@/lib/haptics';

interface PlayerAssignmentProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  position: FieldPosition | null;
  players: PlayerWithAttributes[];
  onAssign: (playerId: string, playerName: string, jerseyNumber: number) => void;
}

export function PlayerAssignment({
  open,
  onOpenChange,
  position,
  players,
  onAssign,
}: PlayerAssignmentProps) {
  const [search, setSearch] = useState('');

  // Reset search when opened
  useEffect(() => {
    if (open) {
      setSearch('');
    }
  }, [open]);

  const availablePlayers = players.filter(p => 
    p.availability && 
    (p.name.toLowerCase().includes(search.toLowerCase()) ||
     p.jersey_number.toString().includes(search))
  );

  const handleSelect = (player: PlayerWithAttributes) => {
    triggerHaptic('selection');
    onAssign(player.id, player.name, player.jersey_number);
    onOpenChange(false);
  };

  const handleClear = () => {
    triggerHaptic('light');
    onAssign('', '', 0);
    onOpenChange(false);
  };

  if (!position) return null;

  const currentPlayer = position.playerName;

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="h-[60vh] rounded-t-xl">
        <SheetHeader className="pb-2">
          <SheetTitle className="flex items-center gap-3">
            <div
              className="w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold shadow-md"
              style={{
                backgroundColor: POSITION_COLORS[position.position] || '#888',
                color: position.position === 'QB' ? '#000' : '#FFF',
              }}
            >
              {position.position}
            </div>
            <div className="flex-1">
              <span className="text-lg">Assign to {position.position}</span>
              {currentPlayer && (
                <p className="text-sm text-muted-foreground font-normal">
                  Current: #{position.jerseyNumber} {currentPlayer}
                </p>
              )}
            </div>
            <Button
              variant="ghost"
              size="icon"
              className="h-8 w-8"
              onClick={() => onOpenChange(false)}
            >
              <X className="w-4 h-4" />
            </Button>
          </SheetTitle>
        </SheetHeader>

        {/* Search */}
        <div className="relative mb-3">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            placeholder="Search by name or #..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-10 h-11"
            autoFocus
          />
        </div>

        {/* Clear assignment button */}
        {currentPlayer && (
          <Button
            variant="outline"
            className="w-full mb-3 h-11 gap-2 text-muted-foreground"
            onClick={handleClear}
          >
            <UserMinus className="w-4 h-4" />
            Remove {currentPlayer} from {position.position}
          </Button>
        )}

        {/* Player list - optimized for rapid selection */}
        <ScrollArea className="h-[calc(60vh-180px)]">
          <div className="grid grid-cols-2 gap-2">
            {availablePlayers.map((player) => (
              <button
                key={player.id}
                onClick={() => handleSelect(player)}
                className="p-3 rounded-lg text-left bg-muted/50 hover:bg-primary/10 active:bg-primary/20 transition-colors flex items-center gap-2 touch-manipulation"
              >
                <span className="text-xl font-black text-primary min-w-[40px]">
                  #{player.jersey_number}
                </span>
                <span className="font-medium truncate flex-1">{player.name}</span>
              </button>
            ))}
          </div>

          {availablePlayers.length === 0 && (
            <p className="text-center py-8 text-muted-foreground">
              No available players found
            </p>
          )}
        </ScrollArea>
      </SheetContent>
    </Sheet>
  );
}
