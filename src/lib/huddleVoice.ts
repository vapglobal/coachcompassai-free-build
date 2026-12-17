// Huddle voice: the coach records their own voice on live Game Day. Each clip belongs to one game and one
// play. Recordings can pick up children's voices, so they are handled as team-private media from end to end:
//  - the file goes to the PRIVATE storage bucket (never the public media host), under the team's folder;
//  - its media row is team-only, and the storage rule lets only signed-in members of that team open the file;
//  - playback uses a link that expires after ten minutes;
//  - demo mode never uploads and never stores a clip: it lives in memory until the page is closed;
//  - a clip that cannot be sent yet waits on the phone (IndexedDB) and is retried; nothing is dropped.
import { createStore, del, entries, set, type UseStore } from 'idb-keyval';
import { supabase } from '@/integrations/supabase/client';
import { isDemoMode } from '@/lib/demoTeam';

export const VOICE_BUCKET = 'team-media';
export const VOICE_CATEGORY = 'huddle_voice';
export const VOICE_URL_PREFIX = `private:${VOICE_BUCKET}/`;
/** A long recording is cut into clips of at most this length, so one lost upload never costs a whole game. */
export const MAX_SEGMENT_MS = 5 * 60_000;
/** Clips shorter than this are a slip of the thumb and are not kept. */
export const MIN_CLIP_MS = 800;
export const SIGNED_URL_SECONDS = 600;
/** Voice does not need music quality: small clips send faster on a weak signal at the field. */
export const VOICE_BITS_PER_SECOND = 32_000;
/**
 * Another coach's waiting clips on a shared phone are never shown or sent under a different sign-in. They are
 * kept for that coach for a week (so signing back in sends them), then removed from the phone.
 */
export const OTHER_COACH_KEEP_MS = 7 * 24 * 60 * 60 * 1000;

export interface VoiceClipMeta {
  /** UUID; also the id of the media row, so a retried upload can never make a second row. */
  id: string;
  teamId: string;
  /** The live game's id (Start Game). */
  gameId: string;
  /** 1-based number of the play that was up when the clip started. */
  playNo: number;
  playId: string | null;
  playName: string | null;
  startedIso: string;
  durationMs: number;
  mime: string;
  bytes: number;
}

// ------------------------------------------------------------------ capability
interface WindowLike {
  navigator?: { mediaDevices?: { getUserMedia?: unknown } };
  MediaRecorder?: unknown;
}

/** Feature detection only: nothing here asks for the microphone. */
export function voiceSupport(win: WindowLike = (typeof window === 'undefined' ? {} : window) as unknown as WindowLike): boolean {
  return typeof win.navigator?.mediaDevices?.getUserMedia === 'function' && typeof win.MediaRecorder === 'function';
}

const MIME_CHOICES = ['audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'];

/** First sound format this device can record (iPhone: mp4; Chrome and Android: webm). Empty = recorder default. */
export function pickVoiceMime(isSupported: (mime: string) => boolean): string {
  return MIME_CHOICES.find((m) => { try { return isSupported(m); } catch { return false; } }) ?? '';
}

export function extForMime(mime: string): 'm4a' | 'webm' | 'ogg' {
  if (/mp4|m4a|aac/i.test(mime)) return 'm4a';
  if (/ogg/i.test(mime)) return 'ogg';
  return 'webm';
}

export function newClipId(): string {
  try {
    if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  } catch { /* fall through */ }
  // RFC 4122 version 4 shape from Math.random, for old web views without crypto.randomUUID.
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    return (c === 'x' ? r : (r % 4) + 8).toString(16);
  });
}

// ------------------------------------------------------------------ naming
const safe = (s: string): string => s.replace(/[^A-Za-z0-9-]/g, '');

/** Path of the clip inside the private bucket: <team>/voice/<game>/<clip>.<ext>. Letters, digits and dashes only. */
export function voiceObjectPath(meta: Pick<VoiceClipMeta, 'teamId' | 'gameId' | 'id' | 'mime'>): string {
  const team = safe(meta.teamId);
  const game = safe(meta.gameId);
  const id = safe(meta.id);
  if (!team || !game || !id) throw new Error('This clip has no team or game, so it was not saved.');
  return `${team}/voice/${game}/${id}.${extForMime(meta.mime)}`;
}

/** What the media row stores instead of a public address. */
export function voiceFileUrl(meta: Pick<VoiceClipMeta, 'teamId' | 'gameId' | 'id' | 'mime'>): string {
  return VOICE_URL_PREFIX + voiceObjectPath(meta);
}

export function pathFromFileUrl(fileUrl: string): string | null {
  return fileUrl.startsWith(VOICE_URL_PREFIX) ? fileUrl.slice(VOICE_URL_PREFIX.length) : null;
}

export function voiceExternalId(gameId: string, playNo: number): string {
  return `huddle:${safe(gameId)}:${Math.max(1, Math.round(playNo))}`;
}

export function voiceCaption(meta: Pick<VoiceClipMeta, 'playNo' | 'playName'>): string {
  return `Huddle voice: play ${meta.playNo}${meta.playName ? `, ${meta.playName}` : ''}`;
}

export function formatClipLength(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

/** The media row for a clip. Always team-only, never tagged to a player, never sent to an AI feature. */
export function voiceRow(meta: VoiceClipMeta, uploadedBy: string) {
  return {
    id: meta.id,
    team_id: meta.teamId,
    uploaded_by: uploadedBy,
    file_url: voiceFileUrl(meta),
    file_name: `huddle-voice-play-${meta.playNo}.${extForMime(meta.mime)}`,
    file_type: 'audio',
    mime_type: meta.mime || null,
    file_size_bytes: meta.bytes,
    duration_seconds: Math.round(meta.durationMs / 100) / 10,
    player_ids: [] as string[],
    caption: voiceCaption(meta),
    description: meta.playId ? `play:${meta.playId}` : null,
    source: 'huddle_voice',
    external_id: voiceExternalId(meta.gameId, meta.playNo),
    media_category: VOICE_CATEGORY,
    visibility: 'team',
    captured_at: meta.startedIso,
  };
}

// ------------------------------------------------------------------ server
interface StorageError { message?: string; statusCode?: string | number; error?: string }
const alreadyThere = (e: StorageError | null | undefined): boolean =>
  !!e && (String(e.statusCode) === '409' || /already exists|duplicate/i.test(`${e.message ?? ''} ${e.error ?? ''}`));

/**
 * Sends one clip: the file to the private bucket, then its team-only media row. Safe to retry: a file or a
 * row that is already there counts as done. Refuses, before anything leaves the phone, in demo mode and for
 * a clip with no team.
 */
export async function uploadVoiceClip(blob: Blob, meta: VoiceClipMeta, uploadedBy: string): Promise<{ id: string; fileUrl: string }> {
  if (isDemoMode()) throw new Error('Demo mode never uploads voice clips.');
  if (!uploadedBy) throw new Error('Sign in to save voice clips.');
  // A media row with no team is readable by every signed-in account, so a clip without a team never leaves the phone.
  if (!meta.teamId || meta.teamId === 'no-team') throw new Error('This clip has no team, so it was not uploaded. Pick a team and try again.');
  const path = voiceObjectPath(meta);
  const up = await supabase.storage.from(VOICE_BUCKET).upload(path, blob, { contentType: meta.mime || 'audio/webm', upsert: false });
  if (up.error && !alreadyThere(up.error as StorageError)) throw new Error(up.error.message || 'The clip could not be uploaded.');
  const row = voiceRow(meta, uploadedBy);
  const ins = await supabase.from('media_items').insert(row as never);
  if (ins.error && ins.error.code !== '23505') throw new Error(ins.error.message || 'The clip could not be saved.');
  return { id: meta.id, fileUrl: row.file_url };
}

export interface SavedVoiceClip {
  id: string;
  file_url: string;
  caption: string | null;
  duration_seconds: number | null;
  captured_at: string | null;
  external_id: string | null;
  uploaded_by: string;
}

/** This game's saved clips, oldest first. The server's team-only rule decides who gets any. */
export async function listVoiceClips(teamId: string, gameId: string): Promise<SavedVoiceClip[]> {
  if (isDemoMode() || !teamId || teamId === 'no-team' || !gameId) return [];
  const { data, error } = await supabase
    .from('media_items')
    .select('id,file_url,caption,duration_seconds,captured_at,external_id,uploaded_by')
    .eq('team_id', teamId)
    .eq('media_category', VOICE_CATEGORY)
    .like('external_id', `huddle:${safe(gameId)}:%`)
    .order('captured_at', { ascending: true });
  if (error) throw error;
  return (data ?? []) as SavedVoiceClip[];
}

/** A link to listen to a saved clip. It stops working after ten minutes; only team members are given one. */
export async function signedVoiceUrl(fileUrl: string): Promise<string> {
  const path = pathFromFileUrl(fileUrl);
  if (!path) throw new Error('This is not a voice clip.');
  const { data, error } = await supabase.storage.from(VOICE_BUCKET).createSignedUrl(path, SIGNED_URL_SECONDS);
  if (error || !data?.signedUrl) throw new Error(error?.message || 'The clip could not be opened.');
  return data.signedUrl;
}

/**
 * Deletes a saved clip. The sound is overwritten first (the coach who recorded it may replace their own
 * file; only an administrator may remove a file outright), then the media row goes: after that nobody can
 * open the file.
 */
export async function deleteVoiceClip(clip: Pick<SavedVoiceClip, 'id' | 'file_url'>): Promise<void> {
  const path = pathFromFileUrl(clip.file_url);
  if (path) {
    try { await supabase.storage.from(VOICE_BUCKET).update(path, new Blob([new Uint8Array(1)], { type: 'application/octet-stream' }), { upsert: true }); } catch { /* the row removal below still closes access */ }
    try { await supabase.storage.from(VOICE_BUCKET).remove([path]); } catch { /* administrators only: expected to be refused for a coach */ }
  }
  const { error } = await supabase.from('media_items').delete().eq('id', clip.id);
  if (error) throw error;
}

// ------------------------------------------------------------------ waiting clips (this phone, until sent)
export interface PendingVoice { id: string; owner: string; blob: Blob; meta: VoiceClipMeta; createdAt: number; attempts: number; lastError?: string }

export interface VoiceStore {
  put(clip: PendingVoice): Promise<void>;
  remove(id: string): Promise<void>;
  all(): Promise<PendingVoice[]>;
}

let idbStore: UseStore | null = null;
const idb = (): UseStore => (idbStore ??= createStore('coachcompass-huddle-voice', 'clips'));

export const browserVoiceStore: VoiceStore = {
  put: (clip) => set(clip.id, clip, idb()),
  remove: (id) => del(id, idb()),
  all: async () => (await entries<string, PendingVoice>(idb())).map(([, v]) => v),
};

export function memoryVoiceStore(): VoiceStore {
  const map = new Map<string, PendingVoice>();
  return {
    put: async (clip) => { map.set(clip.id, clip); },
    remove: async (id) => { map.delete(id); },
    all: async () => [...map.values()],
  };
}

/**
 * Waiting clips of this coach, oldest first. Another coach's waiting clips on this phone are never returned;
 * they stay for that coach for a week and are then removed.
 */
export async function pendingVoice(owner: string, store: VoiceStore = browserVoiceStore, nowMs: number = Date.now()): Promise<PendingVoice[]> {
  const all = await store.all();
  await Promise.all(all.filter((c) => c.owner !== owner && nowMs - c.createdAt > OTHER_COACH_KEEP_MS).map((c) => store.remove(c.id)));
  return all.filter((c) => c.owner === owner).sort((a, b) => a.createdAt - b.createdAt);
}

/** Returns false only when the phone refused to store it (storage full or blocked). */
export async function enqueueVoice(clip: Omit<PendingVoice, 'attempts'>, store: VoiceStore = browserVoiceStore): Promise<boolean> {
  if (isDemoMode()) return false;
  try { await store.put({ ...clip, attempts: 0 }); return true; } catch { return false; }
}

/** Sends waiting clips one at a time. A clip leaves the phone only after the server has it. */
export async function flushVoice(
  owner: string,
  upload: (clip: PendingVoice) => Promise<unknown> = (c) => uploadVoiceClip(c.blob, c.meta, owner),
  store: VoiceStore = browserVoiceStore,
  onSent: (id: string) => void = () => {},
): Promise<{ sent: number; left: number }> {
  let sent = 0;
  let left = 0;
  for (const clip of await pendingVoice(owner, store)) {
    try {
      await upload(clip);
      await store.remove(clip.id);
      sent += 1;
      onSent(clip.id);
    } catch (err) {
      left += 1;
      try { await store.put({ ...clip, attempts: clip.attempts + 1, lastError: (err as Error).message }); } catch { /* keep the stored copy as it was */ }
    }
  }
  return { sent, left };
}

// ------------------------------------------------------------------ first-use note
const NOTICE_KEY = 'coachcompass:huddle-voice-notice:v1';
export function voiceNoticeAccepted(): boolean {
  try { return localStorage.getItem(NOTICE_KEY) === '1'; } catch { return false; }
}
export function acceptVoiceNotice(): void {
  try { localStorage.setItem(NOTICE_KEY, '1'); } catch { /* asked again next time */ }
}
