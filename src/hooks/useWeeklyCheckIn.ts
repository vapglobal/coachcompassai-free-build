import { useState, useEffect, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { PlayerWithAttributes, SKILL_ATTRIBUTES } from '@/types';
import { startOfWeek, format, isThisWeek, parseISO } from 'date-fns';
import { toast } from 'sonner';

export interface WeeklyCheckIn {
  weekStart: string;
  completedPlayerIds: string[];
  isComplete: boolean;
}

export function useWeeklyCheckIn(players: PlayerWithAttributes[]) {
  const queryClient = useQueryClient();
  const weekStart = format(startOfWeek(new Date(), { weekStartsOn: 0 }), 'yyyy-MM-dd');

  // Check which players have been rated this week
  const { data: thisWeekHistory = [], isLoading } = useQuery({
    queryKey: ['weekly-check-in', weekStart],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('player_attribute_history')
        .select('player_id, recorded_at')
        .gte('recorded_at', weekStart);

      if (error) throw error;
      return data || [];
    },
  });

  // Players who have been rated this week
  const completedPlayerIds = useMemo(() => {
    const ids = new Set<string>();
    thisWeekHistory.forEach(h => ids.add(h.player_id));
    return Array.from(ids);
  }, [thisWeekHistory]);

  // Players still needing ratings
  const pendingPlayers = useMemo(() => {
    return players.filter(p => !completedPlayerIds.includes(p.id));
  }, [players, completedPlayerIds]);

  // Check if all players are rated
  const isCheckInComplete = pendingPlayers.length === 0 && players.length > 0;

  // Submit a player's weekly rating
  const submitRating = useMutation({
    mutationFn: async (data: {
      playerId: string;
      speed: number;
      catching: number;
      throwing: number;
      listening: number;
      leadership: number;
      defense: number;
      athleticism: number;
      attitude: number;
      notes?: string;
    }) => {
      // Insert into history
      const { error: historyError } = await supabase
        .from('player_attribute_history')
        .insert({
          player_id: data.playerId,
          speed: data.speed,
          catching: data.catching,
          throwing: data.throwing,
          listening: data.listening,
          leadership: data.leadership,
          defense: data.defense,
          athleticism: data.athleticism,
          attitude: data.attitude,
          notes: data.notes,
          recorded_at: new Date().toISOString(),
        });

      if (historyError) throw historyError;

      // Update current attributes
      const { error: attrError } = await supabase
        .from('player_attributes')
        .update({
          speed: data.speed,
          catching: data.catching,
          throwing: data.throwing,
          listening: data.listening,
          leadership: data.leadership,
          defense: data.defense,
          athleticism: data.athleticism,
          attitude: data.attitude,
          updated_at: new Date().toISOString(),
        })
        .eq('player_id', data.playerId);

      if (attrError) throw attrError;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['weekly-check-in'] });
      queryClient.invalidateQueries({ queryKey: ['players'] });
      queryClient.invalidateQueries({ queryKey: ['player-history'] });
    },
    onError: (error) => {
      toast.error('Failed to save rating: ' + error.message);
    },
  });

  return {
    weekStart,
    completedPlayerIds,
    pendingPlayers,
    isCheckInComplete,
    isLoading,
    submitRating,
    totalPlayers: players.length,
    completedCount: completedPlayerIds.length,
  };
}
