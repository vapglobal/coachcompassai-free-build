import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { OpponentTeam } from '@/types/whiteboard';
import { toast } from 'sonner';

export function useOpponentTeams() {
  return useQuery({
    queryKey: ['opponent_teams'],
    queryFn: async (): Promise<OpponentTeam[]> => {
      const { data, error } = await supabase
        .from('opponent_teams')
        .select('*')
        .order('name');

      if (error) throw error;
      
      return (data || []).map(row => ({
        id: row.id,
        name: row.name,
        color: row.color || undefined,
        gradeLevel: row.grade_level || '4th',
        averageSpeed: Number(row.average_speed) || 7,
        averageAthleticism: Number(row.average_athleticism) || 7,
        averageLeadership: Number(row.average_leadership) || 6,
        averageAwareness: Number(row.average_awareness) || 6,
        winCount: row.win_count || 0,
        lossCount: row.loss_count || 0,
        notes: row.notes || undefined,
        isActive: row.is_active ?? true,
      }));
    },
  });
}

export function useOpponentTeamMutations() {
  const queryClient = useQueryClient();

  const createTeam = useMutation({
    mutationFn: async (team: Omit<OpponentTeam, 'id'>) => {
      const { data, error } = await supabase
        .from('opponent_teams')
        .insert({
          name: team.name,
          color: team.color,
          grade_level: team.gradeLevel,
          average_speed: team.averageSpeed,
          average_athleticism: team.averageAthleticism,
          average_leadership: team.averageLeadership,
          average_awareness: team.averageAwareness,
          win_count: team.winCount,
          loss_count: team.lossCount,
          notes: team.notes,
          is_active: team.isActive,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['opponent_teams'] });
      toast.success('Opponent team created');
    },
    onError: (error) => {
      toast.error('Failed to create team: ' + error.message);
    },
  });

  const updateTeam = useMutation({
    mutationFn: async ({ id, ...updates }: Partial<OpponentTeam> & { id: string }) => {
      const { error } = await supabase
        .from('opponent_teams')
        .update({
          name: updates.name,
          color: updates.color,
          grade_level: updates.gradeLevel,
          average_speed: updates.averageSpeed,
          average_athleticism: updates.averageAthleticism,
          average_leadership: updates.averageLeadership,
          average_awareness: updates.averageAwareness,
          win_count: updates.winCount,
          loss_count: updates.lossCount,
          notes: updates.notes,
          is_active: updates.isActive,
        })
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['opponent_teams'] });
      toast.success('Opponent team updated');
    },
    onError: (error) => {
      toast.error('Failed to update team: ' + error.message);
    },
  });

  const deleteTeam = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('opponent_teams')
        .delete()
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['opponent_teams'] });
      toast.success('Opponent team deleted');
    },
    onError: (error) => {
      toast.error('Failed to delete team: ' + error.message);
    },
  });

  return { createTeam, updateTeam, deleteTeam };
}
