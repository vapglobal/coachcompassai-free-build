import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { PlayerGameStatus, PlayerHealthStatus } from '@/types/whiteboard';
import { toast } from 'sonner';

export function usePlayerGameStatus() {
  return useQuery({
    queryKey: ['player_game_status'],
    queryFn: async (): Promise<PlayerGameStatus[]> => {
      // Get status for today (current game status)
      const today = new Date().toISOString().split('T')[0];
      
      const { data, error } = await supabase
        .from('player_game_status')
        .select('*')
        .lte('effective_date', today)
        .or(`expires_at.is.null,expires_at.gte.${today}`)
        .order('effective_date', { ascending: false });

      if (error) throw error;
      
      // Return only the most recent status per player
      const statusByPlayer = new Map<string, PlayerGameStatus>();
      
      (data || []).forEach(row => {
        if (!statusByPlayer.has(row.player_id)) {
          statusByPlayer.set(row.player_id, {
            id: row.id,
            playerId: row.player_id,
            status: row.status as PlayerHealthStatus,
            discountFactor: Number(row.discount_factor) || 1.0,
            notes: row.notes || undefined,
            effectiveDate: row.effective_date,
            expiresAt: row.expires_at || undefined,
          });
        }
      });
      
      return Array.from(statusByPlayer.values());
    },
  });
}

export function usePlayerGameStatusMutations() {
  const queryClient = useQueryClient();

  const updateStatus = useMutation({
    mutationFn: async ({
      playerId,
      status,
      discountFactor,
      notes,
      expiresAt,
    }: {
      playerId: string;
      status: PlayerHealthStatus;
      discountFactor?: number;
      notes?: string;
      expiresAt?: string;
    }) => {
      const today = new Date().toISOString().split('T')[0];
      
      // Upsert status for today
      const { data, error } = await supabase
        .from('player_game_status')
        .upsert({
          player_id: playerId,
          status,
          discount_factor: discountFactor ?? getDefaultDiscount(status),
          notes,
          effective_date: today,
          expires_at: expiresAt,
        }, {
          onConflict: 'player_id,effective_date',
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['player_game_status'] });
      toast.success('Player status updated');
    },
    onError: (error) => {
      toast.error('Failed to update status: ' + error.message);
    },
  });

  const clearStatus = useMutation({
    mutationFn: async (playerId: string) => {
      const today = new Date().toISOString().split('T')[0];
      
      const { error } = await supabase
        .from('player_game_status')
        .delete()
        .eq('player_id', playerId)
        .eq('effective_date', today);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['player_game_status'] });
      toast.success('Player status cleared');
    },
    onError: (error) => {
      toast.error('Failed to clear status: ' + error.message);
    },
  });

  return { updateStatus, clearStatus };
}

function getDefaultDiscount(status: PlayerHealthStatus): number {
  switch (status) {
    case 'healthy': return 1.0;
    case 'limited': return 0.85;
    case 'sick': return 0.7;
    case 'injured': return 0.5;
    default: return 1.0;
  }
}
