import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useContentVisibility } from '@/hooks/useContentVisibility';
import { drillBookKey } from '@/lib/contentVisibility/registry';
import { supabase } from '@/integrations/supabase/client';
import { invokeAi, notifyAiBlocked } from '@/lib/aiConsent';
import { toast } from 'sonner';

export interface Summary {
  id: string;
  summary_type: string;
  summary_date: string;
  title: string;
  content: string;
  highlights: any[];
  team_kpis: Record<string, any>;
  player_spotlights: any[];
  skill_focus: string[];
  recommendations: any[];
  email_sent: boolean;
  email_sent_at: string | null;
  email_recipients: string[];
  game_id: string | null;
  created_at: string;
}

export interface DrillSuggestion {
  focusAreas: string[];
  libraryDrills: {
    drillId: string;
    title: string;
    priority: number;
    duration: number;
    coachingTip: string;
  }[];
  webResources: {
    title: string;
    url: string;
    source: string;
    skillFocus: string;
    description: string;
  }[];
  practicePlan: {
    totalDuration: number;
    warmup: string;
    mainDrills: {
      name: string;
      duration: number;
      instructions: string;
    }[];
    cooldown: string;
  };
  coachingNotes: string[];
  matchedDrills: any[];
  skillGaps: { skill: string; avg: number }[];
}

export function useSummaries() {
  return useQuery({
    queryKey: ['summaries'],
    queryFn: async (): Promise<Summary[]> => {
      const { data, error } = await supabase
        .from('summaries')
        .select('*')
        .order('summary_date', { ascending: false });

      if (error) throw error;
      return (data || []).map(row => ({
        ...row,
        highlights: Array.isArray(row.highlights) ? row.highlights : [],
        team_kpis: typeof row.team_kpis === 'object' && row.team_kpis ? row.team_kpis as Record<string, any> : {},
        player_spotlights: Array.isArray(row.player_spotlights) ? row.player_spotlights : [],
        skill_focus: row.skill_focus || [],
        recommendations: Array.isArray(row.recommendations) ? row.recommendations : [],
        email_recipients: row.email_recipients || [],
      }));
    },
  });
}

export function useGenerateSummary() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (params: { type: 'game' | 'practice' | 'weekly'; gameId?: string }) => {
      const { data, error } = await invokeAi('generate-summary', 'AI summary', {
        body: params,
      });

      if (error) throw error;
      if (data.error) throw new Error(data.error);

      // Save to database
      const { data: saved, error: saveError } = await supabase
        .from('summaries')
        .insert({
          summary_type: params.type,
          title: data.title,
          content: data.content,
          highlights: data.highlights || [],
          team_kpis: data.teamKpis || {},
          player_spotlights: data.playerSpotlights || [],
          recommendations: data.recommendations || [],
          game_id: params.gameId,
        })
        .select()
        .single();

      if (saveError) throw saveError;
      return { ...data, id: saved.id };
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['summaries'] });
      toast.success('Summary generated and saved!');
    },
    onError: (error) => {
      if (notifyAiBlocked(error)) return;
      toast.error(error instanceof Error ? error.message : 'Failed to generate summary');
    },
  });
}

export function useSuggestDrills() {
  return useMutation({
    mutationFn: async (params: { skillFocus?: string[]; playerId?: string }): Promise<DrillSuggestion> => {
      const { data, error } = await invokeAi('suggest-drills', 'Drill suggestions', {
        body: params,
      });

      if (error) throw error;
      if (data.error) throw new Error(data.error);
      return data;
    },
    onError: (error) => {
      if (notifyAiBlocked(error)) return;
      toast.error(error instanceof Error ? error.message : 'Failed to get drill suggestions');
    },
  });
}

export function useDrillLibrary() {
  // The six database drills are flag football drills: they follow the flag football drill book setting.
  const { isVisible } = useContentVisibility();
  const shown = isVisible('drill_book', drillBookKey('flag_football'));
  return useQuery({
    select: (rows) => (shown ? rows : rows.slice(0, 0)),
    queryKey: ['drill_library'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('drill_library')
        .select('*')
        .eq('is_active', true)
        .order('category');

      if (error) throw error;
      return data || [];
    },
  });
}

export function useKpiTargets(playerId?: string) {
  return useQuery({
    queryKey: ['kpi_targets', playerId],
    queryFn: async () => {
      let query = supabase.from('kpi_targets').select('*');
      if (playerId) {
        query = query.eq('player_id', playerId);
      }
      const { data, error } = await query;
      if (error) throw error;
      return data || [];
    },
  });
}

export function useCommunicationLog() {
  return useQuery({
    queryKey: ['communication_log'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('communication_log')
        .select('*')
        .order('sent_at', { ascending: false })
        .limit(50);

      if (error) throw error;
      return data || [];
    },
  });
}
