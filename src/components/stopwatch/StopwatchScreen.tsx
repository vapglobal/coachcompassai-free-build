import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera, CameraOff, Circle, Flag, Link2, MapPin, Mic, MicOff, Play, RotateCcw, Square, Timer, Trash2, Unlink2, Users, Video, X,
} from 'lucide-react';
import { toast } from 'sonner';
import { MultiPick } from '@/components/calendar/MultiPick';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { CameraNotice } from '@/components/stopwatch/CameraNotice';
import { SearchPick } from '@/components/stopwatch/SearchPick';
import { acknowledgeCameraNotice, needsCameraNotice } from '@/lib/stopwatchNotice';
import { useStopwatchCamera, type RecordedClip } from '@/components/stopwatch/useStopwatchCamera';
import { useAuth } from '@/contexts/AuthContext';
import { useCurrentTeam } from '@/hooks/useTeams';
import { useTeamBenchmarks } from '@/hooks/usePlayerBenchmarks';
import type { BenchmarkTest } from '@/data/benchmarkLibrary';
import { customTestFrom, filterAndSortTests, loadCustomTests, parseRound, saveCustomTest, toRecorderTest, type RecorderTest } from '@/lib/benchmarkRecorder';
import { DEMO_OWNER_ID, isDemoMode } from '@/lib/demoTeam';
import {
  MAX_LANES, attachClip, buildClipRow, buildStopwatchRows, clipFileName, clipLabel, countFor, editResult, elapsedMs, formatClock,
  initState, isRunning, lanePlayers, lap, loadPrefs, msToSeconds, newestFirst, removeResult, resultsToRounds, savePrefs, selectPlayer,
  setMode, setQueue, start, stop, stopLane, toGeoTag, undo,
  type ClipInfo, type GeoTag, type Orientation, type SaveContext, type SwPrefs, type SwResult, type SwState, type Tick,
} from '@/lib/stopwatch';
import { overlayDate, stopwatchCameraEnabled, uploadClip } from '@/lib/stopwatchMedia';
import { addDemoRows, enqueueClip, enqueueRows, flushClips, flushRows, pendingBatches, pendingClips } from '@/lib/stopwatchQueue';
import { cn } from '@/lib/utils';

export interface StopwatchPlayer { id: string; name: string; last_name?: string | null; jersey_number?: number | string | null }

interface Props {
  players: StopwatchPlayer[];
  tests: BenchmarkTest[];
  initialPlayerIds?: string[];
  initialTestKey?: string;
  onClose: () => void;
  /** Opened from the benchmark recorder: times go back into its round boxes and the recorder saves them. */
  onHandBack?: (rounds: Record<string, string[]>, test: RecorderTest) => void;
}

interface HeldClip { info: ClipInfo; blob: Blob; playerIds: string[]; url: string }

const fullName = (p: StopwatchPlayer | undefined) => (p ? `${p.name} ${p.last_name ?? ''}`.trim() : '');
const shortName = (p: StopwatchPlayer | undefined) => (p ? `${p.name}${p.last_name ? ` ${p.last_name.charAt(0)}.` : ''}` : '');
const jersey = (p: StopwatchPlayer | undefined) => (p && p.jersey_number != null && p.jersey_number !== '' ? `#${p.jersey_number}` : undefined);
const newId = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`);
const DRAFT_KEY = 'coachcompass:stopwatch-draft';

function useOrientation(): Orientation {
  const read = (): Orientation => (typeof window !== 'undefined' && window.matchMedia?.('(orientation: landscape)').matches ? 'landscape' : 'portrait');
  const [o, setO] = useState<Orientation>(read);
  useEffect(() => {
    const on = () => setO(read());
    window.addEventListener('resize', on);
    window.addEventListener('orientationchange', on);
    return () => { window.removeEventListener('resize', on); window.removeEventListener('orientationchange', on); };
  }, []);
  return o;
}

/** Re-renders every animation frame while the clock runs. The time itself always comes from performance.now(). */
function useFrameClock(active: boolean): number {
  const [now, setNow] = useState(() => performance.now());
  useEffect(() => {
    if (!active) return;
    let raf = 0;
    const loop = () => { setNow(performance.now()); raf = requestAnimationFrame(loop); };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [active]);
  return now;
}

/** Keeps the screen on while timing or filming, where the device allows it. Silently does nothing elsewhere. */
function useScreenAwake(active: boolean) {
  useEffect(() => {
    const wl = (navigator as Navigator & { wakeLock?: { request: (type: 'screen') => Promise<{ release: () => Promise<void> }> } }).wakeLock;
    if (!active || !wl) return;
    let lock: { release: () => Promise<void> } | null = null;
    let gone = false;
    const ask = async () => {
      try { lock = await wl.request('screen'); if (gone) void lock.release().catch(() => {}); } catch { /* not allowed right now */ }
    };
    void ask();
    const onVisible = () => { if (document.visibilityState === 'visible') void ask(); };
    document.addEventListener('visibilitychange', onVisible);
    return () => { gone = true; document.removeEventListener('visibilitychange', onVisible); void lock?.release().catch(() => {}); };
  }, [active]);
}

function readLocation(): Promise<GeoTag | null> {
  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) { resolve(null); return; }
    navigator.geolocation.getCurrentPosition(
      (p) => resolve(toGeoTag(p.coords.latitude, p.coords.longitude)),
      () => resolve(null),
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 5 * 60 * 1000 },
    );
  });
}

const pill = 'inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-3 text-sm font-semibold backdrop-blur transition-colors';
const pillOff = 'border-white/25 bg-black/45 text-white';
const pillOn = 'border-emerald-300 bg-emerald-400 text-black';

/**
 * Full-screen sideline stopwatch with an optional camera behind it. One thumb: Start, Stop, Lap. Stop gives
 * the time to the player who is up and moves to the next; lane mode starts up to four runners at once.
 */
export function StopwatchScreen({ players, tests, initialPlayerIds, initialTestKey, onClose, onHandBack }: Props) {
  const { user } = useAuth();
  const { currentTeam } = useCurrentTeam();
  const { save } = useTeamBenchmarks();
  const teamId = currentTeam?.id ?? null;
  const demo = isDemoMode();
  const owner = user?.id ?? (demo ? DEMO_OWNER_ID : null);
  const orientation = useOrientation();

  // ------------------------------------------------------------ tests (timed ones: the stopwatch measures seconds)
  const [custom, setCustom] = useState<RecorderTest[]>(() => loadCustomTests(teamId));
  useEffect(() => setCustom(loadCustomTests(teamId)), [teamId]);
  const timedTests = useMemo(
    () => filterAndSortTests([...custom, ...tests.map(toRecorderTest)].filter((t) => t.unit === 's'), '', 'core'),
    [custom, tests],
  );
  const [testKey, setTestKey] = useState<string>(initialTestKey ?? '');
  const test = timedTests.find((t) => t.key === testKey) ?? timedTests[0] ?? null;

  // ------------------------------------------------------------ stopwatch state
  const [sw, setSwState] = useState<SwState>(() => initState(initialPlayerIds && initialPlayerIds.length > 0 ? initialPlayerIds : players.map((p) => p.id)));
  const swRef = useRef(sw);
  const setSw = useCallback((next: SwState | ((prev: SwState) => SwState)) => {
    const value = typeof next === 'function' ? next(swRef.current) : next;
    swRef.current = value;
    setSwState(value);
  }, []);
  const running = isRunning(sw);
  const now = useFrameClock(running);
  const tick = useCallback((): Tick => ({ now: performance.now(), iso: new Date().toISOString(), orientation, newId }), [orientation]);
  const byId = useMemo(() => new Map(players.map((p) => [p.id, p])), [players]);

  // The roster can arrive after the screen opens: fill an empty queue once it does.
  useEffect(() => {
    if (swRef.current.queue.length === 0 && players.length > 0 && !(initialPlayerIds && initialPlayerIds.length > 0)) setSw((s) => setQueue(s, players.map((p) => p.id)));
  }, [players, initialPlayerIds, setSw]);

  // Unsaved times survive a reload or a crash (clips do not: they are large and are queued only once saved).
  const restored = useRef(false);
  useEffect(() => {
    if (restored.current || onHandBack || !teamId) return;
    restored.current = true;
    try {
      const draft = JSON.parse(localStorage.getItem(DRAFT_KEY) ?? 'null') as { teamId: string; testKey: string; results: SwResult[] } | null;
      if (draft && draft.teamId === teamId && Array.isArray(draft.results) && draft.results.length > 0 && swRef.current.results.length === 0) {
        setSw((s) => ({ ...s, results: draft.results.map((r) => ({ ...r, clipId: null })) }));
        if (draft.testKey) setTestKey(draft.testKey);
        toast.info(`Brought back ${draft.results.length} unsaved time${draft.results.length === 1 ? '' : 's'}`);
      }
    } catch { /* no draft */ }
  }, [teamId, onHandBack, setSw]);
  useEffect(() => {
    if (onHandBack || !teamId || !restored.current) return;
    try {
      if (sw.results.length === 0) localStorage.removeItem(DRAFT_KEY);
      else localStorage.setItem(DRAFT_KEY, JSON.stringify({ teamId, testKey: test?.key ?? '', results: sw.results }));
    } catch { /* storage blocked */ }
  }, [sw.results, teamId, test?.key, onHandBack]);

  // ------------------------------------------------------------ preferences, location
  const [prefs, setPrefsState] = useState<SwPrefs>(loadPrefs);
  const setPrefs = (patch: Partial<SwPrefs>) => setPrefsState((p) => { const next = { ...p, ...patch }; savePrefs(next); return next; });
  const [geo, setGeo] = useState<GeoTag | null>(null);
  useEffect(() => { if (prefs.tagLocation) void readLocation().then(setGeo); /* remembered choice: no new question beyond the device's own */ }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const toggleLocation = async () => {
    if (prefs.tagLocation) { setPrefs({ tagLocation: false }); setGeo(null); return; }
    setPrefs({ tagLocation: true });
    const tag = await readLocation();
    setGeo(tag);
    if (tag) toast.success('Location on: results are tagged to the nearest kilometer or so');
    else toast.message('Location is not available. Results still save without it.');
  };

  // ------------------------------------------------------------ camera
  const currentPlayer = sw.currentId ? byId.get(sw.currentId) : undefined;
  const cam = useStopwatchCamera(() => {
    const s = swRef.current;
    const who = s.mode === 'lane' && s.lanes.length > 0 ? s.lanes.map((l) => clipLabel(byId.get(l.playerId))).join(' ') : clipLabel(s.currentId ? byId.get(s.currentId) : undefined);
    return { clock: formatClock(elapsedMs(s, performance.now())), who, test: test?.name ?? '', date: overlayDate(new Date().toISOString()) };
  });
  const [clips, setClips] = useState<Record<string, HeldClip>>({});
  const clipsRef = useRef(clips);
  clipsRef.current = clips;
  const recFrom = useRef(0);
  const recPlayer = useRef<string | null>(null);
  useEffect(() => () => { Object.values(clipsRef.current).forEach((c) => URL.revokeObjectURL(c.url)); }, []);
  useEffect(() => { if (cam.muted !== prefs.muted) cam.setMuted(prefs.muted); }, [prefs.muted, cam]);
  useScreenAwake(running || cam.recording);

  const cameraAllowed = stopwatchCameraEnabled();
  const [notice, setNotice] = useState(false);
  const turnCameraOn = async () => {
    const ok = await cam.enable();
    setPrefs({ camera: ok });
    if (!ok) toast.message(cam.support.preview ? 'Camera not allowed. The stopwatch works without it.' : 'This device has no camera the app can use. The stopwatch works without it.');
    else if (!cam.support.record) toast.message('This device can show the camera but cannot record. Times still save.');
  };
  const toggleCamera = async () => {
    if (!cameraAllowed) return;
    if (cam.status === 'live' || cam.status === 'starting') { cam.disable(); setPrefs({ camera: false }); return; }
    // First time only: a short, friendly note. Acknowledged once per person, never in demo mode.
    if (needsCameraNotice(user)) { setNotice(true); return; }
    await turnCameraOn();
  };
  const acceptNotice = async () => {
    setNotice(false);
    if (user) void acknowledgeCameraNotice(user.id);
    await turnCameraOn();
  };

  const beginRecording = () => {
    if (cam.status !== 'live' || cam.recording) return;
    recFrom.current = swRef.current.results.length;
    recPlayer.current = swRef.current.currentId;
    if (!cam.startRecording()) toast.message('Recording is not available on this device. Times still save.');
  };

  const finishRecording = async () => {
    const clip: RecordedClip | null = await cam.stopRecording();
    if (!clip || !test) return;
    const id = newId();
    const made = swRef.current.results.slice(recFrom.current);
    const playerIds = made.length > 0 ? [...new Set(made.map((r) => r.playerId))] : recPlayer.current ? [recPlayer.current] : [];
    const info: ClipInfo = {
      id, fileName: clipFileName(test, clip.startedIso, clip.mime, id), mime: clip.mime, bytes: clip.blob.size, durationMs: clip.durationMs,
      startedIso: clip.startedIso, width: clip.width, height: clip.height, burnedIn: clip.burnedIn, orientation, audio: clip.audio,
    };
    setClips((prev) => ({ ...prev, [id]: { info, blob: clip.blob, playerIds, url: URL.createObjectURL(clip.blob) } }));
    if (made.length > 0) setSw((s) => attachClip(s, made.map((r) => r.id), id));
    toast.success(`Clip kept (${Math.round(clip.durationMs / 100) / 10} s${clip.burnedIn ? ', clock on the video' : ''})`);
  };

  // ------------------------------------------------------------ actions
  const linked = prefs.linkRecording && cam.status === 'live' && cam.support.record;
  const onStart = () => {
    if (!test) { toast.error('Pick a test first'); return; }
    if (swRef.current.queue.length === 0) { toast.error('Pick at least one player'); return; }
    if (linked && !cam.recording) beginRecording();
    setSw((s) => start(s, tick()));
  };
  const afterStop = (next: SwState) => { if (!isRunning(next) && linked && cam.recording) void finishRecording(); };
  const onStop = () => { const next = stop(swRef.current, tick()); setSw(next); afterStop(next); };
  const onLaneStop = (i: number) => { const next = stopLane(swRef.current, i, tick()); setSw(next); afterStop(next); };
  const onLap = () => setSw((s) => lap(s, tick()));
  const onUndo = () => setSw((s) => undo(s));

  const chooseTest = (key: string) => { if (running) return; setTestKey(key); };
  const addOwnTest = (name: string) => {
    const t = customTestFrom(name, 's');
    if (!t) { toast.error('Give the test a name'); return; }
    setCustom(saveCustomTest(teamId, t));
    setTestKey(t.key);
    toast.success(`Added "${t.name}"`);
  };

  // ------------------------------------------------------------ waiting to send
  const [waiting, setWaiting] = useState({ rows: 0, clips: 0 });
  const [progress, setProgress] = useState<number | null>(null);
  const flushing = useRef(false);
  const refreshWaiting = useCallback(async () => {
    if (!owner || demo) { setWaiting({ rows: 0, clips: 0 }); return; }
    const rows = pendingBatches(owner).reduce((n, b) => n + b.rows.length, 0);
    let clipCount = 0;
    try { clipCount = (await pendingClips(owner)).length; } catch { /* no local database on this device */ }
    setWaiting({ rows, clips: clipCount });
  }, [owner, demo]);

  const flush = useCallback(async (announce = false) => {
    if (!owner || !teamId || demo || flushing.current) return;
    flushing.current = true;
    try {
      const r = await flushRows(owner, teamId, (rows) => save.mutateAsync(rows));
      let c = { sent: 0, left: 0 };
      try {
        if (cameraAllowed) c = await flushClips(owner, (clip, onProgress) => uploadClip(clip.blob, clip.row, owner, onProgress), (_id, pct) => setProgress(pct));
      } catch { /* no local database on this device */ }
      setProgress(null);
      if (r.sent + c.sent > 0) toast.success(`Sent ${r.sent} result${r.sent === 1 ? '' : 's'}${c.sent > 0 ? ` and ${c.sent} clip${c.sent === 1 ? '' : 's'}` : ''}`);
      else if (announce && r.left + c.left > 0) toast.message('Still no connection. Everything is kept on this phone.');
    } finally {
      flushing.current = false;
      void refreshWaiting();
    }
  }, [owner, teamId, demo, save, refreshWaiting]);

  useEffect(() => {
    void refreshWaiting().then(() => flush());
    const onOnline = () => void flush();
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [teamId, owner]); // eslint-disable-line react-hooks/exhaustive-deps

  // ------------------------------------------------------------ save
  const validCount = sw.results.filter((r) => parseRound(r.text) !== null).length;
  const [saving, setSaving] = useState(false);

  const onSave = async () => {
    if (!test) return;
    if (running) { toast.error('Stop the clock first'); return; }
    if (cam.recording) await finishRecording();
    const state = swRef.current;
    const held = clipsRef.current;
    if (validCount === 0 && Object.keys(held).length === 0) { toast.error('Time someone first'); return; }
    setSaving(true);
    const ctx: SaveContext = {
      teamId, recordedBy: user?.id ?? null, geo: prefs.tagLocation ? geo : null,
      clips: Object.fromEntries(Object.entries(held).map(([id, c]) => [id, { fileName: c.info.fileName, durationMs: c.info.durationMs, burnedIn: c.info.burnedIn }])),
    };
    try {
      // ---- times
      if (onHandBack) {
        onHandBack(resultsToRounds(state.results), test);
      } else if (validCount > 0) {
        const rows = buildStopwatchRows(test, state.results, ctx);
        if (demo) {
          addDemoRows(rows);
          await save.mutateAsync(rows);
          toast.success(`Demo: ${rows.length} result${rows.length === 1 ? '' : 's'} kept on this device only`);
        } else if (!owner || !teamId) {
          throw new Error('Sign in and pick a team first');
        } else {
          let sent = false;
          if (typeof navigator === 'undefined' || navigator.onLine !== false) {
            try { await save.mutateAsync(rows); sent = true; } catch { sent = false; }
          }
          if (sent) toast.success(`Saved ${rows.length} result${rows.length === 1 ? '' : 's'} for ${test.name}`);
          else if (enqueueRows(owner, teamId, rows, newId())) toast.message('No connection: results are kept on this phone and will send on their own.');
          else throw new Error('This phone could not store the results. Keep this screen open and try again.');
        }
      }
      // ---- clips (children on video: team only, never public, never from demo mode)
      const clipList = Object.values(held);
      if (clipList.length > 0 && cameraAllowed) {
        if (demo) {
          toast.message('Demo mode: clips are not uploaded or kept.');
        } else if (owner && teamId) {
          let stored = 0;
          for (const c of clipList) {
            const results = state.results.filter((r) => r.clipId === c.info.id);
            const playerIds = results.length > 0 ? [...new Set(results.map((r) => r.playerId))] : c.playerIds;
            const row = buildClipRow(c.info, test, { playerIds, results, playerNames: playerIds.map((id) => fullName(byId.get(id))).filter(Boolean) }, ctx);
            if (await enqueueClip({ id: c.info.id, owner, teamId, blob: c.blob, row, createdAt: Date.now() })) stored += 1;
          }
          if (stored < clipList.length) toast.error('Some clips could not be stored on this phone. They need a connection: stay on this screen and tap Send now.');
          else toast.message(`${stored} clip${stored === 1 ? '' : 's'} uploading in the background`);
        }
        clipList.forEach((c) => URL.revokeObjectURL(c.url));
        setClips({});
      }
      setSw((s) => ({ ...initState(s.queue, s.mode), currentId: s.currentId }));
      if (onHandBack) { void flush(); onClose(); return; }
      void flush();
    } catch (err) {
      toast.error((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const close = () => {
    if (running || cam.recording) { toast.error('Stop the clock first'); return; }
    if (sw.results.length > 0 && onHandBack && !window.confirm('Leave without using these times?')) return;
    onClose();
  };

  // ------------------------------------------------------------ view
  const elapsed = elapsedMs(sw, now);
  const lastResult = sw.results[sw.results.length - 1];
  const laneList = running ? sw.lanes : sw.mode === 'lane' ? lanePlayers(sw).map((playerId) => ({ playerId, resultId: null as string | null })) : [];
  const playerOptions = players.map((p) => ({ value: p.id, label: fullName(p), hint: jersey(p) }));
  const roundOf = (r: SwResult) => sw.results.filter((x) => x.playerId === r.playerId && parseRound(x.text) !== null).findIndex((x) => x.id === r.id) + 1;
  const showVideo = cam.status === 'live' || cam.status === 'starting';

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col overflow-hidden bg-neutral-950 text-white landscape:flex-row"
      style={{ paddingTop: 'env(safe-area-inset-top)', paddingBottom: 'env(safe-area-inset-bottom)', paddingLeft: 'env(safe-area-inset-left)', paddingRight: 'env(safe-area-inset-right)' }}
      role="dialog" aria-label={cameraAllowed ? 'Stopwatch and camera' : 'Stopwatch'} data-testid="stopwatch-screen" data-orientation={orientation}
    >
      {showVideo && (
        <>
          <video ref={cam.attach} className="pointer-events-none absolute inset-0 h-full w-full object-cover" autoPlay muted playsInline data-testid="sw-video" />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/55 via-black/10 to-black/70" />
        </>
      )}

      {notice && cameraAllowed && <CameraNotice onDone={() => void acceptNotice()} onCancel={() => setNotice(false)} />}

      {/* ---------------- setup, queue, results (left column in landscape) ---------------- */}
      <div className="contents landscape:relative landscape:flex landscape:min-h-0 landscape:w-1/2 landscape:flex-col">
        <div className="relative order-1 shrink-0 space-y-2 p-2 landscape:order-none">
          <div className="flex items-center gap-2">
            <button type="button" aria-label="Close stopwatch" className={cn(pill, pillOff, 'w-11 justify-center px-0')} onClick={close} data-testid="sw-close">
              <X className="h-5 w-5" />
            </button>
            <SearchPick
              label="Test" testId="sw-test" className="flex-1" placeholder="Pick a timed test" icon={<Timer className="h-4 w-4 shrink-0" />}
              value={test?.key ?? null} onChange={chooseTest}
              options={timedTests.map((t) => ({ value: t.key, label: t.name, hint: t.custom ? 'mine' : t.category }))}
              onAdd={addOwnTest} addLabel="Add my own timed test"
            />
            <Popover>
              <PopoverTrigger asChild>
                <button type="button" className={cn(pill, pillOff)} aria-label="Pick players" data-testid="sw-players">
                  <Users className="h-4 w-4" /> {sw.queue.length}
                </button>
              </PopoverTrigger>
              <PopoverContent className="w-[min(22rem,calc(100vw-1.5rem))]" align="end">
                <MultiPick
                  label="Players in the queue" placeholder="Pick players" testId="sw-players-pick" emptyText="No player matches."
                  options={playerOptions} value={sw.queue}
                  onChange={(ids) => setSw((s) => setQueue(s, players.map((p) => p.id).filter((id) => ids.includes(id))))}
                />
              </PopoverContent>
            </Popover>
          </div>
          <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Stopwatch options">
            {cameraAllowed && (
              <button type="button" className={cn(pill, showVideo ? pillOn : pillOff)} aria-pressed={showVideo} onClick={toggleCamera} data-testid="sw-camera">
                {showVideo ? <Camera className="h-4 w-4" /> : <CameraOff className="h-4 w-4" />} Camera
              </button>
            )}
            <button type="button" className={cn(pill, sw.mode === 'lane' ? pillOn : pillOff)} aria-pressed={sw.mode === 'lane'} disabled={running}
              onClick={() => setSw((s) => setMode(s, s.mode === 'lane' ? 'queue' : 'lane'))} data-testid="sw-lanes">
              <Flag className="h-4 w-4" /> Lanes
            </button>
            {showVideo && (
              <>
                <button type="button" className={cn(pill, prefs.linkRecording ? pillOn : pillOff)} aria-pressed={prefs.linkRecording} onClick={() => setPrefs({ linkRecording: !prefs.linkRecording })} data-testid="sw-link"
                  title="When on, Start also starts filming and Stop ends the clip">
                  {prefs.linkRecording ? <Link2 className="h-4 w-4" /> : <Unlink2 className="h-4 w-4" />} {prefs.linkRecording ? 'Film with clock' : 'Film separately'}
                </button>
                <button type="button" className={cn(pill, prefs.muted ? 'border-red-300 bg-red-500 text-white' : pillOff)} aria-pressed={prefs.muted} onClick={() => setPrefs({ muted: !prefs.muted })} data-testid="sw-mute">
                  {prefs.muted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />} {prefs.muted ? 'Sound off' : cam.hasAudio ? 'Sound on' : 'No microphone'}
                </button>
              </>
            )}
            <button type="button" className={cn(pill, prefs.tagLocation ? pillOn : pillOff)} aria-pressed={prefs.tagLocation} onClick={toggleLocation} data-testid="sw-location">
              <MapPin className="h-4 w-4" /> Tag location
            </button>
          </div>
        </div>

        <div className="relative order-3 shrink-0 px-2 landscape:order-none">
          <div className="flex gap-2 overflow-x-auto pb-2" role="list" aria-label="Player queue" data-testid="sw-queue">
            {sw.queue.map((id) => {
              const p = byId.get(id);
              const active = sw.mode === 'lane' ? laneList.some((l) => l.playerId === id) : sw.currentId === id;
              const n = countFor(sw, id);
              return (
                <button key={id} type="button" role="listitem" aria-pressed={active} aria-label={`${fullName(p)}${active ? ', up now' : ''}`}
                  className={cn(pill, active ? 'border-amber-300 bg-amber-400 text-black' : pillOff)} onClick={() => setSw((s) => selectPlayer(s, id))} data-testid={`sw-chip-${id}`}>
                  {jersey(p) && <span className="tabular-nums opacity-80">{jersey(p)}</span>} {shortName(p)}
                  {n > 0 && <span className="rounded-full bg-black/30 px-1.5 text-xs tabular-nums">{n}</span>}
                </button>
              );
            })}
            {sw.queue.length === 0 && <p className="py-2 text-sm text-white/80">Pick players with the people button above.</p>}
          </div>
        </div>

        <div className="relative order-4 flex min-h-0 flex-1 flex-col px-2 pb-2 landscape:order-none">
          <div className="flex shrink-0 items-center justify-between gap-2 pb-1">
            <p className="text-sm font-semibold text-white/90" data-testid="sw-results-count">{sw.results.length === 0 ? 'No times yet' : `${sw.results.length} time${sw.results.length === 1 ? '' : 's'}, newest first`}</p>
            <button type="button" className="inline-flex min-h-12 items-center rounded-lg bg-white px-4 text-base font-black text-black disabled:opacity-40" disabled={saving || running || (validCount === 0 && Object.keys(clips).length === 0)} onClick={onSave} data-testid="sw-save">
              {onHandBack ? `Use ${validCount} time${validCount === 1 ? '' : 's'}` : `Save ${validCount} result${validCount === 1 ? '' : 's'}`}
            </button>
          </div>
          {(waiting.rows > 0 || waiting.clips > 0 || progress !== null) && (
            <div className="mb-1 flex shrink-0 items-center justify-between gap-2 rounded-lg border border-amber-300/60 bg-amber-400/15 px-3 py-1 text-sm" data-testid="sw-waiting">
              <span>{progress !== null ? `Uploading clip ${progress}%` : `Waiting to send: ${waiting.rows} result${waiting.rows === 1 ? '' : 's'}, ${waiting.clips} clip${waiting.clips === 1 ? '' : 's'}`}</span>
              <button type="button" className="min-h-11 rounded-md px-3 font-bold underline" onClick={() => void flush(true)} data-testid="sw-retry">Send now</button>
            </div>
          )}
          <ul className="min-h-0 flex-1 space-y-1.5 overflow-y-auto" data-testid="sw-results">
            {newestFirst(sw.results).map((r) => (
              <li key={r.id} className="flex items-center gap-2 rounded-lg border border-white/15 bg-black/55 p-1.5 backdrop-blur" data-testid={`sw-result-${r.playerId}`}>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold">{fullName(byId.get(r.playerId)) || 'Player'}</p>
                  <p className="truncate text-xs text-white/70">
                    {parseRound(r.text) !== null ? `Round ${roundOf(r)}` : 'Not a number: will be skipped'}{r.lane ? ` · lane ${r.lane}` : ''}{r.clipId ? ' · clip' : ''}
                  </p>
                </div>
                {r.clipId && <Video className="h-4 w-4 shrink-0 text-emerald-300" aria-label="Has a clip" />}
                <input
                  inputMode="decimal" aria-label={`Time for ${fullName(byId.get(r.playerId))}`} value={r.text}
                  onChange={(e) => setSw((s) => editResult(s, r.id, e.target.value))}
                  className="h-11 w-24 rounded-md border border-white/30 bg-black/60 px-2 text-right text-base font-bold tabular-nums text-white"
                />
                <span className="w-3 text-xs text-white/70">s</span>
                <button type="button" aria-label={`Delete time for ${fullName(byId.get(r.playerId))}`} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-white/80" onClick={() => setSw((s) => removeResult(s, r.id))}>
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* ---------------- clock and thumb controls (right column in landscape) ---------------- */}
      <div className="contents landscape:relative landscape:flex landscape:min-h-0 landscape:w-1/2 landscape:flex-col landscape:justify-end">
        <div className="relative order-2 shrink-0 px-3 text-center landscape:order-none landscape:flex landscape:flex-1 landscape:flex-col landscape:justify-center">
          <div className="flex items-center justify-center gap-2">
            {cam.recording && <span className="inline-flex items-center gap-1 rounded-full bg-red-600 px-2 py-0.5 text-xs font-black" data-testid="sw-rec"><Circle className="h-2.5 w-2.5 fill-current" /> REC</span>}
            {sw.mode === 'queue' ? (
              <SearchPick label="Player being timed" testId="sw-current" value={sw.currentId} options={playerOptions} placeholder="Pick a player"
                className="max-w-[16rem] border-transparent bg-transparent text-lg" onChange={(id) => setSw((s) => selectPlayer(s, id))} />
            ) : (
              <p className="min-h-11 py-2 text-lg font-semibold">{running ? 'Heat running' : `Next heat: ${laneList.length} runner${laneList.length === 1 ? '' : 's'}`}</p>
            )}
          </div>
          <p className="font-mono text-[clamp(3.25rem,19vw,7rem)] font-black leading-none tabular-nums landscape:text-[clamp(2.75rem,9vw,7rem)]" aria-live="off" data-testid="sw-clock">
            {formatClock(elapsed)}
          </p>
          <p className="min-h-5 truncate text-sm text-white/80" data-testid="sw-last">
            {running && sw.laps.length > 0 ? `Lap ${sw.laps.length}: ${msToSeconds(sw.laps[sw.laps.length - 1]).toFixed(2)} s`
              : !running && lastResult ? `Last: ${shortName(byId.get(lastResult.playerId))} ${lastResult.text} s`
              : running && sw.mode === 'queue' ? `Timing ${shortName(currentPlayer)}` : ' '}
          </p>
        </div>

        {sw.mode === 'lane' && (
          <div className="relative order-5 grid shrink-0 grid-cols-2 gap-2 px-2 pb-2 landscape:order-none" data-testid="sw-lane-grid">
            {laneList.map((l, i) => {
              const res = l.resultId ? sw.results.find((r) => r.id === l.resultId) : undefined;
              const p = byId.get(l.playerId);
              return (
                <button key={l.playerId} type="button" disabled={!running || !!l.resultId} onClick={() => onLaneStop(i)} data-testid={`sw-lane-${i + 1}`}
                  aria-label={`Stop lane ${i + 1}, ${fullName(p)}`}
                  className={cn('flex min-h-16 flex-col items-center justify-center rounded-xl border-2 px-2 py-1 text-center font-black',
                    res ? 'border-emerald-300 bg-emerald-500/30' : running ? 'border-red-300 bg-red-600 active:bg-red-700' : 'border-white/25 bg-black/50 text-white/80')}>
                  <span className="max-w-full truncate text-sm">Lane {i + 1} · {jersey(p) ?? ''} {shortName(p)}</span>
                  <span className="text-xl tabular-nums">{res ? `${res.text} s` : running ? 'STOP' : 'ready'}</span>
                </button>
              );
            })}
            {laneList.length === 0 && <p className="col-span-2 py-2 text-center text-sm text-white/80">Pick players to fill up to {MAX_LANES} lanes.</p>}
          </div>
        )}

        <div className="relative order-6 flex shrink-0 items-center gap-2 p-2 landscape:order-none">
          <button type="button" aria-label="Undo last time" disabled={sw.results.length === 0} onClick={onUndo} data-testid="sw-undo"
            className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl border border-white/25 bg-black/55 text-xs font-bold backdrop-blur disabled:opacity-40">
            <RotateCcw className="h-5 w-5" /> Undo
          </button>
          {showVideo && cam.support.record && (
            <button type="button" aria-label={cam.recording ? 'Stop filming' : 'Start filming'} aria-pressed={cam.recording} data-testid="sw-record"
              onClick={() => (cam.recording ? void finishRecording() : beginRecording())}
              className={cn('flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl border text-xs font-bold backdrop-blur', cam.recording ? 'border-red-300 bg-red-600' : 'border-white/25 bg-black/55')}>
              {cam.recording ? <Square className="h-5 w-5 fill-current" /> : <Circle className="h-5 w-5 fill-red-500 text-red-500" />} {cam.recording ? 'End' : 'Film'}
            </button>
          )}
          <button type="button" onClick={running ? onStop : onStart} data-testid="sw-main" aria-label={running ? (sw.mode === 'lane' ? 'Stop all lanes' : 'Stop') : 'Start'}
            className={cn('flex h-24 min-w-0 flex-1 items-center justify-center gap-2 rounded-3xl text-3xl font-black shadow-lg active:scale-[0.98]', running ? 'bg-red-600 text-white' : 'bg-emerald-400 text-black')}>
            {running ? <Square className="h-7 w-7 fill-current" /> : <Play className="h-7 w-7 fill-current" />}
            {running ? (sw.mode === 'lane' ? 'Stop all' : 'Stop') : 'Start'}
          </button>
          <button type="button" aria-label="Lap" disabled={!running} onClick={onLap} data-testid="sw-lap"
            className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl border border-white/25 bg-black/55 text-xs font-bold backdrop-blur disabled:opacity-40">
            <Flag className="h-5 w-5" /> Lap
          </button>
        </div>
      </div>
    </div>
  );
}
