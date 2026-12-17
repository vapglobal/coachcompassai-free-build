import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';

export interface PlayExecutionLog {
  id: string;
  playId?: string;
  formationId?: string;
  playName: string;
  formationName?: string;
  gameId?: string;
  executionType: 'practice' | 'gameday' | 'walkthrough' | 'film_review';
  executionMode: 'full_team' | 'individual' | 'teaching' | 'scrimmage';
  positions: any[];
  routes: any[];
  defensiveSchemeId?: string;
  defensivePositions?: any[];
  animationSpeed: number;
  selectedPlayers: string[];
  highlightBallCarrier: boolean;
  checkdownPriorities: string[];
  outcome?: string;
  yardsGained?: number;
  primaryTarget?: string;
  actualTarget?: string;
  deviceType?: string;
  deviceModel?: string;
  browser?: string;
  screenResolution?: string;
  userId?: string;
  userRole?: string;
  locationType?: string;
  sessionId?: string;
  viewDurationSeconds?: number;
  interactionCount: number;
  aiSuggested: boolean;
  aiConfidenceScore?: number;
  tags: string[];
  notes?: string;
  executedAt: string;
  createdAt: string;
}

interface CreateLogParams {
  playId?: string;
  formationId?: string;
  playName: string;
  formationName?: string;
  gameId?: string;
  executionType?: 'practice' | 'gameday' | 'walkthrough' | 'film_review';
  executionMode?: 'full_team' | 'individual' | 'teaching' | 'scrimmage';
  positions: any[];
  routes: any[];
  defensiveSchemeId?: string;
  defensivePositions?: any[];
  animationSpeed?: number;
  selectedPlayers?: string[];
  highlightBallCarrier?: boolean;
  checkdownPriorities?: string[];
  outcome?: string;
  yardsGained?: number;
  primaryTarget?: string;
  actualTarget?: string;
  locationType?: string;
  aiSuggested?: boolean;
  aiConfidenceScore?: number;
  tags?: string[];
  notes?: string;
}

// Detect device information
function getDeviceInfo() {
  const ua = navigator.userAgent;
  let deviceType = 'desktop';
  let deviceModel = 'Unknown';
  
  if (/iPhone/.test(ua)) {
    deviceType = 'phone';
    deviceModel = 'iPhone';
  } else if (/iPad/.test(ua)) {
    deviceType = 'tablet';
    deviceModel = 'iPad';
  } else if (/Android/.test(ua)) {
    deviceType = /Mobile/.test(ua) ? 'phone' : 'tablet';
    deviceModel = 'Android';
  }

  const browser = /Chrome/.test(ua) ? 'Chrome' :
                  /Safari/.test(ua) ? 'Safari' :
                  /Firefox/.test(ua) ? 'Firefox' :
                  /Edge/.test(ua) ? 'Edge' : 'Unknown';

  const screenResolution = `${window.screen.width}x${window.screen.height}`;

  return { deviceType, deviceModel, browser, screenResolution };
}

// Generate session ID
function getSessionId() {
  let sessionId = sessionStorage.getItem('whiteboard_session_id');
  if (!sessionId) {
    sessionId = `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
    sessionStorage.setItem('whiteboard_session_id', sessionId);
  }
  return sessionId;
}

export function usePlayExecutionLogs(gameId?: string) {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  // Fetch logs
  const { data: logs = [], isLoading, error } = useQuery({
    queryKey: ['play_execution_logs', gameId],
    queryFn: async () => {
      let query = supabase
        .from('play_execution_logs')
        .select('*')
        .order('executed_at', { ascending: false });

      if (gameId) {
        query = query.eq('game_id', gameId);
      }

      const { data, error } = await query.limit(100);

      if (error) throw error;

      return (data || []).map(row => ({
        id: row.id,
        playId: row.play_id,
        formationId: row.formation_id,
        playName: row.play_name,
        formationName: row.formation_name,
        gameId: row.game_id,
        executionType: row.execution_type,
        executionMode: row.execution_mode,
        positions: row.positions,
        routes: row.routes,
        defensiveSchemeId: row.defensive_scheme_id,
        defensivePositions: row.defensive_positions,
        animationSpeed: row.animation_speed,
        selectedPlayers: row.selected_players,
        highlightBallCarrier: row.highlight_ball_carrier,
        checkdownPriorities: row.checkdown_priorities,
        outcome: row.outcome,
        yardsGained: row.yards_gained,
        primaryTarget: row.primary_target,
        actualTarget: row.actual_target,
        deviceType: row.device_type,
        deviceModel: row.device_model,
        browser: row.browser,
        screenResolution: row.screen_resolution,
        userId: row.user_id,
        userRole: row.user_role,
        locationType: row.location_type,
        sessionId: row.session_id,
        viewDurationSeconds: row.view_duration_seconds,
        interactionCount: row.interaction_count,
        aiSuggested: row.ai_suggested,
        aiConfidenceScore: row.ai_confidence_score,
        tags: row.tags,
        notes: row.notes,
        executedAt: row.executed_at,
        createdAt: row.created_at,
      })) as PlayExecutionLog[];
    },
    enabled: true,
  });

  // Create log mutation
  const createLog = useMutation({
    mutationFn: async (params: CreateLogParams) => {
      const deviceInfo = getDeviceInfo();
      const sessionId = getSessionId();

      const { data, error } = await supabase
        .from('play_execution_logs')
        .insert({
          play_id: params.playId,
          formation_id: params.formationId,
          play_name: params.playName,
          formation_name: params.formationName,
          game_id: params.gameId,
          execution_type: params.executionType || 'practice',
          execution_mode: params.executionMode || 'full_team',
          positions: params.positions,
          routes: params.routes,
          defensive_scheme_id: params.defensiveSchemeId,
          defensive_positions: params.defensivePositions,
          animation_speed: params.animationSpeed || 1.0,
          selected_players: params.selectedPlayers || [],
          highlight_ball_carrier: params.highlightBallCarrier || false,
          checkdown_priorities: params.checkdownPriorities || [],
          outcome: params.outcome,
          yards_gained: params.yardsGained,
          primary_target: params.primaryTarget,
          actual_target: params.actualTarget,
          device_type: deviceInfo.deviceType,
          device_model: deviceInfo.deviceModel,
          browser: deviceInfo.browser,
          screen_resolution: deviceInfo.screenResolution,
          user_id: user?.id,
          location_type: params.locationType,
          session_id: sessionId,
          ai_suggested: params.aiSuggested || false,
          ai_confidence_score: params.aiConfidenceScore,
          tags: params.tags || [],
          notes: params.notes,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['play_execution_logs'] });
    },
    onError: (error) => {
      console.error('Failed to log play execution:', error);
    },
  });

  // Get analytics summary
  const getPlayAnalytics = (playId: string) => {
    const playLogs = logs.filter(l => l.playId === playId);
    
    if (playLogs.length === 0) return null;

    const totalExecutions = playLogs.length;
    const successfulOutcomes = playLogs.filter(l => 
      ['touchdown', 'first_down', 'gain'].includes(l.outcome || '')
    ).length;
    const avgYards = playLogs
      .filter(l => l.yardsGained !== undefined)
      .reduce((sum, l) => sum + (l.yardsGained || 0), 0) / totalExecutions;

    return {
      totalExecutions,
      successRate: (successfulOutcomes / totalExecutions) * 100,
      avgYards,
      touchdowns: playLogs.filter(l => l.outcome === 'touchdown').length,
      turnovers: playLogs.filter(l => l.outcome === 'turnover').length,
    };
  };

  return {
    logs,
    isLoading,
    error,
    createLog,
    getPlayAnalytics,
  };
}
