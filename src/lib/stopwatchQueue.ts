// What the stopwatch keeps on the phone until it reaches the server: benchmark rows (small, in local
// storage) and video clips (large, in IndexedDB). Both retry; neither is dropped when the signal is.
// Everything is kept per signed-in coach: a different sign-in clears the other coach's waiting items first.
import { createStore, del, entries, set, type UseStore } from 'idb-keyval';
import type { RoundRow } from '@/lib/benchmarkRecorder';
import type { ClipRow } from '@/lib/stopwatch';

// ---------------------------------------------------------------- results
const RESULTS_KEY = 'coachcompass:stopwatch-pending-results';

export interface PendingBatch { id: string; owner: string; teamId: string; rows: RoundRow[]; createdAt: number; attempts: number; lastError?: string }

function readAll(): PendingBatch[] {
  try {
    const list = JSON.parse(localStorage.getItem(RESULTS_KEY) ?? '[]') as PendingBatch[];
    return Array.isArray(list) ? list.filter((b) => b && Array.isArray(b.rows)) : [];
  } catch { return []; }
}
function writeAll(list: PendingBatch[]): boolean {
  try { localStorage.setItem(RESULTS_KEY, JSON.stringify(list)); return true; } catch { return false; }
}

/** Waiting result batches for this coach. Another coach's waiting batches on this device are removed. */
export function pendingBatches(owner: string): PendingBatch[] {
  const all = readAll();
  const mine = all.filter((b) => b.owner === owner);
  if (mine.length !== all.length) writeAll(mine);
  return mine;
}

/** Returns false only when the phone refused to store it (storage full or blocked). */
export function enqueueRows(owner: string, teamId: string, rows: RoundRow[], id: string, now: number = Date.now()): boolean {
  if (rows.length === 0) return true;
  return writeAll([...pendingBatches(owner), { id, owner, teamId, rows, createdAt: now, attempts: 0 }]);
}

/** Sends this team's waiting batches, oldest first. A batch that fails stays, with its attempt counted. */
export async function flushRows(owner: string, teamId: string, send: (rows: RoundRow[]) => Promise<unknown>): Promise<{ sent: number; left: number }> {
  let sent = 0;
  for (const batch of pendingBatches(owner).filter((b) => b.teamId === teamId).sort((a, b) => a.createdAt - b.createdAt)) {
    try {
      await send(batch.rows);
      writeAll(readAll().filter((b) => b.id !== batch.id));
      sent += batch.rows.length;
    } catch (err) {
      writeAll(readAll().map((b) => (b.id === batch.id ? { ...b, attempts: b.attempts + 1, lastError: (err as Error).message } : b)));
      break; // still offline: keep the order, try again later
    }
  }
  return { sent, left: pendingBatches(owner).reduce((n, b) => n + b.rows.length, 0) };
}

// ---------------------------------------------------------------- clips
export interface PendingClip { id: string; owner: string; teamId: string; blob: Blob; row: ClipRow; createdAt: number; attempts: number; lastError?: string }

/** Where waiting clips live. The app uses IndexedDB; tests hand in a plain map. */
export interface ClipStore {
  put(clip: PendingClip): Promise<void>;
  remove(id: string): Promise<void>;
  all(): Promise<PendingClip[]>;
}

let idbStore: UseStore | null = null;
const idb = (): UseStore => (idbStore ??= createStore('coachcompass-stopwatch', 'clips'));

export const browserClipStore: ClipStore = {
  put: (clip) => set(clip.id, clip, idb()),
  remove: (id) => del(id, idb()),
  all: async () => (await entries<string, PendingClip>(idb())).map(([, v]) => v),
};

export function memoryClipStore(): ClipStore {
  const map = new Map<string, PendingClip>();
  return {
    put: async (clip) => { map.set(clip.id, clip); },
    remove: async (id) => { map.delete(id); },
    all: async () => [...map.values()],
  };
}

export async function pendingClips(owner: string, store: ClipStore = browserClipStore): Promise<PendingClip[]> {
  const all = await store.all();
  await Promise.all(all.filter((c) => c.owner !== owner).map((c) => store.remove(c.id)));
  return all.filter((c) => c.owner === owner).sort((a, b) => a.createdAt - b.createdAt);
}

export async function enqueueClip(clip: Omit<PendingClip, 'attempts'>, store: ClipStore = browserClipStore): Promise<boolean> {
  try { await store.put({ ...clip, attempts: 0 }); return true; } catch { return false; }
}

/** Uploads waiting clips one at a time. A clip leaves the phone's queue only after the server has it. */
export async function flushClips(
  owner: string,
  upload: (clip: PendingClip, onProgress: (pct: number) => void) => Promise<unknown>,
  onProgress: (clipId: string, pct: number) => void = () => {},
  store: ClipStore = browserClipStore,
): Promise<{ sent: number; left: number }> {
  let sent = 0;
  let left = 0;
  for (const clip of await pendingClips(owner, store)) {
    try {
      await upload(clip, (pct) => onProgress(clip.id, pct));
      await store.remove(clip.id);
      sent += 1;
    } catch (err) {
      left += 1;
      try { await store.put({ ...clip, attempts: clip.attempts + 1, lastError: (err as Error).message }); } catch { /* keep the stored copy as it was */ }
    }
  }
  return { sent, left };
}

// ---------------------------------------------------------------- demo mode (this device only, never sent anywhere)
const DEMO_KEY = 'coachcompass:demo:stopwatch-results';

export function loadDemoRows(): RoundRow[] {
  try {
    const list = JSON.parse(localStorage.getItem(DEMO_KEY) ?? '[]') as RoundRow[];
    return Array.isArray(list) ? list : [];
  } catch { return []; }
}

export function addDemoRows(rows: RoundRow[]): void {
  try { localStorage.setItem(DEMO_KEY, JSON.stringify([...loadDemoRows(), ...rows].slice(-300))); } catch { /* demo results just do not persist */ }
}
