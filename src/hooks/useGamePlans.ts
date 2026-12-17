import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import {
  isDemoMode, getDemoGamePlans, getDemoGamePlanPlays, saveDemoGamePlan, patchDemoGamePlan, removeDemoGamePlan,
  addDemoGamePlanPlay, removeDemoGamePlanPlay, reorderDemoGamePlanPlays,
} from '@/lib/demoTeam';

export interface GamePlan {
  id: string;
  name: string;
  description: string | null;
  opponent_team_id: string | null;
  game_date: string | null;
  game_id: string | null;
  strategy_notes: string | null;
  status: string;
  created_by: string;
  team_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface GamePlanPlay {
  id: string;
  game_plan_id: string;
  play_id: string | null;
  formation_id: string | null;
  play_order: number;
  situation: string | null;
  notes: string | null;
  is_mirror: boolean;
  created_at: string;
}

export function useGamePlans(teamId?: string) {
  return useQuery({
    queryKey: isDemoMode() ? ['game_plans', 'demo'] : ['game_plans', teamId],
    queryFn: async (): Promise<GamePlan[]> => {
      // Demo mode: the sample plan and anything built in the demo, kept on this device only.
      if (isDemoMode()) return getDemoGamePlans();
      let query = supabase
        .from('game_plans')
        .select('*');
      if (teamId) {
        query = query.or(`team_id.eq.${teamId},team_id.is.null`);
      }
      const { data, error } = await query.order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
  });
}

export function useGamePlanPlays(gamePlanId?: string) {
  return useQuery({
    queryKey: ['game_plan_plays', gamePlanId],
    queryFn: async (): Promise<GamePlanPlay[]> => {
      if (isDemoMode()) return getDemoGamePlanPlays(gamePlanId!);
      const { data, error } = await supabase
        .from('game_plan_plays')
        .select('*')
        .eq('game_plan_id', gamePlanId!)
        .order('play_order');
      if (error) throw error;
      return data || [];
    },
    enabled: !!gamePlanId,
  });
}

export function useGamePlanMutations() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const createGamePlan = useMutation({
    mutationFn: async (plan: Omit<GamePlan, 'id' | 'created_at' | 'updated_at' | 'created_by'>) => {
      if (isDemoMode()) return saveDemoGamePlan(plan);
      let targetTeamId = plan.team_id;
      if (!targetTeamId) {
        const storedId = typeof window !== 'undefined' ? localStorage.getItem('currentTeamId') : null;
        if (storedId) {
          targetTeamId = storedId;
        } else {
          const { data: userTeams } = await supabase.from('teams').select('id').limit(1);
          if (userTeams && userTeams.length > 0) {
            targetTeamId = userTeams[0].id;
          }
        }
      }
      const { data, error } = await supabase
        .from('game_plans')
        .insert({ ...plan, team_id: targetTeamId, created_by: user!.id })
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['game_plans'] });
      toast.success('Game plan created');
    },
    onError: (e) => toast.error('Failed to create game plan: ' + e.message),
  });

  const updateGamePlan = useMutation({
    mutationFn: async ({ id, ...updates }: Partial<GamePlan> & { id: string }) => {
      if (isDemoMode()) { patchDemoGamePlan(id, updates); return; }
      const { error } = await supabase
        .from('game_plans')
        .update(updates)
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['game_plans'] });
    },
    onError: (e) => toast.error('Failed to update: ' + e.message),
  });

  const deleteGamePlan = useMutation({
    mutationFn: async (id: string) => {
      if (isDemoMode()) { removeDemoGamePlan(id); return; }
      const { error } = await supabase
        .from('game_plans')
        .delete()
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['game_plans'] });
      toast.success('Game plan deleted');
    },
    onError: (e) => toast.error('Failed to delete: ' + e.message),
  });

  const addPlayToPlan = useMutation({
    mutationFn: async (play: Omit<GamePlanPlay, 'id' | 'created_at'>) => {
      if (isDemoMode()) return addDemoGamePlanPlay(play);
      const { data, error } = await supabase
        .from('game_plan_plays')
        .insert(play)
        .select()
        .single();
      if (error) throw error;
      return data;
    },
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ['game_plan_plays', vars.game_plan_id] });
    },
    onError: (e) => toast.error('Failed to add play: ' + e.message),
  });

  const removePlayFromPlan = useMutation({
    mutationFn: async ({ id, gamePlanId }: { id: string; gamePlanId: string }) => {
      if (isDemoMode()) { removeDemoGamePlanPlay(id); return gamePlanId; }
      const { error } = await supabase
        .from('game_plan_plays')
        .delete()
        .eq('id', id);
      if (error) throw error;
      return gamePlanId;
    },
    onSuccess: (gamePlanId) => {
      queryClient.invalidateQueries({ queryKey: ['game_plan_plays', gamePlanId] });
    },
    onError: (e) => toast.error('Failed to remove play: ' + e.message),
  });

  const reorderPlays = useMutation({
    mutationFn: async ({ gamePlanId, plays }: { gamePlanId: string; plays: { id: string; play_order: number }[] }) => {
      if (isDemoMode()) { reorderDemoGamePlanPlays(plays); return gamePlanId; }
      for (const play of plays) {
        const { error } = await supabase
          .from('game_plan_plays')
          .update({ play_order: play.play_order })
          .eq('id', play.id);
        if (error) throw error;
      }
      return gamePlanId;
    },
    onSuccess: (gamePlanId) => {
      queryClient.invalidateQueries({ queryKey: ['game_plan_plays', gamePlanId] });
    },
  });

  return {
    createGamePlan,
    updateGamePlan,
    deleteGamePlan,
    addPlayToPlan,
    removePlayFromPlan,
    reorderPlays,
  };
}
