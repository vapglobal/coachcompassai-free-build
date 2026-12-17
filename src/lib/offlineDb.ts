import Dexie, { Table } from 'dexie';
import { del as idbDel } from 'idb-keyval';

// IndexedDB key holding the persisted screen-data cache (one owner at a time).
export const QUERY_CACHE_KEY = 'coachcompass:query-cache';

// Offline database schema for critical game-day data
export interface OfflinePlayer {
  id: string;
  team_id?: string;
  name: string;
  last_name?: string;
  jersey_number: number;
  availability: boolean;
  string_assignment?: number;
  attributes?: {
    speed: number;
    catching: number;
    defense: number;
    athleticism: number;
    leadership: number;
    listening: number;
    attitude: number;
    throwing: number;
  };
  composite_score?: number;
  synced_at: number;
}

export interface OfflineFormation {
  id: string;
  name: string;
  play_type: 'offense' | 'defense';
  positions: any[];
  synced_at: number;
}

export interface OfflinePlay {
  id: string;
  name: string;
  play_type: 'offense' | 'defense';
  category: string;
  formation_id?: string;
  routes: any[];
  synced_at: number;
}

export interface OfflineLineup {
  id: string;
  name: string;
  game_date: string;
  lineup_data: any;
  synced_at: number;
}

export interface OfflineStat {
  id: string;
  player_id: string;
  metric_type: string;
  value: number;
  game_date: string;
  created_at: number;
  synced: boolean;
}

export interface SyncQueueItem {
  id: string;
  table: string;
  operation: 'insert' | 'update' | 'delete';
  data: any;
  created_at: number;
  attempts: number;
  last_error?: string;
}

export interface ConflictItem {
  id: string;
  table: string;
  local_data: any;
  server_data: any;
  detected_at: number;
  resolved: boolean;
}

class CoachCompassDB extends Dexie {
  players!: Table<OfflinePlayer, string>;
  formations!: Table<OfflineFormation, string>;
  plays!: Table<OfflinePlay, string>;
  lineups!: Table<OfflineLineup, string>;
  stats!: Table<OfflineStat, string>;
  syncQueue!: Table<SyncQueueItem, string>;
  conflicts!: Table<ConflictItem, string>;

  constructor() {
    super('CoachCompassDB');
    
    this.version(1).stores({
      players: 'id, name, jersey_number, synced_at',
      formations: 'id, name, play_type, synced_at',
      plays: 'id, name, play_type, category, synced_at',
      lineups: 'id, name, game_date, synced_at',
      stats: 'id, player_id, metric_type, game_date, synced, created_at',
      syncQueue: 'id, table, operation, created_at, attempts',
      conflicts: 'id, table, detected_at, resolved',
    });
  }
}

export const offlineDb = new CoachCompassDB();

// Helper to check if we have offline data
export async function hasOfflineData(): Promise<boolean> {
  const playerCount = await offlineDb.players.count();
  const playCount = await offlineDb.plays.count();
  return playerCount > 0 || playCount > 0;
}

// Get last sync time
export async function getLastSyncTime(): Promise<Date | null> {
  const player = await offlineDb.players.orderBy('synced_at').last();
  return player ? new Date(player.synced_at) : null;
}

// Clear all offline data
export async function clearOfflineData(): Promise<void> {
  await offlineDb.players.clear();
  await offlineDb.formations.clear();
  await offlineDb.plays.clear();
  await offlineDb.lineups.clear();
  // Keep stats and sync queue for pending uploads
}

const OWNER_KEY = 'coachcompass:offline-owner';

// Offline data belongs to one coach's login. Signing out keeps it on the
// device so the same coach gets instant access again; it is wiped only when a
// DIFFERENT account signs in on this device.
export function getOfflineOwner(): string | null {
  try { return localStorage.getItem(OWNER_KEY); } catch { return null; }
}

export const ROLE_CACHE_PREFIX = 'coachcompass:role:';

/** Returns true when a different account's cached data was wiped. */
export async function claimOfflineDataForUser(userId: string): Promise<boolean> {
  const owner = localStorage.getItem(OWNER_KEY);
  if (owner === userId) return false;
  localStorage.setItem(OWNER_KEY, userId);
  if (!owner) return false;
  localStorage.removeItem('currentTeamId');
  localStorage.removeItem(ROLE_CACHE_PREFIX + owner);
  await Promise.all([
    clearOfflineData(),
    offlineDb.syncQueue.clear(),
    offlineDb.conflicts.clear(),
    idbDel(QUERY_CACHE_KEY),
  ]);
  return true;
}
