import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { LineupProfile, StrategyType } from '@/types';
import { toast } from 'sonner';

// Type for raw database response (until types are regenerated)
interface LineupProfileRow {
  id: string;
  name: string;
  description: string | null;
  strategy_type: string;
  is_default: boolean;
  config: Record<string, unknown>;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export function useLineupProfiles() {
  const queryClient = useQueryClient();

  const { data: profiles = [], isLoading } = useQuery({
    queryKey: ['lineup-profiles'],
    queryFn: async (): Promise<LineupProfile[]> => {
      const { data, error } = await supabase
        .from('lineup_profiles' as 'players') // Type cast until types regenerate
        .select('*')
        .order('is_default', { ascending: false })
        .order('name');

      if (error) throw error;
      
      return ((data || []) as unknown as LineupProfileRow[]).map(p => ({
        ...p,
        strategy_type: p.strategy_type as StrategyType,
        config: (p.config as LineupProfile['config']) || {},
      }));
    },
  });

  const createProfile = useMutation({
    mutationFn: async (profile: Omit<LineupProfile, 'id' | 'created_at' | 'updated_at' | 'created_by'>) => {
      const { error } = await supabase
        .from('lineup_profiles' as 'players')
        .insert({
          name: profile.name,
          description: profile.description,
          strategy_type: profile.strategy_type,
          is_default: profile.is_default,
          config: profile.config,
        } as never);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['lineup-profiles'] });
      toast.success('Profile created');
    },
    onError: (error) => {
      toast.error('Failed to create profile: ' + error.message);
    },
  });

  const updateProfile = useMutation({
    mutationFn: async (profile: Partial<LineupProfile> & { id: string }) => {
      const { error } = await supabase
        .from('lineup_profiles' as 'players')
        .update({
          name: profile.name,
          description: profile.description,
          strategy_type: profile.strategy_type,
          is_default: profile.is_default,
          config: profile.config,
          updated_at: new Date().toISOString(),
        } as never)
        .eq('id' as 'name', profile.id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['lineup-profiles'] });
      toast.success('Profile updated');
    },
    onError: (error) => {
      toast.error('Failed to update profile: ' + error.message);
    },
  });

  const deleteProfile = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('lineup_profiles' as 'players')
        .delete()
        .eq('id' as 'name', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['lineup-profiles'] });
      toast.success('Profile deleted');
    },
    onError: (error) => {
      toast.error('Failed to delete profile: ' + error.message);
    },
  });

  const defaultProfile = profiles.find(p => p.is_default) || profiles[0];

  return {
    profiles,
    defaultProfile,
    isLoading,
    createProfile,
    updateProfile,
    deleteProfile,
  };
}
