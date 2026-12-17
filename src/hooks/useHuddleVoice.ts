import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { isDemoMode } from '@/lib/demoTeam';
import {
  MAX_SEGMENT_MS, MIN_CLIP_MS, VOICE_BITS_PER_SECOND, enqueueVoice, flushVoice, newClipId, pickVoiceMime, uploadVoiceClip, voiceSupport,
  type VoiceClipMeta, type VoiceStore,
} from '@/lib/huddleVoice';

// ------------------------------------------------------------------ clips recorded in this visit
export type LocalClipState =
  | 'saving'       // on its way
  | 'saved'        // the server has it, team-only
  | 'waiting'      // kept on this phone, sent when the signal is back
  | 'demo'         // demo mode: never leaves this page
  | 'device-only'; // could not be stored or sent: playable until the page is closed

export interface LocalClip {
  meta: VoiceClipMeta;
  /** The account that recorded it (null when signed out). Only that account sees and plays it on this page. */
  owner: string | null;
  state: LocalClipState;
  /** In-memory address for listening on this phone right away. */
  url: string | null;
  note?: string;
}

let clips: LocalClip[] = [];
const listeners = new Set<() => void>();
const emit = () => { for (const l of listeners) l(); };
function patch(id: string, change: Partial<LocalClip>): void {
  clips = clips.map((c) => {
    if (c.meta.id !== id) return c;
    // Once the server has a clip, the copy held in memory is let go: a long game must not fill the phone's memory.
    // It is then listened to through a signed link.
    if (change.state === 'saved' && c.url) {
      try { URL.revokeObjectURL(c.url); } catch { /* already gone */ }
      return { ...c, ...change, url: null };
    }
    return { ...c, ...change };
  });
  emit();
}

export function localClips(): LocalClip[] { return clips; }
export function useLocalClips(): LocalClip[] {
  return useSyncExternalStore((l) => { listeners.add(l); return () => { listeners.delete(l); }; }, localClips, localClips);
}
export function forgetLocalClip(id: string): void {
  const hit = clips.find((c) => c.meta.id === id);
  if (hit?.url) { try { URL.revokeObjectURL(hit.url); } catch { /* already gone */ } }
  clips = clips.filter((c) => c.meta.id !== id);
  emit();
}
/** Another account is on this page now: the clips an earlier account recorded here are let go (they stay queued on the phone for their owner). */
export function forgetClipsOfOthers(owner: string | null): void {
  const gone = clips.filter((c) => c.owner !== owner);
  if (gone.length === 0) return;
  for (const c of gone) { if (c.url) { try { URL.revokeObjectURL(c.url); } catch { /* already gone */ } } }
  clips = clips.filter((c) => c.owner === owner);
  emit();
}
/** Tests only. */
export function resetLocalClips(): void { clips = []; emit(); }

function blobUrl(blob: Blob): string | null {
  try { return URL.createObjectURL(blob); } catch { return null; }
}

/**
 * What happens to a finished clip. Demo mode: it stays in memory on this page and goes nowhere. Signed in with
 * a team: it is first stored on the phone, then sent; if sending fails it waits and is retried. This runs to
 * the end even when the screen that recorded it has gone (Stop game unmounts it).
 */
export async function saveRecordedClip(meta: VoiceClipMeta, blob: Blob, userId: string | null, store?: VoiceStore): Promise<LocalClipState> {
  clips = [...clips, { meta, owner: userId, state: 'saving', url: blobUrl(blob) }];
  emit();
  const done = (state: LocalClipState, note?: string): LocalClipState => { patch(meta.id, { state, note }); return state; };
  if (isDemoMode()) return done('demo', 'Demo: this clip stays on this page and is gone when you close it. Nothing was sent.');
  if (!userId || !meta.teamId || meta.teamId === 'no-team') {
    return done('device-only', 'Sign in and pick a team to save voice clips. This one can be played until you close the page.');
  }
  const queued = await enqueueVoice({ id: meta.id, owner: userId, blob, meta, createdAt: Date.now() }, store);
  if (!queued) {
    // The phone would not store it (private browsing or full storage): try to send it straight away.
    try { await uploadVoiceClip(blob, meta, userId); return done('saved'); }
    catch (err) { return done('device-only', `Not saved: ${(err as Error).message} It can be played until you close the page.`); }
  }
  const sentIds: string[] = [];
  await flushVoice(userId, undefined, store, (id) => { sentIds.push(id); if (id !== meta.id) patch(id, { state: 'saved', note: undefined }); });
  return sentIds.includes(meta.id) ? done('saved') : done('waiting', 'Waiting for a signal. It is kept on this phone and sent as soon as it can be.');
}

/** Sends clips that were waiting (after a reload, or when the signal is back). */
export async function retryWaitingClips(userId: string | null, store?: VoiceStore): Promise<{ sent: number; left: number }> {
  if (!userId || isDemoMode()) return { sent: 0, left: 0 };
  return flushVoice(userId, undefined, store, (id) => patch(id, { state: 'saved', note: undefined }));
}

// ------------------------------------------------------------------ the recorder
export interface VoiceContext {
  teamId: string;
  gameId: string;
  playNo: number;
  playId: string | null;
  playName: string | null;
}

export type VoiceStatus = 'idle' | 'starting' | 'recording' | 'paused' | 'denied' | 'unsupported';

interface Segment {
  rec: MediaRecorder;
  ctx: VoiceContext;
  startedIso: string;
  t0: number;
  pausedMs: number;
  pausedAt: number | null;
  timer: number;
  /** (Re)starts the timer that cuts a long clip, for the recording time this clip has left. */
  arm: () => void;
  /** The account that was signed in when this clip began. The clip is theirs whoever is signed in when it ends. */
  owner: string | null;
}

interface WakeLockSentinelLike { release: () => Promise<void> }

/**
 * Records the coach's voice on live Game Day. One tap starts; it keeps recording while the coach moves and
 * taps End play, and every time the play changes the recording is cut, so each clip belongs to one play.
 * Pause and resume keep the microphone; Stop releases it.
 */
export function useHuddleVoice(getContext: () => VoiceContext | null, userId: string | null) {
  const supported = useRef(voiceSupport()).current;
  const [status, setStatus] = useState<VoiceStatus>(supported ? 'idle' : 'unsupported');
  /** When the current run of recording started and how long it has been paused, for the on-screen clock. */
  const [clock, setClock] = useState<{ startedAt: number; pausedMs: number; pausedAt: number | null } | null>(null);
  const [interrupted, setInterrupted] = useState(false);

  const ctxRef = useRef(getContext);
  ctxRef.current = getContext;
  const userRef = useRef(userId);
  userRef.current = userId;
  const streamRef = useRef<MediaStream | null>(null);
  const segRef = useRef<Segment | null>(null);
  const wakeRef = useRef<WakeLockSentinelLike | null>(null);
  const statusRef = useRef<VoiceStatus>(status);
  statusRef.current = status;
  /** False once the screen that holds this recorder has gone. */
  const aliveRef = useRef(true);
  /** Goes up every time the microphone is released: a start that began before then is out of date. */
  const runRef = useRef(0);

  const holdScreen = useCallback(async () => {
    try {
      const wl = (navigator as Navigator & { wakeLock?: { request: (t: 'screen') => Promise<WakeLockSentinelLike> } }).wakeLock;
      if (!wl || wakeRef.current) return;
      const lock = await wl.request('screen');
      // The recording ended (or the screen went) while the phone was answering: do not keep the screen awake.
      if (!aliveRef.current || !streamRef.current || wakeRef.current) { void lock.release().catch(() => {}); return; }
      wakeRef.current = lock;
    } catch { /* the screen may sleep: recording continues until it does */ }
  }, []);
  const releaseScreen = useCallback(() => {
    const w = wakeRef.current;
    wakeRef.current = null;
    if (w) void w.release().catch(() => {});
  }, []);

  const endSegment = useCallback(() => {
    const seg = segRef.current;
    segRef.current = null;
    if (!seg) return;
    window.clearTimeout(seg.timer);
    try { if (seg.rec.state !== 'inactive') seg.rec.stop(); } catch { /* already stopped */ }
  }, []);

  const beginSegment = useCallback((): boolean => {
    const stream = streamRef.current;
    const ctx = ctxRef.current();
    if (!stream || !ctx) return false;
    const mime = pickVoiceMime((m) => MediaRecorder.isTypeSupported(m));
    let rec: MediaRecorder;
    try { rec = new MediaRecorder(stream, { ...(mime ? { mimeType: mime } : {}), audioBitsPerSecond: VOICE_BITS_PER_SECOND }); }
    catch {
      try { rec = new MediaRecorder(stream); } catch { return false; }
    }
    const chunks: Blob[] = [];
    const seg: Segment = {
      rec, ctx, startedIso: new Date().toISOString(), t0: performance.now(), pausedMs: 0, pausedAt: null, timer: 0, arm: () => {},
      owner: userRef.current,
    };
    rec.ondataavailable = (e) => { if (e.data && e.data.size > 0) chunks.push(e.data); };
    rec.onstop = () => {
      const type = rec.mimeType || mime || 'audio/webm';
      const blob = new Blob(chunks, { type });
      const paused = seg.pausedMs + (seg.pausedAt != null ? performance.now() - seg.pausedAt : 0);
      const durationMs = Math.max(0, performance.now() - seg.t0 - paused);
      if (blob.size === 0 || durationMs < MIN_CLIP_MS) return;
      const meta: VoiceClipMeta = {
        id: newClipId(), teamId: seg.ctx.teamId, gameId: seg.ctx.gameId, playNo: seg.ctx.playNo, playId: seg.ctx.playId,
        playName: seg.ctx.playName, startedIso: seg.startedIso, durationMs, mime: type, bytes: blob.size,
      };
      void saveRecordedClip(meta, blob, seg.owner);
    };
    // A long stretch on one play is cut so a single lost upload never costs much.
    seg.arm = () => {
      window.clearTimeout(seg.timer);
      // A clip holds at most MAX_SEGMENT_MS of recording. Time spent paused does not count, and a pause never
      // gives a clip a fresh allowance: what is left is what was left.
      const recorded = performance.now() - seg.t0 - seg.pausedMs;
      const left = Math.max(1000, MAX_SEGMENT_MS - recorded);
      seg.timer = window.setTimeout(() => { if (segRef.current === seg && statusRef.current === 'recording') { endSegment(); beginSegment(); } }, left);
    };
    seg.arm();
    try { rec.start(1000); } catch { window.clearTimeout(seg.timer); return false; }
    segRef.current = seg;
    return true;
  }, [endSegment]);

  const release = useCallback(() => {
    runRef.current += 1;
    endSegment();
    streamRef.current?.getTracks().forEach((t) => { try { t.stop(); } catch { /* already stopped */ } });
    streamRef.current = null;
    releaseScreen();
    setClock(null);
  }, [endSegment, releaseScreen]);

  const stop = useCallback(() => {
    release();
    setStatus(supported ? 'idle' : 'unsupported');
  }, [release, supported]);

  const start = useCallback(async (): Promise<boolean> => {
    if (!supported) { setStatus('unsupported'); return false; }
    if (statusRef.current === 'recording' || statusRef.current === 'starting') return true;
    if (statusRef.current === 'paused') return false;
    setInterrupted(false);
    setStatus('starting');
    const run = runRef.current;
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true }, video: false });
    } catch {
      if (aliveRef.current && runRef.current === run) setStatus('denied');
      return false;
    }
    if (!aliveRef.current || runRef.current !== run) {
      // The coach left this screen, or tapped Stop, while the phone was still asking about the microphone:
      // it is given straight back. Nothing is recorded with no recording bar on screen.
      stream.getTracks().forEach((t) => { try { t.stop(); } catch { /* already stopped */ } });
      return false;
    }
    streamRef.current = stream;
    // The phone can take the microphone away (a call, the app going to the background): say so, keep what was recorded.
    stream.getAudioTracks().forEach((t) => t.addEventListener('ended', () => {
      if (streamRef.current !== stream) return;
      release();
      setInterrupted(true);
      setStatus('idle');
    }));
    if (!beginSegment()) {
      release();
      setStatus('denied');
      return false;
    }
    setClock({ startedAt: Date.now(), pausedMs: 0, pausedAt: null });
    setStatus('recording');
    void holdScreen();
    return true;
  }, [supported, beginSegment, release, holdScreen]);

  const pause = useCallback(() => {
    if (statusRef.current !== 'recording') return;
    const seg = segRef.current;
    try { if (seg && seg.rec.state === 'recording') { seg.rec.pause(); seg.pausedAt = performance.now(); } } catch { /* some recorders cannot pause: the cut below still works */ }
    setClock((c) => (c ? { ...c, pausedAt: Date.now() } : c));
    setStatus('paused');
  }, []);

  const resume = useCallback(() => {
    if (statusRef.current !== 'paused') return;
    const seg = segRef.current;
    let ok = false;
    if (seg && seg.rec.state === 'paused') {
      // The long-clip cut may have come and gone during the pause: set it again for the recording time this clip has left.
      try { seg.rec.resume(); if (seg.pausedAt != null) { seg.pausedMs += performance.now() - seg.pausedAt; seg.pausedAt = null; } seg.arm(); ok = true; } catch { ok = false; }
    }
    if (!ok) { endSegment(); ok = beginSegment(); }
    if (!ok) { stop(); return; }
    setClock((c) => (c ? { ...c, pausedMs: c.pausedMs + (c.pausedAt != null ? Date.now() - c.pausedAt : 0), pausedAt: null } : c));
    setStatus('recording');
    void holdScreen();
  }, [beginSegment, endSegment, stop, holdScreen]);

  /** The play changed: close the clip of the play that just ended and start the next one. */
  const cut = useCallback(() => {
    if (statusRef.current === 'recording') {
      endSegment();
      if (!beginSegment()) stop();
    } else if (statusRef.current === 'paused') {
      // Paused across a play change: what was recorded belongs to the old play; the next clip starts on Resume.
      endSegment();
    }
  }, [beginSegment, endSegment, stop]);

  // Coming back to the screen: take the wake lock again (the phone drops it when the page is hidden).
  useEffect(() => {
    const onVisible = () => { if (document.visibilityState === 'visible' && statusRef.current === 'recording') void holdScreen(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [holdScreen]);

  // Leaving the live screen (Stop game, another page) ends the recording and keeps the clip. A microphone
  // request still open at that moment is thrown away when it is answered (see start).
  useEffect(() => {
    aliveRef.current = true;
    return () => { aliveRef.current = false; release(); };
  }, [release]);

  return { supported, status, clock, interrupted, start, stop, pause, resume, cut };
}
