import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { FullWeekendLineup } from './useMultiGameLineup';
import { Json } from '@/integrations/supabase/types';
export interface SavedLineup {
  id: string;
  name: string;
  game_date: string;
  lineup_data: FullWeekendLineup;
  game1_profile_id: string | null;
  game2_profile_id: string | null;
  is_active: boolean;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export function useSavedLineups(gameDate?: string) {
  const queryClient = useQueryClient();

  const { data: savedLineups = [], isLoading } = useQuery({
    queryKey: ['saved-lineups', gameDate],
    queryFn: async (): Promise<SavedLineup[]> => {
      let query = supabase
        .from('saved_lineups')
        .select('*')
        .order('created_at', { ascending: false });

      if (gameDate) {
        query = query.eq('game_date', gameDate);
      }

      const { data, error } = await query;
      if (error) throw error;
      
      return (data || []).map(row => ({
        ...row,
        lineup_data: row.lineup_data as unknown as FullWeekendLineup,
      })) as SavedLineup[];
    },
  });

  const saveLineup = useMutation({
    mutationFn: async ({
      name,
      lineup,
      gameDate,
      game1ProfileId,
      game2ProfileId,
      notes,
    }: {
      name: string;
      lineup: FullWeekendLineup;
      gameDate: string;
      game1ProfileId: string | null;
      game2ProfileId: string | null;
      notes?: string;
    }) => {
      const { data, error } = await supabase
        .from('saved_lineups')
        .insert([{
          name,
          lineup_data: JSON.parse(JSON.stringify(lineup)) as Json,
          game_date: gameDate,
          game1_profile_id: game1ProfileId,
          game2_profile_id: game2ProfileId,
          notes: notes || null,
          is_active: true,
        }])
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['saved-lineups'] });
      toast.success('Lineup saved!');
    },
    onError: (error) => {
      toast.error('Failed to save lineup: ' + error.message);
    },
  });

  const updateLineup = useMutation({
    mutationFn: async ({
      id,
      name,
      lineup,
      game1ProfileId,
      game2ProfileId,
      notes,
    }: {
      id: string;
      name?: string;
      lineup?: FullWeekendLineup;
      game1ProfileId?: string | null;
      game2ProfileId?: string | null;
      notes?: string | null;
    }) => {
      const updates: Record<string, unknown> = { updated_at: new Date().toISOString() };
      if (name !== undefined) updates.name = name;
      if (lineup !== undefined) updates.lineup_data = lineup;
      if (game1ProfileId !== undefined) updates.game1_profile_id = game1ProfileId;
      if (game2ProfileId !== undefined) updates.game2_profile_id = game2ProfileId;
      if (notes !== undefined) updates.notes = notes;

      const { error } = await supabase
        .from('saved_lineups')
        .update(updates as never)
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['saved-lineups'] });
      toast.success('Lineup updated!');
    },
    onError: (error) => {
      toast.error('Failed to update lineup: ' + error.message);
    },
  });

  const deleteLineup = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('saved_lineups')
        .delete()
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['saved-lineups'] });
      toast.success('Lineup deleted');
    },
    onError: (error) => {
      toast.error('Failed to delete lineup: ' + error.message);
    },
  });

  const loadLineup = async (id: string): Promise<SavedLineup | null> => {
    const found = savedLineups.find(l => l.id === id);
    if (found) return found;

    const { data, error } = await supabase
      .from('saved_lineups')
      .select('*')
      .eq('id', id)
      .single();

    if (error) {
      toast.error('Failed to load lineup');
      return null;
    }

    return {
      ...data,
      lineup_data: data.lineup_data as unknown as FullWeekendLineup,
    } as SavedLineup;
  };

  return {
    savedLineups,
    isLoading,
    saveLineup,
    updateLineup,
    deleteLineup,
    loadLineup,
  };
}
