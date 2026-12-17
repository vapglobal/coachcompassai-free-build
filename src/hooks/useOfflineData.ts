import { useLiveQuery } from 'dexie-react-hooks';
import { offlineDb, OfflinePlayer, OfflineFormation, OfflinePlay, OfflineLineup } from '@/lib/offlineDb';
import { useCurrentTeam } from '@/hooks/useTeams';

// Hook to get offline players with live updates
export function useOfflinePlayers() {
  const { currentTeam } = useCurrentTeam();
  const players = useLiveQuery(
    () => offlineDb.players.orderBy('name').toArray(),
    [currentTeam?.id]
  );
  const all = players || [];
  if (!currentTeam?.id) return [];
  // If team_id isn't present (older cached data), exclude it to prevent cross-team mixing.
  return all.filter(p => p.team_id === currentTeam.id);
}

// Hook to get offline formations
export function useOfflineFormations(playType?: 'offense' | 'defense') {
  const formations = useLiveQuery(
    () => {
      if (playType) {
        return offlineDb.formations.where('play_type').equals(playType).toArray();
      }
      return offlineDb.formations.toArray();
    },
    [playType]
  );
  return formations || [];
}

// Hook to get offline plays
export function useOfflinePlays(playType?: 'offense' | 'defense') {
  const plays = useLiveQuery(
    () => {
      if (playType) {
        return offlineDb.plays.where('play_type').equals(playType).toArray();
      }
      return offlineDb.plays.toArray();
    },
    [playType]
  );
  return plays || [];
}

// Hook to get offline lineups
export function useOfflineLineups() {
  const lineups = useLiveQuery(
    () => offlineDb.lineups.orderBy('game_date').reverse().toArray(),
    []
  );
  return lineups || [];
}

// Hook to get pending sync count
export function usePendingSyncCount() {
  const count = useLiveQuery(
    () => offlineDb.syncQueue.count(),
    []
  );
  return count || 0;
}

// Hook to get unresolved conflicts
export function useUnresolvedConflicts() {
  const conflicts = useLiveQuery(
    () => offlineDb.conflicts.where('resolved').equals(0).toArray(),
    []
  );
  return conflicts || [];
}

// Get a specific player by ID
export function useOfflinePlayer(id: string) {
  const player = useLiveQuery(
    () => offlineDb.players.get(id),
    [id]
  );
  return player;
}

// Get a specific play by ID
export function useOfflinePlay(id: string) {
  const play = useLiveQuery(
    () => offlineDb.plays.get(id),
    [id]
  );
  return play;
}
