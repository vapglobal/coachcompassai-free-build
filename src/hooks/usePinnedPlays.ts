import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';

export interface PinnedPlay {
  id: string;
  play_id: string;
  user_id: string;
  display_order: number;
  label: string | null;
  created_at: string;
}

export function usePinnedPlays() {
  const { user } = useAuth();

  const query = useQuery({
    queryKey: ['pinned_plays', user?.id],
    queryFn: async (): Promise<PinnedPlay[]> => {
      const { data, error } = await supabase
        .from('pinned_plays')
        .select('*')
        .order('display_order');

      if (error) throw error;
      return data || [];
    },
    enabled: !!user,
  });

  const queryClient = useQueryClient();

  const pinPlay = useMutation({
    mutationFn: async ({ playId, label }: { playId: string; label?: string }) => {
      const currentPins = query.data || [];
      const { error } = await supabase
        .from('pinned_plays')
        .insert({
          play_id: playId,
          user_id: user!.id,
          display_order: currentPins.length,
          label: label || null,
        });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pinned_plays'] });
      toast.success('Play pinned');
    },
    onError: (e) => toast.error('Failed to pin: ' + e.message),
  });

  const unpinPlay = useMutation({
    mutationFn: async (pinnedId: string) => {
      const { error } = await supabase
        .from('pinned_plays')
        .delete()
        .eq('id', pinnedId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pinned_plays'] });
      toast.success('Play unpinned');
    },
    onError: (e) => toast.error('Failed to unpin: ' + e.message),
  });

  const isPinned = (playId: string) => 
    (query.data || []).some(p => p.play_id === playId);

  return {
    pinnedPlays: query.data || [],
    isLoading: query.isLoading,
    pinPlay,
    unpinPlay,
    isPinned,
  };
}
