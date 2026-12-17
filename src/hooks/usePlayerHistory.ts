import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { PlayerAttributeHistory, PlayerAward } from '@/types';
import { toast } from 'sonner';

export function usePlayerHistory(playerId?: string) {
  const queryClient = useQueryClient();

  // Fetch attribute history for a player
  const { data: history = [], isLoading: historyLoading } = useQuery({
    queryKey: ['player-history', playerId],
    queryFn: async (): Promise<PlayerAttributeHistory[]> => {
      if (!playerId) return [];
      
      const { data, error } = await supabase
        .from('player_attribute_history')
        .select('*')
        .eq('player_id', playerId)
        .order('recorded_at', { ascending: true });

      if (error) throw error;
      return data as PlayerAttributeHistory[];
    },
    enabled: !!playerId,
  });

  // Fetch all awards
  const { data: awards = [], isLoading: awardsLoading } = useQuery({
    queryKey: ['player-awards', playerId],
    queryFn: async (): Promise<PlayerAward[]> => {
      let query = supabase
        .from('player_awards')
        .select('*')
        .order('awarded_at', { ascending: false });

      if (playerId) {
        query = query.eq('player_id', playerId);
      }

      const { data, error } = await query;
      if (error) throw error;
      return data as PlayerAward[];
    },
  });

  // Record a new attribute snapshot
  const recordSnapshot = useMutation({
    mutationFn: async (snapshot: Omit<PlayerAttributeHistory, 'id' | 'created_at'>) => {
      const { error } = await supabase
        .from('player_attribute_history')
        .insert(snapshot);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['player-history'] });
      queryClient.invalidateQueries({ queryKey: ['all-player-history'] });
    },
    onError: (error) => {
      toast.error('Failed to record snapshot: ' + error.message);
    },
  });

  // Backfill historical snapshots (bulk insert)
  const backfillSnapshots = useMutation({
    mutationFn: async (snapshots: Omit<PlayerAttributeHistory, 'id' | 'created_at'>[]) => {
      if (snapshots.length === 0) return;
      
      const { error } = await supabase
        .from('player_attribute_history')
        .insert(snapshots);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['player-history'] });
      queryClient.invalidateQueries({ queryKey: ['all-player-history'] });
      toast.success('Historical data backfilled');
    },
    onError: (error) => {
      toast.error('Failed to backfill: ' + error.message);
    },
  });

  // Add an award
  const addAward = useMutation({
    mutationFn: async (award: Omit<PlayerAward, 'id' | 'created_at'>) => {
      const { error } = await supabase
        .from('player_awards')
        .insert(award);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['player-awards'] });
      toast.success('Award added');
    },
    onError: (error) => {
      toast.error('Failed to add award: ' + error.message);
    },
  });

  // Delete an award
  const deleteAward = useMutation({
    mutationFn: async (awardId: string) => {
      const { error } = await supabase
        .from('player_awards')
        .delete()
        .eq('id', awardId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['player-awards'] });
      toast.success('Award removed');
    },
    onError: (error) => {
      toast.error('Failed to remove award: ' + error.message);
    },
  });

  return {
    history,
    awards,
    historyLoading,
    awardsLoading,
    recordSnapshot,
    backfillSnapshots,
    addAward,
    deleteAward,
  };
}

// Hook to get all awards across all players
export function useAllAwards() {
  const queryClient = useQueryClient();

  const { data: allAwards = [], isLoading } = useQuery({
    queryKey: ['all-awards'],
    queryFn: async (): Promise<PlayerAward[]> => {
      const { data, error } = await supabase
        .from('player_awards')
        .select('*')
        .order('awarded_at', { ascending: false });

      if (error) throw error;
      return data as PlayerAward[];
    },
  });

  return { allAwards, isLoading };
}

// Hook to get all player attribute history for team-wide analytics
export function useAllPlayerHistory() {
  const { data: allHistory = [], isLoading } = useQuery({
    queryKey: ['all-player-history'],
    queryFn: async (): Promise<PlayerAttributeHistory[]> => {
      const { data, error } = await supabase
        .from('player_attribute_history')
        .select('*')
        .order('recorded_at', { ascending: true });

      if (error) throw error;
      return data as PlayerAttributeHistory[];
    },
  });

  return { allHistory, isLoading };
}
