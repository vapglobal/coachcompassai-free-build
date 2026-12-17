import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { isDemoMode, getDemoLeagueSeasons, getDemoCalendarEvents, addDemoCalendarEvents, removeDemoCalendarEvent } from '@/lib/demoTeam';

export interface LeagueSeason {
  id: string;
  name: string;
  short_name: string;
  league_name: string;
  league_url: string | null;
  schedule_url: string | null;
  standings_url: string | null;
  division: string | null;
  grade_level: string | null;
  sport: string;
  season_start: string | null;
  season_end: string | null;
  is_active: boolean;
  team_id: string | null;
  last_synced_at: string | null;
  created_at: string;
}

export interface SeasonCalendarEvent {
  id: string;
  updated_at?: string | null;
  location_url?: string | null;
  external_id?: string | null;
  league_season_id: string | null;
  event_type: string;
  event_date: string;
  event_time: string | null;
  home_team: string | null;
  away_team: string | null;
  home_score: number | null;
  away_score: number | null;
  location: string | null;
  field_name: string | null;
  status: string;
  notes: string | null;
  mvp_home: string | null;
  mvp_away: string | null;
  week_number: number | null;
  is_cancelled: boolean;
  team_id: string | null;
  created_at: string;
}

export interface LeagueResource {
  id: string;
  league_season_id: string | null;
  name: string;
  url: string;
  resource_type: string;
  description: string | null;
  icon: string | null;
  display_order: number;
  is_active: boolean;
}

export function useLeagueSeasons() {
  const queryClient = useQueryClient();

  const { data: seasons = [], isLoading, error } = useQuery({
    queryKey: isDemoMode() ? ['league-seasons', 'demo'] : ['league-seasons'],
    queryFn: async (): Promise<LeagueSeason[]> => {
      if (isDemoMode()) return getDemoLeagueSeasons();
      const { data, error } = await supabase
        .from('league_seasons')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      return (data || []) as LeagueSeason[];
    },
  });

  const activeSeasons = seasons.filter(s => s.is_active);

  return {
    seasons,
    activeSeasons,
    isLoading,
    error,
  };
}

export function useSeasonCalendar(leagueSeasonId?: string, { teamId, enabled = true }: { teamId?: string; enabled?: boolean } = {}) {
  const { data: events = [], isLoading, error } = useQuery({
    queryKey: ['season-calendar', leagueSeasonId, isDemoMode() ? 'demo' : 'live', teamId],
    queryFn: async (): Promise<SeasonCalendarEvent[]> => {
      if (isDemoMode()) return getDemoCalendarEvents();
      let query = supabase
        .from('season_calendar')
        .select('*')
        .or('external_id.is.null,external_id.not.like.zorts:*')
        .order('event_date', { ascending: true })
        .order('event_time', { ascending: true });

      if (leagueSeasonId) {
        query = query.eq('league_season_id', leagueSeasonId);
      }
      if (teamId) query = query.eq('team_id', teamId);

      const { data, error } = await query;
      if (error) throw error;
      return (data || []) as SeasonCalendarEvent[];
    },
    enabled,
  });

  // Group events by week
  const eventsByWeek = events.reduce((acc, event) => {
    const week = event.week_number || 0;
    if (!acc[week]) acc[week] = [];
    acc[week].push(event);
    return acc;
  }, {} as Record<number, SeasonCalendarEvent[]>);

  // Get upcoming games
  const today = new Date().toISOString().split('T')[0];
  const upcomingGames = events.filter(
    e => e.event_date >= today && e.status === 'scheduled'
  );

  // Get completed games
  const completedGames = events.filter(
    e => e.status === 'completed' && !e.is_cancelled
  );

  return {
    events,
    eventsByWeek,
    upcomingGames,
    completedGames,
    isLoading,
    error,
  };
}

export function useLeagueResources(leagueSeasonId?: string) {
  const { data: resources = [], isLoading, error } = useQuery({
    queryKey: ['league-resources', leagueSeasonId, isDemoMode() ? 'demo' : 'live'],
    queryFn: async (): Promise<LeagueResource[]> => {
      if (isDemoMode()) return []; // the demo season has no saved links; skip the network round trip
      let query = supabase
        .from('league_resources')
        .select('*')
        .eq('is_active', true)
        .order('display_order', { ascending: true });

      if (leagueSeasonId) {
        query = query.eq('league_season_id', leagueSeasonId);
      }

      const { data, error } = await query;
      if (error) throw error;
      return (data || []) as LeagueResource[];
    },
  });

  return {
    resources,
    isLoading,
    error,
  };
}


export type NewCalendarEvent = Omit<SeasonCalendarEvent, 'id' | 'created_at' | 'updated_at'>;

/** Add, cancel and delete calendar events. Demo mode keeps them on this device only. */
export function useCalendarMutations() {
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['season-calendar'] });

  const addEvents = useMutation({
    mutationFn: async (rows: NewCalendarEvent[]): Promise<number> => {
      if (rows.length === 0) return 0;
      if (isDemoMode()) { addDemoCalendarEvents(rows); return rows.length; }
      const { error } = await supabase.from('season_calendar').insert(rows);
      if (error) throw error;
      return rows.length;
    },
    onSuccess: (n) => { refresh(); toast.success(n === 1 ? 'Added to the calendar' : `Added ${n} events to the calendar`); },
    onError: (e: Error) => toast.error('Could not add to the calendar: ' + e.message),
  });

  const setCancelled = useMutation({
    mutationFn: async ({ id, cancelled }: { id: string; cancelled: boolean }) => {
      if (isDemoMode()) { toast.info('Demo mode: cancelling is not saved.'); return; }
      const { error } = await supabase.from('season_calendar').update({ is_cancelled: cancelled }).eq('id', id);
      if (error) throw error;
    },
    onSuccess: refresh,
    onError: (e: Error) => toast.error('Could not update the event: ' + e.message),
  });

  const removeEvent = useMutation({
    mutationFn: async (id: string) => {
      if (isDemoMode()) { removeDemoCalendarEvent(id); return; }
      const { error } = await supabase.from('season_calendar').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => { refresh(); toast.success('Event removed'); },
    onError: (e: Error) => toast.error('Could not remove the event: ' + e.message),
  });

  return { addEvents, setCancelled, removeEvent };
}

/** Save a league registry link (schedule, standings ...) as a resource of the season. */
export function useAddLeagueResource() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { leagueSeasonId: string; name: string; url: string; resource_type: string; description?: string }) => {
      if (isDemoMode()) { toast.info('Demo mode: links are not saved.'); return; }
      const { error } = await supabase.from('league_resources').insert({
        league_season_id: input.leagueSeasonId, name: input.name, url: input.url,
        resource_type: input.resource_type, description: input.description ?? null,
      });
      if (error) throw error;
    },
    onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['league-resources'] }); toast.success('Link added to this season'); },
    onError: (e: Error) => toast.error('Could not save the link: ' + e.message),
  });
}
