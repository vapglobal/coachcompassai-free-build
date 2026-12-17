import { PlayerWithAttributes } from '@/types';
import { PlayerGameStatus, PlayerHealthStatus } from '@/types/whiteboard';
import { usePlayerGameStatus, usePlayerGameStatusMutations } from '@/hooks/usePlayerGameStatus';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { OptimizedAvatar } from '@/components/ui/optimized-avatar';
import { 
  Heart, HeartCrack, ThermometerSun, Bandage, 
  CheckCircle2, RefreshCw 
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useState } from 'react';
import { toast } from 'sonner';

interface PlayerAvailabilityPanelProps {
  players: PlayerWithAttributes[];
  onAvailabilityChange?: () => void;
}

const STATUS_CONFIG: Record<PlayerHealthStatus, { icon: React.ElementType; label: string; color: string; bg: string }> = {
  healthy: { icon: Heart, label: 'Healthy', color: 'text-success', bg: 'bg-success/20' },
  limited: { icon: ThermometerSun, label: 'Limited', color: 'text-warning', bg: 'bg-warning/20' },
  sick: { icon: HeartCrack, label: 'Sick', color: 'text-destructive', bg: 'bg-destructive/20' },
  injured: { icon: Bandage, label: 'Injured', color: 'text-destructive', bg: 'bg-destructive/20' },
};

export function PlayerAvailabilityPanel({ players, onAvailabilityChange }: PlayerAvailabilityPanelProps) {
  const { data: statusData = [] } = usePlayerGameStatus();
  const { updateStatus, clearStatus } = usePlayerGameStatusMutations();
  
  const getPlayerStatus = (playerId: string): PlayerHealthStatus => {
    const status = statusData.find(s => s.playerId === playerId);
    return status?.status || 'healthy';
  };

  const availableCount = players.filter(p => {
    const status = getPlayerStatus(p.id);
    return status === 'healthy' || status === 'limited';
  }).length;

  const outCount = players.filter(p => {
    const status = getPlayerStatus(p.id);
    return status === 'sick' || status === 'injured';
  }).length;

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base flex items-center justify-between">
          <span className="flex items-center gap-2">
            <Heart className="w-4 h-4 text-success" />
            Quick Status Check
          </span>
          <div className="flex gap-2">
            <Badge variant="outline" className="bg-success/10 text-success">
              {availableCount} Ready
            </Badge>
            {outCount > 0 && (
              <Badge variant="outline" className="bg-destructive/10 text-destructive">
                {outCount} Out
              </Badge>
            )}
          </div>
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2">
          {players.map(player => (
            <PlayerStatusCard
              key={player.id}
              player={player}
              status={getPlayerStatus(player.id)}
              onStatusChange={(status, notes) => {
                updateStatus.mutate({ 
                  playerId: player.id, 
                  status,
                  notes 
                }, {
                  onSuccess: () => onAvailabilityChange?.()
                });
              }}
              onClear={() => {
                clearStatus.mutate(player.id, {
                  onSuccess: () => onAvailabilityChange?.()
                });
              }}
            />
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

interface PlayerStatusCardProps {
  player: PlayerWithAttributes;
  status: PlayerHealthStatus;
  onStatusChange: (status: PlayerHealthStatus, notes?: string) => void;
  onClear: () => void;
}

function PlayerStatusCard({ player, status, onStatusChange, onClear }: PlayerStatusCardProps) {
  const [notes, setNotes] = useState('');
  const config = STATUS_CONFIG[status];
  const Icon = config.icon;
  
  const isOut = status === 'sick' || status === 'injured';

  return (
    <Popover>
      <PopoverTrigger asChild>
        <button
          className={cn(
            "flex flex-col items-center gap-1.5 p-3 rounded-lg border-2 transition-all",
            "hover:border-primary hover:shadow-md",
            isOut ? "border-destructive/50 bg-destructive/10 opacity-60" : "border-border bg-card",
          )}
        >
          {player.headshot_url ? (
            <OptimizedAvatar
              src={player.headshot_url}
              fallback={`${player.jersey_number}`}
              size="md"
              className={cn("ring-2", isOut ? "ring-destructive/50" : "ring-primary/30")}
              fallbackClassName={cn(config.bg, config.color)}
            />
          ) : (
            <div className={cn("w-10 h-10 rounded-full flex items-center justify-center text-sm font-bold", config.bg, config.color)}>
              {player.jersey_number}
            </div>
          )}
          <span className="text-xs font-semibold truncate max-w-full">{player.name}</span>
          <Icon className={cn("w-3.5 h-3.5", config.color)} />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-56 p-3" align="center">
        <div className="space-y-3">
          <div className="text-sm font-medium">
            #{player.jersey_number} {player.name}
          </div>
          
          <div className="grid grid-cols-2 gap-1.5">
            {(Object.keys(STATUS_CONFIG) as PlayerHealthStatus[]).map(s => {
              const cfg = STATUS_CONFIG[s];
              const StatusIcon = cfg.icon;
              return (
                <Button
                  key={s}
                  variant={status === s ? "default" : "outline"}
                  size="sm"
                  className={cn("h-8 text-xs gap-1", status === s && cfg.bg)}
                  onClick={() => onStatusChange(s, notes)}
                >
                  <StatusIcon className="w-3 h-3" />
                  {cfg.label}
                </Button>
              );
            })}
          </div>

          {(status === 'sick' || status === 'limited' || status === 'injured') && (
            <Textarea
              placeholder="Quick note (optional)..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="h-16 text-xs"
            />
          )}

          {status !== 'healthy' && (
            <Button
              variant="ghost"
              size="sm"
              className="w-full text-xs"
              onClick={onClear}
            >
              <CheckCircle2 className="w-3 h-3 mr-1" />
              Clear Status (Healthy)
            </Button>
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
