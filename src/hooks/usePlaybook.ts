import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Formation, Play, Game, PlayExecution, WhiteboardSession, FieldState, PlayType, PlayCategory, PlayResult, FieldPosition, PlayerRoute } from '@/types/playbook';
import { toast } from 'sonner';
import { useContentVisibility } from '@/hooks/useContentVisibility';
import { PLAYBOOK_KEYS } from '@/lib/contentVisibility/registry';
import { Json } from '@/integrations/supabase/types';
import {
  isDemoMode, getDemoFormations, getDemoPlays, getDemoGames,
  saveDemoFormation, saveDemoPlay, saveDemoGame, patchDemoGame,
} from '@/lib/demoTeam';

// Helper to parse JSONB fields
function parseFormation(data: any): Formation {
  return {
    ...data,
    positions: typeof data.positions === 'string' ? JSON.parse(data.positions) : (data.positions as FieldPosition[]) || [],
  };
}

function parsePlay(data: any): Play {
  return {
    ...data,
    routes: typeof data.routes === 'string' ? JSON.parse(data.routes) : (data.routes as PlayerRoute[]) || [],
  };
}

function parseWhiteboardSession(data: any): WhiteboardSession {
  return {
    ...data,
    field_state: typeof data.field_state === 'string' ? JSON.parse(data.field_state) : (data.field_state as FieldState) || {},
  };
}

function parsePlayExecution(data: any): PlayExecution {
  return {
    ...data,
    result: data.result as PlayResult | undefined,
    lineup: typeof data.lineup === 'string' ? JSON.parse(data.lineup) : (data.lineup as Record<string, string>) || {},
  };
}

export function useFormations() {
  // The built-in (preset) formations are a playbook an admin can hide; the team's own stay.
  const { isVisible } = useContentVisibility();
  const showPresets = isVisible('playbook', PLAYBOOK_KEYS.presetFormations);
  return useQuery({
    select: (rows: Formation[]) => (showPresets ? rows : rows.filter((f) => !f.is_preset)),
    queryKey: isDemoMode() ? ['formations', 'demo'] : ['formations'],
    queryFn: async (): Promise<Formation[]> => {
      if (isDemoMode()) return getDemoFormations();
      const { data, error } = await supabase
        .from('formations')
        .select('*')
        .order('is_preset', { ascending: false })
        .order('name');

      if (error) throw error;
      return (data || []).map(parseFormation);
    },
  });
}

export function usePlays() {
  // The built-in (preset) plays are a playbook an admin can hide; the team's own stay.
  const { isVisible } = useContentVisibility();
  const showPresets = isVisible('playbook', PLAYBOOK_KEYS.presetPlays);
  return useQuery({
    select: (rows: Play[]) => (showPresets ? rows : rows.filter((p) => !p.is_preset)),
    queryKey: isDemoMode() ? ['plays', 'demo'] : ['plays'],
    queryFn: async (): Promise<Play[]> => {
      if (isDemoMode()) return getDemoPlays();
      const { data, error } = await supabase
        .from('plays')
        .select('*')
        .order('is_preset', { ascending: false })
        .order('name');

      if (error) throw error;
      return (data || []).map(parsePlay);
    },
  });
}

export function useGames() {
  return useQuery({
    queryKey: isDemoMode() ? ['games', 'demo'] : ['games'],
    queryFn: async (): Promise<Game[]> => {
      if (isDemoMode()) return getDemoGames();
      const { data, error } = await supabase
        .from('games')
        .select('*')
        .order('game_date', { ascending: false });

      if (error) throw error;
      return data || [];
    },
  });
}

export function usePlayExecutions(gameId?: string) {
  return useQuery({
    queryKey: ['play_executions', gameId],
    queryFn: async (): Promise<PlayExecution[]> => {
      if (isDemoMode()) return [];
      let query = supabase.from('play_executions').select('*');
      
      if (gameId) {
        query = query.eq('game_id', gameId);
      }
      
      const { data, error } = await query.order('created_at', { ascending: false });

      if (error) throw error;
      return (data || []).map(parsePlayExecution);
    },
    enabled: !!gameId,
  });
}

export function usePlaybookMutations() {
  const queryClient = useQueryClient();

  const createFormation = useMutation({
    mutationFn: async (formation: Omit<Formation, 'id' | 'created_at' | 'updated_at'>) => {
      if (isDemoMode()) return saveDemoFormation(formation);
      const { data, error } = await supabase
        .from('formations')
        .insert({
          name: formation.name,
          play_type: formation.play_type,
          positions: formation.positions as unknown as Json,
          description: formation.description,
          is_preset: false,
        })
        .select()
        .single();

      if (error) throw error;
      return parseFormation(data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['formations'] });
      toast.success('Formation saved');
    },
    onError: (error) => {
      toast.error('Failed to save formation: ' + error.message);
    },
  });

  const createPlay = useMutation({
    mutationFn: async (play: Omit<Play, 'id' | 'created_at' | 'updated_at'>) => {
      if (isDemoMode()) return saveDemoPlay(play);
      const { data, error } = await supabase
        .from('plays')
        .insert({
          name: play.name,
          play_type: play.play_type,
          category: play.category,
          formation_id: play.formation_id,
          routes: play.routes as unknown as Json,
          description: play.description,
          notes: play.notes,
          is_preset: false,
        })
        .select()
        .single();

      if (error) throw error;
      return parsePlay(data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['plays'] });
      toast.success('Play saved');
    },
    onError: (error) => {
      toast.error('Failed to save play: ' + error.message);
    },
  });

  const createGame = useMutation({
    mutationFn: async (game: Omit<Game, 'id' | 'created_at' | 'updated_at' | 'created_by'>) => {
      if (isDemoMode()) return saveDemoGame(game);
      const { data, error } = await supabase
        .from('games')
        .insert({
          game_date: game.game_date,
          opponent_name: game.opponent_name,
          opponent_color: game.opponent_color,
          location: game.location,
          our_score: game.our_score,
          opponent_score: game.opponent_score,
          half: game.half,
          quarter: game.quarter,
          notes: game.notes,
          is_active: game.is_active,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['games'] });
      toast.success('Game created');
    },
    onError: (error) => {
      toast.error('Failed to create game: ' + error.message);
    },
  });

  const updateGame = useMutation({
    mutationFn: async ({ id, ...updates }: Partial<Game> & { id: string }) => {
      if (isDemoMode()) { patchDemoGame(id, updates); return; }
      const { error } = await supabase
        .from('games')
        .update(updates)
        .eq('id', id);

      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['games'] });
    },
    onError: (error) => {
      toast.error('Failed to update game: ' + error.message);
    },
  });

  const recordPlayExecution = useMutation({
    mutationFn: async (execution: Omit<PlayExecution, 'id' | 'created_at'>) => {
      if (isDemoMode()) return { ...execution, id: 'demo-execution', created_at: new Date().toISOString() };
      const { data, error } = await supabase
        .from('play_executions')
        .insert({
          game_id: execution.game_id,
          play_id: execution.play_id,
          lineup: execution.lineup as unknown as Json,
          result: execution.result,
          yards_gained: execution.yards_gained,
          half: execution.half,
          down: execution.down,
          notes: execution.notes,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['play_executions'] });
      toast.success('Play recorded');
    },
    onError: (error) => {
      toast.error('Failed to record play: ' + error.message);
    },
  });

  const saveWhiteboardSession = useMutation({
    mutationFn: async (session: Omit<WhiteboardSession, 'id' | 'created_at' | 'updated_at' | 'created_by'>) => {
      if (isDemoMode()) return { ...session, id: 'demo-session', created_at: new Date().toISOString(), updated_at: new Date().toISOString() } as WhiteboardSession;
      const { data, error } = await supabase
        .from('whiteboard_sessions')
        .insert({
          game_id: session.game_id,
          name: session.name,
          field_state: session.field_state as unknown as Json,
          play_id: session.play_id,
        })
        .select()
        .single();

      if (error) throw error;
      return parseWhiteboardSession(data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['whiteboard_sessions'] });
      toast.success('Whiteboard saved');
    },
    onError: (error) => {
      toast.error('Failed to save whiteboard: ' + error.message);
    },
  });

  return {
    createFormation,
    createPlay,
    createGame,
    updateGame,
    recordPlayExecution,
    saveWhiteboardSession,
  };
}
