import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { DefensiveScheme, DefensivePosition } from '@/types/whiteboard';
import { toast } from 'sonner';

export function useDefensiveSchemes() {
  return useQuery({
    queryKey: ['defensive_schemes'],
    queryFn: async (): Promise<DefensiveScheme[]> => {
      const { data, error } = await supabase
        .from('defensive_schemes')
        .select('*')
        .order('is_preset', { ascending: false })
        .order('name');

      if (error) throw error;
      
      return (data || []).map(row => ({
        id: row.id,
        name: row.name,
        shortName: row.short_name,
        description: row.description || '',
        coverageType: row.coverage_type as 'man' | 'zone' | 'hybrid',
        positions: (row.positions as unknown as DefensivePosition[]) || [],
        strengths: row.strengths || [],
        weaknesses: row.weaknesses || [],
        bestAgainst: row.best_against || [],
        isPreset: row.is_preset ?? true,
      }));
    },
  });
}

export function useDefensiveSchemeMutations() {
  const queryClient = useQueryClient();

  const createScheme = useMutation({
    mutationFn: async (scheme: Omit<DefensiveScheme, 'id'>) => {
      const { data, error } = await supabase
        .from('defensive_schemes')
        .insert({
          name: scheme.name,
          short_name: scheme.shortName,
          description: scheme.description,
          coverage_type: scheme.coverageType,
          positions: scheme.positions as any,
          strengths: scheme.strengths,
          weaknesses: scheme.weaknesses,
          best_against: scheme.bestAgainst,
          is_preset: false,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['defensive_schemes'] });
      toast.success('Defensive scheme saved');
    },
    onError: (error) => {
      toast.error('Failed to save scheme: ' + error.message);
    },
  });

  return { createScheme };
}
