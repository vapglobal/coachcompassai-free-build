import { useEffect, useMemo, useState } from 'react';
import { Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useGamePlanPlays, useGamePlans } from '@/hooks/useGamePlans';
import { cn } from '@/lib/utils';
import type { PlayRef } from '@/lib/situational/session';

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  teamId: string | undefined;
  /** Every play the coach could rotate through. */
  plays: Array<PlayRef & { category?: string }>;
  selected: string[];
  onSave: (ids: string[]) => void;
  /** Start from this game plan when the dialog opens. */
  initialPlanId?: string | null;
}

/**
 * Choose the 5-10 plays for this drive. Tap plays in the order you want to call them, or load a whole
 * game plan. The selection is a list of play ids; the order tapped is the rotation order.
 */
export function PlayPicker({ open, onOpenChange, teamId, plays, selected, onSave, initialPlanId }: Props) {
  const [picked, setPicked] = useState<string[]>(selected);
  const [q, setQ] = useState('');
  const [planId, setPlanId] = useState<string>(initialPlanId ?? '');
  const { data: plans = [] } = useGamePlans(teamId);
  const { data: planPlays = [] } = useGamePlanPlays(planId || undefined);

  useEffect(() => { if (open) { setPicked(selected); setQ(''); } }, [open, selected]);

  // Loading a plan replaces the selection with its plays, in plan order.
  useEffect(() => {
    if (!planId || planPlays.length === 0) return;
    const known = new Set(plays.map((p) => p.id));
    setPicked(planPlays.map((p) => p.play_id).filter((id): id is string => !!id && known.has(id)));
  }, [planId, planPlays, plays]);

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return plays.filter((p) => !needle || `${p.name} ${p.category ?? ''}`.toLowerCase().includes(needle));
  }, [plays, q]);

  const toggle = (id: string) => setPicked((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] max-w-[95vw] overflow-y-auto sm:max-w-lg" data-testid="play-picker">
        <DialogHeader>
          <DialogTitle>Plays for this drive</DialogTitle>
          <DialogDescription>Tap plays in the order you want to call them. Break moves down the list.</DialogDescription>
        </DialogHeader>

        {plans.length > 0 && (
          <div>
            <span className="mb-0.5 block text-xs font-medium text-muted-foreground">Or load a game plan</span>
            <Select value={planId} onValueChange={setPlanId}>
              <SelectTrigger className="h-11 text-base md:text-sm" aria-label="Load a game plan"><SelectValue placeholder="Choose a game plan" /></SelectTrigger>
              <SelectContent>
                {plans.map((p) => <SelectItem key={p.id} value={p.id} className="min-h-[44px]">{p.name}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        )}

        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={`Search ${plays.length} plays`} aria-label="Search plays" className="h-11 text-base md:text-sm" />

        <ul className="max-h-[40vh] divide-y overflow-y-auto rounded-md border" data-testid="play-picker-list">
          {shown.length === 0 && <li className="p-3 text-sm text-muted-foreground">No plays match.</li>}
          {shown.map((p) => {
            const at = picked.indexOf(p.id);
            return (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => toggle(p.id)}
                  aria-pressed={at >= 0}
                  className={cn('flex min-h-11 w-full items-center gap-3 px-3 text-left text-sm hover:bg-muted', at >= 0 && 'bg-primary/5')}
                >
                  <span className={cn('flex h-7 w-7 shrink-0 items-center justify-center rounded-full border font-mono text-xs', at >= 0 ? 'border-primary bg-primary text-primary-foreground' : 'text-transparent')}>
                    {at >= 0 ? at + 1 : <Check className="h-3 w-3" aria-hidden />}
                  </span>
                  <span className="min-w-0 flex-1 truncate">{p.name}</span>
                  {p.category && <span className="shrink-0 text-xs text-muted-foreground">{p.category}</span>}
                </button>
              </li>
            );
          })}
        </ul>

        <DialogFooter className="gap-2 sm:gap-2">
          <Button type="button" variant="ghost" className="min-h-11" onClick={() => setPicked([])}>Clear</Button>
          <Button type="button" className="min-h-11" onClick={() => { onSave(picked); onOpenChange(false); }} data-testid="play-picker-save">
            Use {picked.length} {picked.length === 1 ? 'play' : 'plays'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
