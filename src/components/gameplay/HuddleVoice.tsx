import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Mic, Pause, Play as PlayIcon, Square, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useAuth } from '@/contexts/AuthContext';
import {
  forgetLocalClip, retryWaitingClips, useHuddleVoice, useLocalClips, type LocalClipState, type VoiceContext, forgetClipsOfOthers,
} from '@/hooks/useHuddleVoice';
import { isDemoMode } from '@/lib/demoTeam';
import {
  acceptVoiceNotice, browserVoiceStore, deleteVoiceClip, formatClipLength, listVoiceClips, signedVoiceUrl, voiceFileUrl, voiceNoticeAccepted,
} from '@/lib/huddleVoice';
import { cn } from '@/lib/utils';
import { useNow } from './LiveClock';

/**
 * Shown once, the first time a coach taps Record my voice: what it is for, that it can pick up players'
 * voices, who can open the clips, one box to tick.
 */
function VoiceNotice({ open, onDone, onCancel }: { open: boolean; onDone: () => void; onCancel: () => void }) {
  const [ok, setOk] = useState(false);
  useEffect(() => { if (open) setOk(false); }, [open]);
  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onCancel(); }}>
      <DialogContent className="max-w-[95vw] sm:max-w-md" data-testid="voice-notice">
        <DialogHeader>
          <DialogTitle>Quick note before you record</DialogTitle>
          <DialogDescription>
            Record my voice saves what you say during the game, play by play, so you can listen back afterwards.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2 text-sm">
          <p>The microphone can also pick up voices near you, including your players.</p>
          <p>Clips stay with your team: only signed-in members of your team can open them, through links that expire. We never publish them.</p>
          <p>Recording runs only while this screen shows the red Recording bar. Stop ends it at once.</p>
        </div>
        <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border p-3 text-sm font-semibold leading-snug">
          <input type="checkbox" className="mt-0.5 h-6 w-6 shrink-0 accent-primary" checked={ok} onChange={(e) => setOk(e.target.checked)} data-testid="voice-notice-check" />
          <span>I will only record at my own team&apos;s games, with the parents&apos; OK</span>
        </label>
        <DialogFooter className="gap-2 sm:gap-2">
          <Button type="button" variant="ghost" className="min-h-11" onClick={onCancel} data-testid="voice-notice-cancel">Not now</Button>
          <Button type="button" className="min-h-11" disabled={!ok} onClick={onDone} data-testid="voice-notice-ok">Start recording</Button>
        </DialogFooter>
        <Link to="/privacy" className="inline-flex min-h-11 items-center text-xs text-muted-foreground underline">Privacy: voice recordings at games</Link>
      </DialogContent>
    </Dialog>
  );
}

/**
 * The Record my voice control on live Game Day. One tap starts. While it records, a red bar with a running
 * clock, Pause and Stop is on screen the whole time. Each time the play changes the recording is cut, so
 * every clip is filed under its game and play.
 */
export function HuddleVoiceBar({ context, intent = null, intentCheck }: {
  context: VoiceContext;
  intent?: 'pause_recording' | 'resume_recording' | null;
  /** Asked at the instant a reminder button is about to act, with the game on this bar: false = do nothing. */
  intentCheck?: (gameId: string) => boolean;
}) {
  const { user } = useAuth();
  const ctxRef = useRef(context);
  ctxRef.current = context;
  const voice = useHuddleVoice(() => ctxRef.current, user?.id ?? null);
  const [notice, setNotice] = useState(false);

  // A new play (or a new game): close the clip of the play that ended and start the next one.
  const key = `${context.gameId}|${context.playNo}`;
  const lastKey = useRef(key);
  const { cut } = voice;
  useEffect(() => {
    if (lastKey.current === key) return;
    lastKey.current = key;
    cut();
  }, [key, cut]);

  // The coach tapped Pause Recording or Resume Recording on a reminder. Carried out once. Resume also starts a
  // recording that the phone had ended (it ends one when the app leaves the screen), but only for a coach who
  // has already read the first-use note; otherwise the note is shown, as for a tap on the button.
  const intentDone = useRef(false);
  const { status, pause, resume, start } = voice;
  useEffect(() => {
    if (!intent || intentDone.current || status === 'starting' || status === 'unsupported') return;
    intentDone.current = true;
    // Looked good when the screen was drawn; it must still be good now (not cancelled, not stale, this game).
    if (intentCheck && !intentCheck(ctxRef.current.gameId)) return;
    if (intent === 'pause_recording') { if (status === 'recording') pause(); return; }
    if (status === 'paused') resume();
    else if (status === 'idle' || status === 'denied') { if (voiceNoticeAccepted()) void start(); else setNotice(true); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intent, status, pause, resume, start]);

  const active = voice.status === 'recording' || voice.status === 'paused';
  const now = useNow(voice.status === 'recording', 500);
  const elapsed = voice.clock ? Math.max(0, (voice.clock.pausedAt ?? now) - voice.clock.startedAt - voice.clock.pausedMs) : 0;

  const begin = () => {
    if (!voiceNoticeAccepted()) { setNotice(true); return; }
    void voice.start();
  };

  if (voice.status === 'unsupported') {
    return <p className="rounded-lg border border-dashed px-3 py-2 text-xs text-muted-foreground" data-testid="voice-unsupported">Voice recording is not available in this browser.</p>;
  }

  return (
    <div data-testid="huddle-voice" data-status={voice.status}>
      {active ? (
        <div
          role="status"
          aria-live="polite"
          className={cn(
            'flex min-h-11 items-center gap-2 rounded-lg border-2 px-2',
            voice.status === 'recording' ? 'border-red-600 bg-red-600/10' : 'border-amber-500 bg-amber-500/10',
          )}
          data-testid="voice-recording"
        >
          <span className={cn('h-3 w-3 shrink-0 rounded-full', voice.status === 'recording' ? 'bg-red-600 motion-safe:animate-pulse' : 'bg-amber-500')} aria-hidden />
          <span className="min-w-0 flex-1 truncate text-sm font-semibold">
            {voice.status === 'recording' ? 'Recording' : 'Paused'}{' '}
            <span className="font-mono tabular-nums" data-testid="voice-elapsed">{formatClipLength(elapsed)}</span>
            <span className="ml-1 font-normal text-muted-foreground">play {context.playNo}</span>
          </span>
          {voice.status === 'recording' ? (
            <Button type="button" variant="outline" className="min-h-11 min-w-11 gap-1 px-2 text-xs" onClick={voice.pause} data-testid="voice-pause">
              <Pause className="h-4 w-4" aria-hidden /> Pause
            </Button>
          ) : (
            <Button type="button" variant="outline" className="min-h-11 min-w-11 gap-1 px-2 text-xs" onClick={voice.resume} data-testid="voice-resume">
              <Mic className="h-4 w-4" aria-hidden /> Resume
            </Button>
          )}
          <Button type="button" variant="destructive" className="min-h-11 min-w-11 gap-1 px-2 text-xs" onClick={voice.stop} data-testid="voice-stop">
            <Square className="h-4 w-4" aria-hidden /> Stop
          </Button>
        </div>
      ) : (
        <Button
          type="button"
          variant="outline"
          className="min-h-11 w-full gap-2 text-sm"
          onClick={begin}
          disabled={voice.status === 'starting'}
          data-testid="voice-record"
        >
          <Mic className="h-4 w-4" aria-hidden />
          {voice.status === 'starting' ? 'Starting the microphone' : 'Record my voice'}
        </Button>
      )}
      {voice.status === 'denied' && (
        <p className="mt-1 text-xs text-destructive" role="alert" data-testid="voice-denied">
          The microphone is blocked. Allow it for CoachCompass in your browser or phone settings, then tap Record my voice again.
        </p>
      )}
      {voice.interrupted && voice.status === 'idle' && (
        <p className="mt-1 text-xs text-amber-700 dark:text-amber-400" role="status" data-testid="voice-interrupted">
          Recording stopped because the phone took the microphone away. What was recorded is kept. Tap Record my voice to start again.
        </p>
      )}
      <VoiceNotice
        open={notice}
        onCancel={() => setNotice(false)}
        onDone={() => { acceptVoiceNotice(); setNotice(false); void voice.start(); }}
      />
    </div>
  );
}

const STATE_LABEL: Record<LocalClipState, string> = {
  saving: 'Saving',
  saved: 'Saved for your team',
  waiting: 'Waiting to send',
  demo: 'Demo: this page only',
  'device-only': 'Not saved',
};

interface ClipLine {
  id: string;
  title: string;
  startedIso: string | null;
  lengthMs: number | null;
  state: LocalClipState;
  note?: string;
  localUrl: string | null;
  fileUrl: string | null;
  mine: boolean;
}

/** The voice clips of one game: when, which play, how long, whether the team has it yet; listen and delete. */
export function HuddleVoiceClips({ teamId, gameId }: { teamId: string; gameId: string | null }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const local = useLocalClips();
  const demo = isDemoMode();
  const canList = !demo && !!user?.id && !!gameId && !!teamId && teamId !== 'no-team';
  const { data: saved = [] } = useQuery({
    queryKey: ['huddle_voice', teamId, gameId],
    queryFn: () => listVoiceClips(teamId, gameId!),
    enabled: canList,
  });

  // Clips that were waiting (a reload, no signal) are sent when this opens and when the signal returns.
  const userId = user?.id ?? null;
  useEffect(() => {
    if (!userId || demo) return;
    const retry = () => { void retryWaitingClips(userId).then((r) => { if (r.sent > 0) void queryClient.invalidateQueries({ queryKey: ['huddle_voice'] }); }); };
    retry();
    window.addEventListener('online', retry);
    return () => window.removeEventListener('online', retry);
  }, [userId, demo, queryClient]);

  // A clip that just reached the server: refresh the saved list.
  const savedLocally = local.filter((c) => c.state === 'saved').length;
  useEffect(() => {
    if (savedLocally > 0) void queryClient.invalidateQueries({ queryKey: ['huddle_voice', teamId, gameId] });
  }, [savedLocally, teamId, gameId, queryClient]);

  const lines: ClipLine[] = useMemo(() => {
    const out = new Map<string, ClipLine>();
    for (const s of saved) {
      out.set(s.id, {
        id: s.id, title: (s.caption ?? 'Huddle voice').replace(/^Huddle voice:\s*/i, ''), startedIso: s.captured_at,
        lengthMs: s.duration_seconds != null ? Number(s.duration_seconds) * 1000 : null, state: 'saved', localUrl: null, fileUrl: s.file_url,
        mine: s.uploaded_by === user?.id,
      });
    }
    for (const c of local) {
      // Only what this account recorded: a clip another account recorded on this page is not shown or played.
      if (c.meta.gameId !== gameId || c.owner !== (user?.id ?? null)) continue;
      const base = out.get(c.meta.id);
      out.set(c.meta.id, {
        id: c.meta.id, title: `play ${c.meta.playNo}${c.meta.playName ? `, ${c.meta.playName}` : ''}`, startedIso: c.meta.startedIso,
        lengthMs: c.meta.durationMs, state: base ? 'saved' : c.state, note: base ? undefined : c.note, localUrl: c.url,
        fileUrl: base?.fileUrl ?? (c.state === 'saved' ? voiceFileUrl(c.meta) : null), mine: true,
      });
    }
    return [...out.values()].sort((a, b) => (a.startedIso ?? '').localeCompare(b.startedIso ?? ''));
  }, [saved, local, gameId, user?.id]);

  const [playing, setPlaying] = useState<{ id: string; url: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  // Another account on this page: stop what was playing and let go of the clips the earlier account recorded here
  // (also one that was still being recorded when the account changed: it stays queued on the phone for its owner).
  useEffect(() => { setPlaying(null); }, [userId]);
  useEffect(() => { forgetClipsOfOthers(userId); }, [userId, local]);

  const listen = async (line: ClipLine) => {
    setError(null);
    if (playing?.id === line.id) { setPlaying(null); return; }
    if (line.localUrl) { setPlaying({ id: line.id, url: line.localUrl }); return; }
    if (!line.fileUrl) return;
    try { setPlaying({ id: line.id, url: await signedVoiceUrl(line.fileUrl) }); }
    catch (err) { setError((err as Error).message); }
  };

  const remove = async (line: ClipLine) => {
    if (!window.confirm('Delete this voice clip? It cannot be brought back.')) return;
    setError(null);
    try {
      if (playing?.id === line.id) setPlaying(null);
      await browserVoiceStore.remove(line.id).catch(() => {});
      if (line.fileUrl) await deleteVoiceClip({ id: line.id, file_url: line.fileUrl });
      forgetLocalClip(line.id);
      void queryClient.invalidateQueries({ queryKey: ['huddle_voice', teamId, gameId] });
    } catch (err) { setError((err as Error).message); }
  };

  return (
    <Card data-testid="voice-clips">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-base"><Mic className="h-4 w-4" aria-hidden /> Voice clips{lines.length > 0 ? ` (${lines.length})` : ''}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-2">
        {lines.length === 0 ? (
          <p className="text-sm text-muted-foreground">No voice clips for this game yet. Tap Record my voice under the board.</p>
        ) : (
          <ol className="divide-y rounded-md border text-sm" data-testid="voice-clip-list">
            {lines.map((line) => (
              <li key={line.id} className="space-y-1 px-3 py-2" data-testid="voice-clip" data-state={line.state}>
                <div className="flex items-center gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium first-letter:uppercase">{line.title}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {line.startedIso ? new Date(line.startedIso).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', second: '2-digit' }) : ''}
                      {line.lengthMs != null ? ` · ${formatClipLength(line.lengthMs)}` : ''} · {STATE_LABEL[line.state]}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    className="min-h-11 min-w-11 gap-1 px-2 text-xs"
                    onClick={() => { void listen(line); }}
                    disabled={!line.localUrl && !line.fileUrl}
                    aria-label={`${playing?.id === line.id ? 'Close' : 'Listen to'} the clip of ${line.title}`}
                    data-testid="voice-clip-listen"
                  >
                    <PlayIcon className="h-4 w-4" aria-hidden /> {playing?.id === line.id ? 'Close' : 'Listen'}
                  </Button>
                  {line.mine && (
                    <Button
                      type="button"
                      variant="ghost"
                      className="min-h-11 min-w-11 px-2 text-destructive hover:text-destructive"
                      onClick={() => { void remove(line); }}
                      aria-label={`Delete the clip of ${line.title}`}
                      data-testid="voice-clip-delete"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden />
                    </Button>
                  )}
                </div>
                {line.note && <p className="text-xs text-muted-foreground" data-testid="voice-clip-note">{line.note}</p>}
                {playing?.id === line.id && (
                  <audio controls autoPlay src={playing.url} className="h-11 w-full" data-testid="voice-clip-audio" />
                )}
              </li>
            ))}
          </ol>
        )}
        {error && <p className="text-xs text-destructive" role="alert">{error}</p>}
        <p className="text-xs text-muted-foreground">
          {demo
            ? 'Demo mode: clips stay on this page and are never sent or stored.'
            : 'Only signed-in members of your team can open these clips, through links that expire after ten minutes.'}{' '}
          <Link to="/privacy" className="underline">Privacy</Link>
        </p>
      </CardContent>
    </Card>
  );
}
