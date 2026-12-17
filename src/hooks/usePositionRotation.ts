import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { usePlayers } from './usePlayers';
import { OFFENSIVE_POSITIONS, DEFENSIVE_POSITIONS, Position } from '@/types';

export interface PositionRotationData {
  playerId: string;
  playerName: string;
  jerseyNumber: number;
  positionCounts: Record<string, number>;
  totalGames: number;
}

export interface PositionRotationSummary {
  players: PositionRotationData[];
  allPositions: Position[];
  maxCount: number;
}

export function usePositionRotation() {
  const { players } = usePlayers();

  return useQuery({
    queryKey: ['position-rotation', players.map(p => p.id)],
    queryFn: async (): Promise<PositionRotationSummary> => {
      // Fetch all lineup data grouped by player and position
      const { data: lineupData, error } = await supabase
        .from('game_lineups')
        .select('player_id, position, side, game_date, half, depth')
        .not('player_id', 'is', null)
        .eq('depth', 1) // Only count starters
        .order('game_date', { ascending: false });

      if (error) throw error;

      // Build rotation data per player
      const playerMap = new Map<string, PositionRotationData>();
      const gameDates = new Set<string>();

      (lineupData || []).forEach(row => {
        if (!row.player_id) return;
        
        gameDates.add(row.game_date);
        
        const player = players.find(p => p.id === row.player_id);
        if (!player) return;

        if (!playerMap.has(row.player_id)) {
          playerMap.set(row.player_id, {
            playerId: row.player_id,
            playerName: player.name,
            jerseyNumber: player.jersey_number,
            positionCounts: {},
            totalGames: 0,
          });
        }

        const data = playerMap.get(row.player_id)!;
        const posKey = row.position;
        data.positionCounts[posKey] = (data.positionCounts[posKey] || 0) + 1;
      });

      // Calculate total games per player (unique game dates)
      const gamesByPlayer = new Map<string, Set<string>>();
      (lineupData || []).forEach(row => {
        if (!row.player_id) return;
        if (!gamesByPlayer.has(row.player_id)) {
          gamesByPlayer.set(row.player_id, new Set());
        }
        gamesByPlayer.get(row.player_id)!.add(row.game_date);
      });

      gamesByPlayer.forEach((dates, playerId) => {
        const data = playerMap.get(playerId);
        if (data) data.totalGames = dates.size;
      });

      const playerDataArray = Array.from(playerMap.values())
        .sort((a, b) => b.totalGames - a.totalGames || a.jerseyNumber - b.jerseyNumber);

      // Find max count for heat intensity
      let maxCount = 1;
      playerDataArray.forEach(p => {
        Object.values(p.positionCounts).forEach(count => {
          if (count > maxCount) maxCount = count;
        });
      });

      const allPositions = [...OFFENSIVE_POSITIONS, ...DEFENSIVE_POSITIONS];

      return {
        players: playerDataArray,
        allPositions,
        maxCount,
      };
    },
    enabled: players.length > 0,
  });
}
