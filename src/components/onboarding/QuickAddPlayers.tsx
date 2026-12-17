import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { UserPlus } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { supabase } from '@/integrations/supabase/client';
import { useCurrentTeam } from '@/hooks/useTeams';
import { isDemoMode } from '@/lib/demoTeam';
import { parsePlayerLines } from '@/lib/setupChecklist';

type QuickAddPlayersProps = {
  takenNumbers?: number[];
  onAdded?: (count: number) => void;
  autoFocus?: boolean;
};

/** The fastest way onto the roster: one player per line, jersey number optional. Saves to the current team. */
export function QuickAddPlayers({ takenNumbers = [], onAdded, autoFocus }: QuickAddPlayersProps) {
  const { currentTeam } = useCurrentTeam();
  const queryClient = useQueryClient();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const rows = parsePlayerLines(text, takenNumbers);

  const save = async () => {
    if (rows.length === 0) return;
    if (isDemoMode()) {
      toast.info('Demo mode: sample team, nothing is saved.');
      return;
    }
    if (!currentTeam?.id) {
      setError('Pick or create a team first.');
      return;
    }
    setBusy(true);
    setError('');
    const { error: insertError } = await supabase
      .from('players')
      .insert(rows.map((r) => ({ ...r, team_id: currentTeam.id, availability: true })));
    setBusy(false);
    if (insertError) {
      setError(`Could not add players: ${insertError.message}`);
      return;
    }
    setText('');
    await queryClient.invalidateQueries({ queryKey: ['players'] });
    toast.success(`Added ${rows.length} player${rows.length === 1 ? '' : 's'}`);
    onAdded?.(rows.length);
  };

  return (
    <div className="space-y-2" data-testid="quick-add-players">
      <Label htmlFor="quick-add-players">Player names, one per line (jersey number optional)</Label>
      <Textarea
        id="quick-add-players"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={'Ava 12\nBen 7\nCara'}
        rows={4}
        autoFocus={autoFocus}
        className="text-base"
      />
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button type="button" className="min-h-11 w-full gap-2 sm:w-auto" disabled={busy || rows.length === 0} onClick={save}>
        <UserPlus className="h-4 w-4" aria-hidden />
        {busy ? 'Adding...' : rows.length > 0 ? `Add ${rows.length} player${rows.length === 1 ? '' : 's'}` : 'Add players'}
      </Button>
    </div>
  );
}

export default QuickAddPlayers;
