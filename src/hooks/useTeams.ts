import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { isDemoMode, DEMO_TEAM } from '@/lib/demoTeam';
import { BRAND_TEAM_COLORS } from '@/lib/brandColors';

const DEMO_NOTICE = 'Demo mode: changes to the demo team are not saved.';

export interface Team {
  id: string;
  name: string;
  short_name: string;
  sport: string;
  logo_url: string | null;
  primary_color: string;
  secondary_color: string;
  accent_color: string;
  grade_level: string | null;
  league_name: string | null;
  league_url: string | null;
  season: string | null;
  rulebook_variant: string;
  config: Record<string, unknown> | null;
  is_active: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface TeamMember {
  id: string;
  team_id: string;
  user_role_id: string;
  team_role: string;
  is_primary_team: boolean;
  joined_at: string;
}

export interface CreateTeamInput {
  name: string;
  short_name: string;
  sport?: string;
  primary_color?: string;
  secondary_color?: string;
  accent_color?: string;
  grade_level?: string;
  league_name?: string;
  league_url?: string | null;
  season?: string | null;
  config?: Record<string, unknown>;
  logo_url?: string;
}

export function useTeams() {
  const queryClient = useQueryClient();

  const { data: teams = [], isLoading, error } = useQuery({
    queryKey: isDemoMode() ? ['teams', 'demo'] : ['teams'],
    queryFn: async (): Promise<Team[]> => {
      if (isDemoMode()) return [DEMO_TEAM];
      const { data, error } = await supabase
        .from('teams')
        .select('*')
        .order('name');

      if (error) throw error;
      return (data || []) as Team[];
    },
  });

  const createTeam = useMutation({
    mutationFn: async (input: CreateTeamInput): Promise<Team> => {
      if (isDemoMode()) { toast.info(DEMO_NOTICE); return DEMO_TEAM; }
      const { data, error } = await supabase
        .from('teams')
        .insert({
          name: input.name,
          short_name: input.short_name,
          sport: input.sport || 'flag_football',
          primary_color: input.primary_color || BRAND_TEAM_COLORS.primary_color,
          secondary_color: input.secondary_color || BRAND_TEAM_COLORS.secondary_color,
          accent_color: input.accent_color || BRAND_TEAM_COLORS.accent_color,
          grade_level: input.grade_level,
          league_name: input.league_name,
          league_url: input.league_url,
          season: input.season,
          config: input.config as never,
          logo_url: input.logo_url,
        })
        .select()
        .single();

      if (error) throw error;
      return data as Team;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['teams'] });
      toast.success('Team created successfully');
    },
    onError: (error) => {
      toast.error('Failed to create team: ' + error.message);
    },
  });

  const updateTeam = useMutation({
    mutationFn: async ({ id, ...updates }: Partial<Team> & { id: string }): Promise<Team> => {
      if (isDemoMode()) { toast.info(DEMO_NOTICE); return DEMO_TEAM; }
      const { data, error } = await supabase
        .from('teams')
        .update({
          name: updates.name,
          short_name: updates.short_name,
          sport: updates.sport,
          primary_color: updates.primary_color,
          secondary_color: updates.secondary_color,
          accent_color: updates.accent_color,
          grade_level: updates.grade_level,
          league_name: updates.league_name,
          league_url: updates.league_url,
          season: updates.season,
          config: updates.config as never,
          logo_url: updates.logo_url,
          is_active: updates.is_active,
        })
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return data as Team;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['teams'] });
      toast.success('Team updated');
    },
    onError: (error) => {
      toast.error('Failed to update team: ' + error.message);
    },
  });

  const deleteTeam = useMutation({
    mutationFn: async (id: string): Promise<void> => {
      if (isDemoMode()) { toast.info(DEMO_NOTICE); return; }
      const { error } = await supabase
        .from('teams')
        .delete()
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['teams'] });
      toast.success('Team deleted');
    },
    onError: (error) => {
      toast.error('Failed to delete team: ' + error.message);
    },
  });

  const activeTeams = teams.filter(t => t.is_active);

  return {
    teams,
    activeTeams,
    isLoading,
    error,
    createTeam,
    updateTeam,
    deleteTeam,
  };
}

export function useCurrentTeam() {
  // Get current team from localStorage or default
  const storedTeamId = typeof window !== 'undefined' 
    ? localStorage.getItem('currentTeamId') 
    : null;

  const { teams, isLoading } = useTeams();
  const queryClient = useQueryClient();

  // The team the person marked primary (team_members.is_primary_team); the switcher opens on it instead of the first by name.
  const { data: primaryTeamId = null } = useQuery({
    queryKey: ['primary-team-id'],
    enabled: !isDemoMode(),
    staleTime: 5 * 60 * 1000,
    queryFn: async (): Promise<string | null> => {
      try {
        const { data: auth } = await supabase.auth.getUser();
        const uid = auth?.user?.id;
        if (!uid) return null;
        const { data } = await supabase
          .from('team_members')
          .select('team_id, user_roles!inner(user_id)')
          .eq('is_primary_team', true)
          .eq('user_roles.user_id', uid)
          .limit(1);
        return (data?.[0]?.team_id as string | undefined) ?? null;
      } catch {
        return null;
      }
    },
  });
  
  // Saved choice first, then the user's primary team, then the first non-demo team, then whatever is left.
  const currentTeam =
    teams.find(t => t.id === storedTeamId)
    || teams.find(t => t.id === primaryTeamId)
    || teams.find(t => t.id !== DEMO_TEAM.id)
    || teams[0]
    || null;

  const setCurrentTeam = (teamId: string) => {
    localStorage.setItem('currentTeamId', teamId);
    
    // Dispatch event for theme system to pick up
    window.dispatchEvent(new CustomEvent('teamChange', { detail: { teamId } }));
    
    // Invalidate team-scoped queries for fresh data
    queryClient.invalidateQueries({ queryKey: ['players'] });
    queryClient.invalidateQueries({ queryKey: ['games'] });
    queryClient.invalidateQueries({ queryKey: ['lineups'] });
    queryClient.invalidateQueries({ queryKey: ['plays'] });
    queryClient.invalidateQueries({ queryKey: ['formations'] });
  };

  return {
    currentTeam,
    isLoading,
    setCurrentTeam,
  };
}
