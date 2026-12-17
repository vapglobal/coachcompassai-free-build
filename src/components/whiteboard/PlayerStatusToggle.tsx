import { useState, useCallback, useRef } from 'react';
import { usePlayerGameStatus, usePlayerGameStatusMutations } from '@/hooks/usePlayerGameStatus';
import { PlayerHealthStatus, STATUS_DISCOUNTS } from '@/types/whiteboard';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Slider } from '@/components/ui/slider';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Heart, Thermometer, Bandage, AlertTriangle, Check } from 'lucide-react';
import { cn } from '@/lib/utils';

interface PlayerStatusToggleProps {
  playerId: string;
  playerName: string;
  compact?: boolean;
  onStatusChange?: (status: PlayerHealthStatus, discount: number) => void;
}

const STATUS_CONFIG: Record<PlayerHealthStatus, {
  icon: React.ElementType;
  label: string;
  color: string;
  bgColor: string;
}> = {
  healthy: {
    icon: Heart,
    label: 'Healthy',
    color: 'text-green-500',
    bgColor: 'bg-green-500/20',
  },
  limited: {
    icon: AlertTriangle,
    label: 'Limited',
    color: 'text-yellow-500',
    bgColor: 'bg-yellow-500/20',
  },
  sick: {
    icon: Thermometer,
    label: 'Sick',
    color: 'text-orange-500',
    bgColor: 'bg-orange-500/20',
  },
  injured: {
    icon: Bandage,
    label: 'Injured',
    color: 'text-red-500',
    bgColor: 'bg-red-500/20',
  },
};

export function PlayerStatusToggle({
  playerId,
  playerName,
  compact = false,
  onStatusChange,
}: PlayerStatusToggleProps) {
  const { data: statuses = [] } = usePlayerGameStatus();
  const { updateStatus, clearStatus } = usePlayerGameStatusMutations();
  
  const [isOpen, setIsOpen] = useState(false);
  const [selectedStatus, setSelectedStatus] = useState<PlayerHealthStatus>('healthy');
  const [customDiscount, setCustomDiscount] = useState(1.0);
  const [notes, setNotes] = useState('');
  
  const currentStatus = statuses.find(s => s.playerId === playerId);
  const effectiveStatus = currentStatus?.status || 'healthy';
  const effectiveDiscount = currentStatus?.discountFactor || 1.0;
  
  const config = STATUS_CONFIG[effectiveStatus];
  const Icon = config.icon;

  const handleStatusSelect = (status: PlayerHealthStatus) => {
    setSelectedStatus(status);
    setCustomDiscount(STATUS_DISCOUNTS[status]);
  };

  const handleSave = () => {
    if (selectedStatus === 'healthy' && currentStatus) {
      clearStatus.mutate(playerId);
    } else if (selectedStatus !== 'healthy') {
      updateStatus.mutate({
        playerId,
        status: selectedStatus,
        discountFactor: customDiscount,
        notes: notes || undefined,
      });
    }
    onStatusChange?.(selectedStatus, customDiscount);
    setIsOpen(false);
  };

  if (compact) {
    return (
      <Popover open={isOpen} onOpenChange={setIsOpen}>
        <PopoverTrigger asChild>
          <button
            className={cn(
              "p-1 rounded transition-colors",
              effectiveStatus !== 'healthy' ? config.bgColor : "hover:bg-muted"
            )}
          >
            <Icon className={cn("w-4 h-4", config.color)} />
          </button>
        </PopoverTrigger>
        <PopoverContent className="w-64" align="start">
          <PlayerStatusPopoverContent
            playerName={playerName}
            selectedStatus={selectedStatus}
            customDiscount={customDiscount}
            notes={notes}
            onStatusSelect={handleStatusSelect}
            onDiscountChange={setCustomDiscount}
            onNotesChange={setNotes}
            onSave={handleSave}
          />
        </PopoverContent>
      </Popover>
    );
  }

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className={cn(
            "gap-2",
            effectiveStatus !== 'healthy' && config.bgColor
          )}
        >
          <Icon className={cn("w-4 h-4", config.color)} />
          <span>{config.label}</span>
          {effectiveStatus !== 'healthy' && (
            <Badge variant="secondary" className="text-[10px]">
              {Math.round(effectiveDiscount * 100)}%
            </Badge>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-72">
        <PlayerStatusPopoverContent
          playerName={playerName}
          selectedStatus={selectedStatus}
          customDiscount={customDiscount}
          notes={notes}
          onStatusSelect={handleStatusSelect}
          onDiscountChange={setCustomDiscount}
          onNotesChange={setNotes}
          onSave={handleSave}
        />
      </PopoverContent>
    </Popover>
  );
}

interface PopoverContentProps {
  playerName: string;
  selectedStatus: PlayerHealthStatus;
  customDiscount: number;
  notes: string;
  onStatusSelect: (status: PlayerHealthStatus) => void;
  onDiscountChange: (discount: number) => void;
  onNotesChange: (notes: string) => void;
  onSave: () => void;
}

function PlayerStatusPopoverContent({
  playerName,
  selectedStatus,
  customDiscount,
  notes,
  onStatusSelect,
  onDiscountChange,
  onNotesChange,
  onSave,
}: PopoverContentProps) {
  return (
    <div className="space-y-4">
      <div>
        <h4 className="font-semibold text-sm">{playerName} Status</h4>
        <p className="text-xs text-muted-foreground">
          Set health status to adjust performance in simulations
        </p>
      </div>

      {/* Status Options */}
      <div className="grid grid-cols-2 gap-2">
        {(Object.keys(STATUS_CONFIG) as PlayerHealthStatus[]).map((status) => {
          const cfg = STATUS_CONFIG[status];
          const StatusIcon = cfg.icon;
          const isSelected = selectedStatus === status;
          
          return (
            <button
              key={status}
              onClick={() => onStatusSelect(status)}
              className={cn(
                "flex items-center gap-2 p-2 rounded-lg border transition-all",
                isSelected
                  ? "border-primary bg-primary/10"
                  : "border-border hover:bg-muted"
              )}
            >
              <StatusIcon className={cn("w-4 h-4", cfg.color)} />
              <span className="text-sm">{cfg.label}</span>
              {isSelected && <Check className="w-3 h-3 ml-auto text-primary" />}
            </button>
          );
        })}
      </div>

      {/* Custom Discount Slider */}
      {selectedStatus !== 'healthy' && (
        <div className="space-y-2">
          <div className="flex justify-between items-center">
            <Label className="text-xs">Performance Level</Label>
            <Badge variant="outline">{Math.round(customDiscount * 100)}%</Badge>
          </div>
          <Slider
            value={[customDiscount * 100]}
            onValueChange={([v]) => onDiscountChange(v / 100)}
            min={30}
            max={100}
            step={5}
          />
          <p className="text-[10px] text-muted-foreground">
            Lower = more impacted. Affects animation speed in play simulation.
          </p>
        </div>
      )}

      {/* Notes */}
      {selectedStatus !== 'healthy' && (
        <div className="space-y-2">
          <Label className="text-xs">Notes (optional)</Label>
          <Textarea
            value={notes}
            onChange={(e) => onNotesChange(e.target.value)}
            placeholder="e.g., sprained ankle, cold symptoms..."
            className="h-16 text-xs"
          />
        </div>
      )}

      <Button onClick={onSave} className="w-full" size="sm">
        Save Status
      </Button>
    </div>
  );
}
