import { useState, useEffect, useCallback, useRef } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { 
  offlineDb, 
  SyncQueueItem, 
  ConflictItem,
  OfflinePlayer,
  OfflineFormation,
  OfflinePlay,
  OfflineLineup,
} from '@/lib/offlineDb';
import { useCurrentTeam } from '@/hooks/useTeams';
import { toast } from 'sonner';

interface UseOfflineSyncOptions {
  autoSync?: boolean;
  syncInterval?: number; // ms
}

interface SyncStatus {
  isOnline: boolean;
  isSyncing: boolean;
  pendingCount: number;
  conflictCount: number;
  lastSyncedAt: Date | null;
}

export function useOfflineSync(options: UseOfflineSyncOptions = {}) {
  const { autoSync = true, syncInterval = 30000 } = options;
  const { currentTeam } = useCurrentTeam();
  
  const [status, setStatus] = useState<SyncStatus>({
    isOnline: navigator.onLine,
    isSyncing: false,
    pendingCount: 0,
    conflictCount: 0,
    lastSyncedAt: null,
  });
  
  const syncIntervalRef = useRef<NodeJS.Timeout>();
  const isMounted = useRef(true);

  // Update online status
  useEffect(() => {
    const handleOnline = () => {
      setStatus(s => ({ ...s, isOnline: true }));
      if (autoSync) {
        syncPendingChanges();
      }
      toast.success('Back online! Syncing data...');
    };
    
    const handleOffline = () => {
      setStatus(s => ({ ...s, isOnline: false }));
      toast.warning('You\'re offline. Changes will sync when connected.');
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [autoSync]);

  // Update pending/conflict counts
  const updateCounts = useCallback(async () => {
    const pendingCount = await offlineDb.syncQueue.count();
    const conflictCount = await offlineDb.conflicts.where('resolved').equals(0).count();
    
    if (isMounted.current) {
      setStatus(s => ({ ...s, pendingCount, conflictCount }));
    }
  }, []);

  // Download all critical data for offline use
  const downloadForOffline = useCallback(async () => {
    if (!navigator.onLine) {
      toast.error('Cannot download while offline');
      return;
    }

    if (!currentTeam?.id) {
      toast.error('Select a team before downloading offline data');
      return;
    }

    setStatus(s => ({ ...s, isSyncing: true }));
    const now = Date.now();

    try {
      // Download into memory first. Do not erase a working offline snapshot
      // before the network calls succeed (especially on patchy game-day Wi-Fi).

      // Download players
      const { data: players, error: playersError } = await supabase
        .from('players')
        .select('*')
        .eq('team_id', currentTeam.id)
        .order('name');

      if (playersError) throw playersError;

      const playerIds = (players || []).map(p => p.id);

      const { data: attributes, error: attrsError } = playerIds.length
        ? await supabase
            .from('player_attributes')
            .select('*')
            .in('player_id', playerIds)
        : { data: [], error: null };

      if (attrsError) throw attrsError;

      const attrByPlayerId = new Map<string, any>();
      (attributes || []).forEach((a: any) => attrByPlayerId.set(a.player_id, a));
      let nextPlayers: OfflinePlayer[] = [];
      
      if (players) {
        const offlinePlayers: OfflinePlayer[] = players.map((p: any) => {
          const a = attrByPlayerId.get(p.id);

          const speed = a?.speed ?? 3;
          const catching = a?.catching ?? 3;
          const defense = a?.defense ?? 3;
          const athleticism = a?.athleticism ?? 3;
          const leadership = a?.leadership ?? 3;
          const listening = a?.listening ?? 3;
          const attitude = a?.attitude ?? 3;
          const throwing = a?.throwing ?? 5;

          return {
            id: p.id,
            team_id: currentTeam.id,
            name: p.name || '',
            last_name: p.last_name || undefined,
            jersey_number: p.jersey_number || 0,
            availability: p.availability ?? true,
            string_assignment: p.string_assignment || undefined,
            attributes: {
              speed,
              catching,
              defense,
              athleticism,
              leadership,
              listening,
              attitude,
              throwing,
            },
            composite_score: speed + catching + defense + athleticism + leadership + listening + attitude + throwing,
            synced_at: now,
          };
        });
        // Commit all four snapshots together only after every fetch succeeds.
        // The transaction below replaces old team data without an empty-cache
        // window when a download fails mid-flight.
        nextPlayers = offlinePlayers;
      }

      // Download formations
      const { data: formations, error: formationsError } = await supabase
        .from('formations')
        .select('*')
        .or(`is_preset.eq.true,team_id.eq.${currentTeam.id}`);
      
      if (formationsError) throw formationsError;
      let nextFormations: OfflineFormation[] = [];
      if (formations) {
        const offlineFormations: OfflineFormation[] = formations.map(f => ({
          id: f.id,
          name: f.name,
          play_type: f.play_type,
          positions: f.positions as any[],
          synced_at: now,
        }));
        nextFormations = offlineFormations;
      }

      // Download plays
      const { data: plays, error: playsError } = await supabase
        .from('plays')
        .select('*')
        .or(`is_preset.eq.true,team_id.eq.${currentTeam.id}`);
      
      if (playsError) throw playsError;
      let nextPlays: OfflinePlay[] = [];
      if (plays) {
        const offlinePlays: OfflinePlay[] = plays.map(p => ({
          id: p.id,
          name: p.name,
          play_type: p.play_type,
          category: p.category,
          formation_id: p.formation_id || undefined,
          routes: p.routes as any[],
          synced_at: now,
        }));
        nextPlays = offlinePlays;
      }

      // Download saved lineups
      const { data: lineups, error: lineupsError } = await supabase
        .from('saved_lineups')
        .select('*')
        .eq('is_active', true)
        .eq('team_id', currentTeam.id);
      
      if (lineupsError) throw lineupsError;
      let nextLineups: OfflineLineup[] = [];
      if (lineups) {
        const offlineLineups: OfflineLineup[] = lineups.map(l => ({
          id: l.id,
          name: l.name,
          game_date: l.game_date,
          lineup_data: l.lineup_data,
          synced_at: now,
        }));
        nextLineups = offlineLineups;
      }

      await offlineDb.transaction('rw', offlineDb.players, offlineDb.formations, offlineDb.plays, offlineDb.lineups, async () => {
        await offlineDb.players.clear();
        await offlineDb.formations.clear();
        await offlineDb.plays.clear();
        await offlineDb.lineups.clear();
        await offlineDb.players.bulkPut(nextPlayers || []);
        await offlineDb.formations.bulkPut(nextFormations);
        await offlineDb.plays.bulkPut(nextPlays);
        await offlineDb.lineups.bulkPut(nextLineups);
      });

      setStatus(s => ({ ...s, lastSyncedAt: new Date(now) }));
      toast.success('Data downloaded for offline use!');
      
    } catch (error) {
      console.error('[OfflineSync] Download failed:', error);
      toast.error('Failed to download offline data');
    } finally {
      setStatus(s => ({ ...s, isSyncing: false }));
    }
  }, [currentTeam?.id]);

  // Queue a change for sync
  const queueChange = useCallback(async (
    table: string,
    operation: 'insert' | 'update' | 'delete',
    data: any
  ) => {
    const item: SyncQueueItem = {
      id: crypto.randomUUID(),
      table,
      operation,
      data,
      created_at: Date.now(),
      attempts: 0,
    };
    
    await offlineDb.syncQueue.add(item);
    await updateCounts();
    
    // If online, try to sync immediately
    if (navigator.onLine) {
      syncPendingChanges();
    }
  }, [updateCounts]);

  // Sync pending changes to server
  const syncPendingChanges = useCallback(async () => {
    if (!navigator.onLine) return;
    
    const pending = await offlineDb.syncQueue.toArray();
    if (pending.length === 0) return;

    setStatus(s => ({ ...s, isSyncing: true }));

    for (const item of pending) {
      try {
        let result;
        const tableName = item.table as any;
        
        switch (item.operation) {
          case 'insert':
            result = await supabase.from(tableName).insert(item.data);
            break;
          case 'update':
            result = await supabase.from(tableName).update(item.data).eq('id', item.data.id);
            break;
          case 'delete':
            result = await supabase.from(tableName).delete().eq('id', item.data.id);
            break;
        }

        if (result?.error) {
          // Check for conflict (data modified on server)
          if (result.error.code === '23505' || result.error.message.includes('conflict')) {
            await handleConflict(item);
          } else {
            throw result.error;
          }
        } else {
          // Success - remove from queue
          await offlineDb.syncQueue.delete(item.id);
        }
        
      } catch (error: any) {
        console.error('[OfflineSync] Sync failed for item:', item.id, error);
        
        // Update attempt count
        await offlineDb.syncQueue.update(item.id, {
          attempts: item.attempts + 1,
          last_error: error.message,
        });
        
        // If too many attempts, create a conflict
        if (item.attempts >= 3) {
          await handleConflict(item);
        }
      }
    }

    await updateCounts();
    setStatus(s => ({ ...s, isSyncing: false, lastSyncedAt: new Date() }));
  }, [updateCounts]);

  // Handle a sync conflict
  const handleConflict = async (item: SyncQueueItem) => {
    try {
      // Fetch current server data
      const tableName = item.table as any;
      const { data: serverData } = await supabase
        .from(tableName)
        .select('*')
        .eq('id', item.data.id)
        .single();

      const conflict: ConflictItem = {
        id: crypto.randomUUID(),
        table: item.table,
        local_data: item.data,
        server_data: serverData,
        detected_at: Date.now(),
        resolved: false,
      };
      
      await offlineDb.conflicts.add(conflict);
      await offlineDb.syncQueue.delete(item.id);
      
    } catch (error) {
      console.error('[OfflineSync] Failed to handle conflict:', error);
    }
  };

  // Resolve a conflict
  const resolveConflict = useCallback(async (
    conflictId: string,
    resolution: 'local' | 'server' | 'merge',
    mergedData?: any
  ) => {
    const conflict = await offlineDb.conflicts.get(conflictId);
    if (!conflict) return;

    try {
      let dataToSave;
      
      switch (resolution) {
        case 'local':
          dataToSave = conflict.local_data;
          break;
        case 'server':
          dataToSave = conflict.server_data;
          break;
        case 'merge':
          dataToSave = mergedData;
          break;
      }

      if (resolution !== 'server' && dataToSave) {
        // Apply local or merged changes to server
        const tableName = conflict.table as any;
        await supabase
          .from(tableName)
          .update(dataToSave)
          .eq('id', dataToSave.id);
      }

      // Mark conflict as resolved
      await offlineDb.conflicts.update(conflictId, { resolved: true });
      await updateCounts();
      
      toast.success('Conflict resolved!');
      
    } catch (error) {
      console.error('[OfflineSync] Failed to resolve conflict:', error);
      toast.error('Failed to resolve conflict');
    }
  }, [updateCounts]);

  // Get unresolved conflicts
  const getConflicts = useCallback(async (): Promise<ConflictItem[]> => {
    return offlineDb.conflicts.where('resolved').equals(0).toArray();
  }, []);

  // Auto-sync interval
  useEffect(() => {
    if (autoSync && navigator.onLine) {
      syncIntervalRef.current = setInterval(() => {
        syncPendingChanges();
      }, syncInterval);
    }

    return () => {
      if (syncIntervalRef.current) {
        clearInterval(syncIntervalRef.current);
      }
    };
  }, [autoSync, syncInterval, syncPendingChanges]);

  // Initial counts
  useEffect(() => {
    updateCounts();
    isMounted.current = true;
    return () => { isMounted.current = false; };
  }, [updateCounts]);

  return {
    status,
    downloadForOffline,
    queueChange,
    syncPendingChanges,
    resolveConflict,
    getConflicts,
  };
}
