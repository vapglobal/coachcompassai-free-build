import { useState, useMemo, useCallback } from 'react';
import { PlayerWithAttributes, SKILL_ATTRIBUTES, SkillKey } from '@/types';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Switch } from '@/components/ui/switch';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { Check, X, ChevronUp, ChevronDown, Save, HelpCircle } from 'lucide-react';
import { toast } from 'sonner';

interface EditableSkillsGridProps {
  players: PlayerWithAttributes[];
  onSaveSkills: (playerId: string, skills: Record<SkillKey, number>) => Promise<void>;
  onToggleAvailability?: (playerId: string, available: boolean) => void;
  isEditable?: boolean;
}

type SortKey = 'name' | 'jersey_number' | 'composite' | SkillKey;

export function EditableSkillsGrid({ 
  players, 
  onSaveSkills, 
  onToggleAvailability,
  isEditable = true 
}: EditableSkillsGridProps) {
  const [editingCell, setEditingCell] = useState<{ playerId: string; skill: SkillKey } | null>(null);
  const [editValue, setEditValue] = useState('');
  const [pendingChanges, setPendingChanges] = useState<Record<string, Partial<Record<SkillKey, number>>>>({});
  const [sortKey, setSortKey] = useState<SortKey>('name');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [savingPlayer, setSavingPlayer] = useState<string | null>(null);

  // Calculate composite for a player including pending changes
  const getComposite = useCallback((player: PlayerWithAttributes) => {
    const pending = pendingChanges[player.id];
    let total = 0;
    SKILL_ATTRIBUTES.forEach(attr => {
      const key = attr.key as SkillKey;
      if (pending?.[key] !== undefined) {
        total += pending[key];
      } else {
        total += (player.attributes?.[key] as number) || 3;
      }
    });
    return total;
  }, [pendingChanges]);

  // Get current value (pending or saved)
  const getValue = useCallback((player: PlayerWithAttributes, skill: SkillKey): number => {
    return pendingChanges[player.id]?.[skill] ?? (player.attributes?.[skill] as number) ?? 3;
  }, [pendingChanges]);

  // Sorted players
  const sortedPlayers = useMemo(() => {
    return [...players].sort((a, b) => {
      let aVal: number | string;
      let bVal: number | string;

      if (sortKey === 'name') {
        aVal = a.name.toLowerCase();
        bVal = b.name.toLowerCase();
      } else if (sortKey === 'jersey_number') {
        aVal = a.jersey_number;
        bVal = b.jersey_number;
      } else if (sortKey === 'composite') {
        aVal = getComposite(a);
        bVal = getComposite(b);
      } else {
        aVal = getValue(a, sortKey);
        bVal = getValue(b, sortKey);
      }

      if (aVal < bVal) return sortDir === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });
  }, [players, sortKey, sortDir, getComposite, getValue]);

  const handleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir(d => d === 'asc' ? 'desc' : 'asc');
    } else {
      setSortKey(key);
      setSortDir('asc');
    }
  };

  const startEdit = (playerId: string, skill: SkillKey, currentValue: number) => {
    if (!isEditable) return;
    setEditingCell({ playerId, skill });
    setEditValue(String(currentValue));
  };

  const cancelEdit = () => {
    setEditingCell(null);
    setEditValue('');
  };

  const confirmEdit = async () => {
    if (!editingCell) return;
    
    let val = parseInt(editValue, 10);
    if (isNaN(val)) val = 3;
    if (val < 1) val = 1;
    if (val > 10) val = 10;

    const player = players.find(p => p.id === editingCell.playerId);
    if (!player) return;

    const currentValue = (player.attributes?.[editingCell.skill] as number) ?? 3;
    
    // Only save if value actually changed
    if (val !== currentValue) {
      // Build full skills object with new value
      const fullSkills: Record<SkillKey, number> = {} as Record<SkillKey, number>;
      SKILL_ATTRIBUTES.forEach(attr => {
        const key = attr.key as SkillKey;
        if (key === editingCell.skill) {
          fullSkills[key] = val;
        } else {
          fullSkills[key] = (player.attributes?.[key] as number) ?? 3;
        }
      });

      // Auto-save immediately
      try {
        await onSaveSkills(player.id, fullSkills);
      } catch (error) {
        console.error('Failed to save:', error);
      }
    }

    setEditingCell(null);
    setEditValue('');
  };

  const handleSavePlayer = async (player: PlayerWithAttributes) => {
    const changes = pendingChanges[player.id];
    if (!changes || Object.keys(changes).length === 0) {
      toast.info('No changes to save');
      return;
    }

    setSavingPlayer(player.id);
    try {
      // Merge current values with pending changes
      const fullSkills: Record<SkillKey, number> = {} as Record<SkillKey, number>;
      SKILL_ATTRIBUTES.forEach(attr => {
        const key = attr.key as SkillKey;
        fullSkills[key] = changes[key] ?? (player.attributes?.[key] as number) ?? 3;
      });

      await onSaveSkills(player.id, fullSkills);
      
      // Clear pending changes for this player
      setPendingChanges(prev => {
        const { [player.id]: _, ...rest } = prev;
        return rest;
      });
    } finally {
      setSavingPlayer(null);
    }
  };

  const hasChanges = (playerId: string) => {
    return pendingChanges[playerId] && Object.keys(pendingChanges[playerId]).length > 0;
  };

  const getSkillColor = (val: number) => {
    if (val >= 9) return 'text-primary font-bold';
    if (val >= 7) return 'text-success font-semibold';
    if (val >= 5) return '';
    if (val >= 3) return 'text-warning';
    return 'text-destructive';
  };

  return (
    <TooltipProvider delayDuration={200}>
      <div className="rounded-lg border border-border overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                <TableHead 
                  className="sticky left-0 bg-muted/50 z-10 cursor-pointer hover:bg-muted"
                  onClick={() => handleSort('jersey_number')}
                >
                  <div className="flex items-center gap-1">
                    #
                    {sortKey === 'jersey_number' && (sortDir === 'asc' ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />)}
                  </div>
                </TableHead>
                <TableHead 
                  className="cursor-pointer hover:bg-muted"
                  onClick={() => handleSort('name')}
                >
                  <div className="flex items-center gap-1">
                    Name
                    {sortKey === 'name' && (sortDir === 'asc' ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />)}
                  </div>
                </TableHead>
                {SKILL_ATTRIBUTES.map(attr => (
                  <TableHead 
                    key={attr.key}
                    className="text-center cursor-pointer hover:bg-muted w-14"
                    onClick={() => handleSort(attr.key as SkillKey)}
                  >
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <div className="flex items-center justify-center gap-0.5">
                          {attr.shortLabel}
                          {sortKey === attr.key && (sortDir === 'asc' ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />)}
                        </div>
                      </TooltipTrigger>
                      <TooltipContent side="top" className="max-w-[200px]">
                        <p className="font-semibold">{attr.label}</p>
                        <p className="text-xs text-muted-foreground">{attr.description}</p>
                        <p className="text-xs mt-1 text-primary">Rate 1-10 (tap to edit)</p>
                      </TooltipContent>
                    </Tooltip>
                  </TableHead>
                ))}
                <TableHead 
                  className="text-center cursor-pointer hover:bg-muted w-16"
                  onClick={() => handleSort('composite')}
                >
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <div className="flex items-center justify-center gap-0.5">
                        Total
                        {sortKey === 'composite' && (sortDir === 'asc' ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />)}
                      </div>
                    </TooltipTrigger>
                    <TooltipContent side="top">
                      <p className="font-semibold">Composite Score</p>
                      <p className="text-xs text-muted-foreground">Sum of all 8 skills (max 80)</p>
                    </TooltipContent>
                  </Tooltip>
                </TableHead>
                {onToggleAvailability && (
                  <TableHead className="text-center w-16">
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <span>Active</span>
                      </TooltipTrigger>
                      <TooltipContent side="top">
                        <p className="font-semibold">Availability</p>
                        <p className="text-xs text-muted-foreground">Toggle if player is available for games</p>
                      </TooltipContent>
                    </Tooltip>
                  </TableHead>
                )}
                {isEditable && <TableHead className="w-12"></TableHead>}
              </TableRow>
            </TableHeader>
          <TableBody>
            {sortedPlayers.map(player => {
              const composite = getComposite(player);
              const playerHasChanges = hasChanges(player.id);

              return (
                <TableRow 
                  key={player.id} 
                  className={cn(
                    "hover:bg-muted/30",
                    !player.availability && "opacity-50",
                    playerHasChanges && "bg-primary/5"
                  )}
                >
                  <TableCell className="sticky left-0 bg-background font-bold text-primary">
                    {player.jersey_number}
                  </TableCell>
                  <TableCell className="font-medium whitespace-nowrap">
                    {player.name} {player.last_name}
                    {playerHasChanges && (
                      <Badge variant="outline" className="ml-2 text-[10px] px-1 text-warning border-warning">
                        Unsaved
                      </Badge>
                    )}
                  </TableCell>
                  {SKILL_ATTRIBUTES.map(attr => {
                    const skillKey = attr.key as SkillKey;
                    const val = getValue(player, skillKey);
                    const isEditing = editingCell?.playerId === player.id && editingCell?.skill === skillKey;
                    const isPending = pendingChanges[player.id]?.[skillKey] !== undefined;

                    return (
                      <TableCell key={attr.key} className="text-center p-1">
                        {isEditing ? (
                          <div className="flex items-center justify-center gap-0.5">
                            <Input
                              type="number"
                              min={1}
                              max={10}
                              value={editValue}
                              onChange={e => setEditValue(e.target.value)}
                              className="w-12 h-7 text-center p-1"
                              autoFocus
                              onKeyDown={e => {
                                if (e.key === 'Enter') confirmEdit();
                                if (e.key === 'Escape') cancelEdit();
                              }}
                              onBlur={confirmEdit}
                            />
                          </div>
                        ) : (
                          <button
                            onClick={() => isEditable && startEdit(player.id, skillKey, val)}
                            className={cn(
                              "w-10 h-7 rounded text-sm transition-colors",
                              isEditable && "hover:bg-primary/20 cursor-pointer",
                              getSkillColor(val),
                              isPending && "ring-2 ring-primary/50"
                            )}
                            disabled={!isEditable}
                          >
                            {val}
                          </button>
                        )}
                      </TableCell>
                    );
                  })}
                  <TableCell className="text-center">
                    <Badge 
                      variant={composite >= 56 ? 'default' : composite >= 42 ? 'secondary' : 'outline'}
                      className="font-bold"
                    >
                      {composite}
                    </Badge>
                  </TableCell>
                  {onToggleAvailability && (
                    <TableCell className="text-center">
                      <Switch
                        checked={player.availability}
                        onCheckedChange={(checked) => onToggleAvailability(player.id, checked)}
                      />
                    </TableCell>
                  )}
                  {isEditable && (
                    <TableCell>
                      {playerHasChanges && (
                        <Button
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7"
                          onClick={() => handleSavePlayer(player)}
                          disabled={savingPlayer === player.id}
                        >
                          <Save className={cn("w-4 h-4", savingPlayer === player.id && "animate-spin")} />
                        </Button>
                      )}
                    </TableCell>
                  )}
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
      
      {/* Bulk save indicator */}
      {Object.keys(pendingChanges).length > 0 && (
        <div className="p-2 bg-primary/10 border-t border-primary/20 flex items-center justify-between text-sm">
          <span className="text-primary font-medium">
            {Object.keys(pendingChanges).length} player(s) with unsaved changes
          </span>
          <div className="flex gap-2">
            <Button 
              size="sm" 
              variant="ghost"
              onClick={() => setPendingChanges({})}
            >
              Discard All
            </Button>
          </div>
        </div>
      )}
    </div>
    </TooltipProvider>
  );
}