import { useState } from 'react';
import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { useTeams } from '@/hooks/useTeams';
import type { MediaItem } from '@/hooks/useMediaItems';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';

export function AssignMediaTeam({ item, onSaved }: { item: MediaItem; onSaved: (item: MediaItem) => void }) {
  const queryClient = useQueryClient();
  const { user } = useAuth();
  const { teams } = useTeams();
  const [teamId, setTeamId] = useState('');
  const [saving, setSaving] = useState(false);
  if (user?.id !== item.uploaded_by) {
    return <p className="text-sm text-muted-foreground">The uploader needs to assign this item to a team before it can be shared.</p>;
  }

  async function assign(event: React.FormEvent) {
    event.preventDefault();
    if (!teamId || !user || saving) return;
    setSaving(true);
    try {
      const { data: coach, error: accessError } = await supabase.rpc('is_team_coach', { _team_id: teamId });
      if (accessError || coach !== true) throw new Error('Team coach access is required');
      const { data, error } = await supabase.from('media_items')
        .update({ team_id: teamId })
        .eq('id', item.id).eq('uploaded_by', user.id).is('team_id', null).eq('visibility', 'team')
        .select().single();
      if (error) throw error;
      onSaved(data as MediaItem);
      void queryClient.invalidateQueries({ queryKey: ['media_items'] });
      toast.success('Team assigned. You can now share a private link.');
    } catch {
      toast.error('Could not assign this item. Choose a team you coach and try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={assign} className="flex flex-wrap items-end gap-2">
      <label className="block text-sm">
        Team for this upload
        <select className="mt-1 block min-h-9 max-w-full rounded border bg-background px-2" value={teamId} onChange={event => setTeamId(event.target.value)} disabled={saving}>
          <option value="">Choose a team</option>
          {teams.filter(team => team.is_active).map(team => <option key={team.id} value={team.id}>{team.name}{team.season ? ` · ${team.season}` : ''}</option>)}
        </select>
      </label>
      <Button size="sm" variant="outline" type="submit" disabled={!teamId || saving}>Assign to team</Button>
      <p className="w-full text-xs text-muted-foreground">Assigning this item makes it available to signed-in members of the selected team.</p>
    </form>
  );
}
