import { useState, useCallback, useRef } from 'react';
import { PlayerWithAttributes } from '@/types';
import { QuickStatKey, QUICK_STATS, getCelebration } from '@/types/quickStats';
import { cn } from '@/lib/utils';
import { triggerHaptic } from '@/lib/haptics';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverAnchor } from '@/components/ui/popover';
import { Button } from '@/components/ui/button';
import { Minus, Plus, Check } from 'lucide-react';

interface TapStatCellProps {
  player: PlayerWithAttributes;
  statKey: QuickStatKey;
  count: number;
  onTap: (playerId: string, statKey: QuickStatKey) => void;
  onSetValue?: (playerId: string, statKey: QuickStatKey, value: number) => void;
  disabled?: boolean;
}

export function TapStatCell({ player, statKey, count, onTap, onSetValue, disabled }: TapStatCellProps) {
  const [flash, setFlash] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editValue, setEditValue] = useState(count);
  const longPressTimer = useRef<NodeJS.Timeout | null>(null);
  const isLongPress = useRef(false);
  const stat = QUICK_STATS[statKey];

  const handleTap = useCallback(() => {
    if (disabled || isLongPress.current) return;
    
    setFlash(true);
    triggerHaptic('light');
    setTimeout(() => setFlash(false), 200);
    
    onTap(player.id, statKey);
  }, [player.id, statKey, onTap, disabled]);

  const handlePointerDown = useCallback(() => {
    if (disabled) return;
    isLongPress.current = false;
    
    longPressTimer.current = setTimeout(() => {
      isLongPress.current = true;
      triggerHaptic('medium');
      setEditValue(count);
      setEditOpen(true);
    }, 500);
  }, [count, disabled]);

  const handlePointerUp = useCallback(() => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  }, []);

  const handlePointerLeave = useCallback(() => {
    if (longPressTimer.current) {
      clearTimeout(longPressTimer.current);
      longPressTimer.current = null;
    }
  }, []);

  const handleIncrement = (e: React.MouseEvent) => {
    e.stopPropagation();
    triggerHaptic('light');
    setEditValue(v => v + 1);
  };

  const handleDecrement = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (editValue > 0) {
      triggerHaptic('light');
      setEditValue(v => v - 1);
    }
  };

  const handleConfirm = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (onSetValue) {
      triggerHaptic('success');
      onSetValue(player.id, statKey, editValue);
    } else {
      // Fallback: use onTap to adjust incrementally
      const diff = editValue - count;
      if (diff > 0) {
        for (let i = 0; i < diff; i++) {
          onTap(player.id, statKey);
        }
        triggerHaptic('success');
      }
    }
    setEditOpen(false);
  };

  return (
    <Popover open={editOpen} onOpenChange={(open) => {
      if (!open) {
        setEditOpen(false);
        setTimeout(() => { isLongPress.current = false; }, 50);
      }
    }}>
      <PopoverAnchor asChild>
        <button
          onClick={handleTap}
          onPointerDown={handlePointerDown}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerLeave}
          onContextMenu={(e) => e.preventDefault()}
          disabled={disabled}
          className={cn(
            "relative w-full h-10 rounded border transition-all duration-100",
            "flex flex-col items-center justify-center",
            "active:scale-95 touch-manipulation select-none",
            count === 0 && "border-border/50 bg-card/50",
            count === 1 && "border-success/40 bg-success/10",
            count === 2 && "border-success bg-success/15",
            count >= 3 && "border-primary bg-primary/15",
            flash && "ring-2 ring-primary/50 scale-105",
            disabled && "opacity-50 cursor-not-allowed"
          )}
        >
          <span className={cn(
            "text-sm font-bold transition-all",
            count === 0 && "text-muted-foreground",
            count >= 1 && "text-foreground",
            count >= 3 && "text-primary"
          )}>
            {count > 0 ? count : stat.icon}
          </span>
          
          {count > 0 && (
            <span className="text-[8px] absolute -top-0.5 -right-0.5">
              {getCelebration(count)}
            </span>
          )}
        </button>
      </PopoverAnchor>
      <PopoverContent className="w-44 p-3" align="center">
        <div className="space-y-3" onClick={(e) => e.stopPropagation()}>
          <div className="text-center text-xs text-muted-foreground">
            Edit {stat.label}
          </div>
          <div className="flex items-center justify-center gap-2">
            <Button 
              variant="outline" 
              size="icon" 
              className="h-8 w-8"
              onClick={handleDecrement}
              disabled={editValue <= 0}
            >
              <Minus className="h-4 w-4" />
            </Button>
            <Input
              type="number"
              value={editValue}
              onChange={(e) => setEditValue(Math.max(0, parseInt(e.target.value) || 0))}
              className="w-14 h-8 text-center text-lg font-bold"
              min={0}
              onClick={(e) => e.stopPropagation()}
            />
            <Button 
              variant="outline" 
              size="icon" 
              className="h-8 w-8"
              onClick={handleIncrement}
            >
              <Plus className="h-4 w-4" />
            </Button>
          </div>
          <Button 
            size="sm" 
            className="w-full gap-2" 
            onClick={handleConfirm}
          >
            <Check className="h-4 w-4" />
            Save
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  );
}
