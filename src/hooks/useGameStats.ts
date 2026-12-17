import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { GameStat, MetricType } from '@/types';
import { toast } from 'sonner';

interface UseGameStatsOptions {
  gameDate?: string;
  gameId?: string;
  half?: 1 | 2;
}

export function useGameStats(options: UseGameStatsOptions = {}) {
  const queryClient = useQueryClient();
  const today = options.gameDate || new Date().toISOString().split('T')[0];

  const { data: stats = [], isLoading, error } = useQuery({
    queryKey: ['game_stats', today, options.gameId],
    queryFn: async (): Promise<GameStat[]> => {
      let query = supabase
        .from('game_stats')
        .select('*')
        .eq('game_date', today)
        .order('created_at', { ascending: false });

      const { data, error } = await query;

      if (error) throw error;
      return data as GameStat[];
    },
  });

  const recordStat = useMutation({
    mutationFn: async ({ 
      playerId, 
      metricType, 
      gameDate,
      value = 1 
    }: { 
      playerId: string; 
      metricType: MetricType;
      gameDate?: string;
      value?: number;
    }) => {
      const { error } = await supabase
        .from('game_stats')
        .insert({
          player_id: playerId,
          metric_type: metricType,
          game_date: gameDate || today,
          value,
        });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['game_stats'] });
    },
    onError: (error) => {
      toast.error('Failed to record stat: ' + error.message);
    },
  });

  const deleteStat = useMutation({
    mutationFn: async (statId: string) => {
      const { error } = await supabase
        .from('game_stats')
        .delete()
        .eq('id', statId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['game_stats'] });
      toast.success('Stat removed');
    },
    onError: (error) => {
      toast.error('Failed to delete stat: ' + error.message);
    },
  });

  const updateStat = useMutation({
    mutationFn: async ({ 
      id, 
      value, 
      metricType 
    }: { 
      id: string; 
      value?: number; 
      metricType?: MetricType 
    }) => {
      const updates: Record<string, unknown> = {};
      if (value !== undefined) updates.value = value;
      if (metricType) updates.metric_type = metricType;

      const { error } = await supabase
        .from('game_stats')
        .update(updates as never)
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['game_stats'] });
    },
    onError: (error) => {
      toast.error('Failed to update stat: ' + error.message);
    },
  });

  const getPlayerStats = (playerId: string) => {
    return stats.filter(s => s.player_id === playerId);
  };

  const getStatCount = (playerId: string, metricType: MetricType) => {
    return stats.filter(s => s.player_id === playerId && s.metric_type === metricType).length;
  };

  return {
    stats,
    isLoading,
    error,
    recordStat,
    deleteStat,
    updateStat,
    getPlayerStats,
    getStatCount,
  };
}

// Fetch all games for dropdown
export function useGames() {
  return useQuery({
    queryKey: ['games'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('games')
        .select('*')
        .order('game_date', { ascending: false })
        .limit(50);

      if (error) throw error;
      return data;
    },
  });
}

// Fetch stats for a date range (for analytics)
export function useStatsRange(startDate: string, endDate: string) {
  return useQuery({
    queryKey: ['game_stats_range', startDate, endDate],
    queryFn: async (): Promise<GameStat[]> => {
      const { data, error } = await supabase
        .from('game_stats')
        .select('*')
        .gte('game_date', startDate)
        .lte('game_date', endDate)
        .order('game_date', { ascending: false });

      if (error) throw error;
      return data as GameStat[];
    },
  });
}
