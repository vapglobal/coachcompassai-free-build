import { useState, useMemo } from 'react';
import { PlayerWithAttributes } from '@/types';
import { QuickStatKey, QUICK_STATS } from '@/types/quickStats';
import { TapStatCell } from './TapStatCell';
import { Badge } from '@/components/ui/badge';
import { Crown, ChevronUp, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

interface StatGridProps {
  players: PlayerWithAttributes[];
  stats: Record<string, Record<QuickStatKey, number>>;
  onTap: (playerId: string, statKey: QuickStatKey) => void;
  captain?: PlayerWithAttributes;
  disabled?: boolean;
}

const STAT_KEYS: QuickStatKey[] = ['td', 'big_run', 'big_catch', 'flag_pull', 'interception', 'leadership_moment'];

type SortColumn = 'name' | 'jersey' | 'total' | QuickStatKey;

export function StatGrid({ players, stats, onTap, captain, disabled }: StatGridProps) {
  const [sortColumn, setSortColumn] = useState<SortColumn>('name');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc');

  const handleSort = (column: SortColumn) => {
    if (sortColumn === column) {
      setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortColumn(column);
      setSortDirection(column === 'name' ? 'asc' : 'desc');
    }
  };

  const sortedPlayers = useMemo(() => {
    return [...players].sort((a, b) => {
      let aVal: string | number;
      let bVal: string | number;

      if (sortColumn === 'name') {
        aVal = a.name.toLowerCase();
        bVal = b.name.toLowerCase();
      } else if (sortColumn === 'jersey') {
        aVal = a.jersey_number;
        bVal = b.jersey_number;
      } else if (sortColumn === 'total') {
        const aStats = stats[a.id] || {};
        const bStats = stats[b.id] || {};
        aVal = STAT_KEYS.reduce((sum, key) => sum + (aStats[key] || 0), 0);
        bVal = STAT_KEYS.reduce((sum, key) => sum + (bStats[key] || 0), 0);
      } else {
        aVal = stats[a.id]?.[sortColumn] || 0;
        bVal = stats[b.id]?.[sortColumn] || 0;
      }

      if (typeof aVal === 'string') {
        return sortDirection === 'asc' ? aVal.localeCompare(bVal as string) : (bVal as string).localeCompare(aVal);
      }
      return sortDirection === 'asc' ? aVal - (bVal as number) : (bVal as number) - aVal;
    });
  }, [players, stats, sortColumn, sortDirection]);

  const SortHeader = ({ column, children }: { column: SortColumn; children: React.ReactNode }) => (
    <div 
      className="flex flex-col items-center cursor-pointer hover:bg-muted/50 rounded p-0.5 transition-colors"
      onClick={() => handleSort(column)}
    >
      <div className="flex items-center gap-0.5">
        {children}
        {sortColumn === column && (
          sortDirection === 'asc' 
            ? <ChevronUp className="w-2.5 h-2.5" /> 
            : <ChevronDown className="w-2.5 h-2.5" />
        )}
      </div>
    </div>
  );

  return (
    <div className="overflow-x-auto -mx-2">
      <table className="w-full border-collapse text-sm">
        {/* Header row with stat icons */}
        <thead>
          <tr className="border-b border-border/50">
            <th className="p-1.5 text-left font-medium text-xs sticky left-0 bg-background z-10 min-w-[70px]">
              <SortHeader column="name">
                <span>Player</span>
              </SortHeader>
            </th>
            {STAT_KEYS.map((key) => (
              <th key={key} className="p-1 text-center min-w-[40px]">
                <SortHeader column={key}>
                  <span className="text-sm">{QUICK_STATS[key].icon}</span>
                  <span className="text-[9px] text-muted-foreground hidden sm:block">
                    {QUICK_STATS[key].label}
                  </span>
                </SortHeader>
              </th>
            ))}
            <th className="p-1 text-center min-w-[36px]">
              <SortHeader column="total">
                <span className="text-[9px] text-muted-foreground">Tot</span>
              </SortHeader>
            </th>
          </tr>
        </thead>
        
        <tbody>
          {sortedPlayers.map((player) => {
            const playerStats = stats[player.id] || {};
            const total = STAT_KEYS.reduce((sum, key) => sum + (playerStats[key] || 0), 0);
            const isCaptain = captain?.id === player.id;
            
            return (
              <tr 
                key={player.id}
                className={cn(
                  "border-b border-border/30",
                  isCaptain && "bg-primary/5"
                )}
              >
                {/* Player name cell - sticky */}
                <td className="p-1.5 sticky left-0 bg-background z-10">
                  <div className="flex items-center gap-1">
                    <span className="font-bold text-primary text-sm">
                      #{player.jersey_number}
                    </span>
                    <span className="font-medium truncate max-w-[50px] text-xs">
                      {player.name.split(' ')[0]}
                    </span>
                    {isCaptain && (
                      <Crown className="w-3 h-3 text-primary flex-shrink-0" />
                    )}
                  </div>
                </td>
                
                {/* Stat cells */}
                {STAT_KEYS.map((key) => (
                  <td key={key} className="p-0.5">
                    <TapStatCell
                      player={player}
                      statKey={key}
                      count={playerStats[key] || 0}
                      onTap={onTap}
                      disabled={disabled}
                    />
                  </td>
                ))}
                
                {/* Total */}
                <td className="p-1 text-center">
                  <Badge 
                    variant={total >= 3 ? "default" : "secondary"}
                    className="text-xs px-1.5 py-0"
                  >
                    {total}
                  </Badge>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
