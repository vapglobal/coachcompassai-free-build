import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { PlayerWithAttributes, Position, OFFENSIVE_POSITIONS, DEFENSIVE_POSITIONS } from '@/types';
import { toast } from 'sonner';
import { format } from 'date-fns';

export interface GameLineupSlot {
  id?: string;
  game_date: string;
  game_number: 1 | 2;
  half: 1 | 2;
  side: 'offense' | 'defense';
  position: Position;
  depth: 1 | 2 | 3;
  player_id: string | null;
  player?: PlayerWithAttributes;
  is_active: boolean;
  notes?: string;
}

export interface DepthChart {
  position: Position;
  first: PlayerWithAttributes | null;
  second: PlayerWithAttributes | null;
  third: PlayerWithAttributes | null;
}

export function useGameLineups(gameDate: string, gameNumber: 1 | 2) {
  const queryClient = useQueryClient();

  const { data: lineupSlots = [], isLoading } = useQuery({
    queryKey: ['game-lineups', gameDate, gameNumber],
    queryFn: async (): Promise<GameLineupSlot[]> => {
      const { data, error } = await supabase
        .from('game_lineups')
        .select('*')
        .eq('game_date', gameDate)
        .eq('game_number', gameNumber)
        .order('half')
        .order('side')
        .order('position')
        .order('depth');

      if (error) throw error;
      return (data || []) as GameLineupSlot[];
    },
  });

  const saveLineup = useMutation({
    mutationFn: async (slots: Omit<GameLineupSlot, 'id' | 'player'>[]) => {
      // Delete existing lineup for this game
      await supabase
        .from('game_lineups')
        .delete()
        .eq('game_date', gameDate)
        .eq('game_number', gameNumber);

      // Insert new slots
      if (slots.length > 0) {
        const { error } = await supabase
          .from('game_lineups')
          .insert(slots.map(s => ({
            game_date: s.game_date,
            game_number: s.game_number,
            half: s.half,
            side: s.side,
            position: s.position,
            depth: s.depth,
            player_id: s.player_id,
            is_active: s.is_active,
            notes: s.notes,
          })));

        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['game-lineups'] });
      toast.success(`Game ${gameNumber} lineup saved!`);
    },
    onError: (error) => {
      toast.error('Failed to save lineup: ' + error.message);
    },
  });

  const updateSlot = useMutation({
    mutationFn: async ({ id, ...updates }: Partial<GameLineupSlot> & { id: string }) => {
      const { error } = await supabase
        .from('game_lineups')
        .update(updates as never)
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['game-lineups'] });
    },
  });

  const markPlayerOut = useMutation({
    mutationFn: async ({ playerId, reason }: { playerId: string; reason: string }) => {
      // Mark all slots with this player as inactive
      const { error } = await supabase
        .from('game_lineups')
        .update({ is_active: false, notes: reason })
        .eq('game_date', gameDate)
        .eq('game_number', gameNumber)
        .eq('player_id', playerId);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['game-lineups'] });
      toast.success('Player marked as out');
    },
  });

  return {
    lineupSlots,
    isLoading,
    saveLineup,
    updateSlot,
    markPlayerOut,
  };
}

// Helper to generate full depth chart from players
export function generateDepthChart(
  players: PlayerWithAttributes[],
  side: 'offense' | 'defense'
): DepthChart[] {
  const positions = side === 'offense' ? OFFENSIVE_POSITIONS : DEFENSIVE_POSITIONS;
  
  // Sort players by string assignment, then by relevant attributes
  const sortedPlayers = [...players].sort((a, b) => {
    const stringDiff = (a.string_assignment || 2) - (b.string_assignment || 2);
    if (stringDiff !== 0) return stringDiff;
    return (b.horse_score || 0) - (a.horse_score || 0);
  });

  const assigned = new Set<string>();
  
  return positions.map(position => {
    const available = sortedPlayers.filter(p => !assigned.has(p.id));
    
    const first = available[0] || null;
    const second = available[1] || null;
    const third = available[2] || null;

    if (first) assigned.add(first.id);
    if (second) assigned.add(second.id);
    if (third) assigned.add(third.id);

    return { position, first, second, third };
  });
}
