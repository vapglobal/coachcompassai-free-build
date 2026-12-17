// Pure logic for the sideline stopwatch: timing, the player queue, lane heats, undo, editing, and the
// metadata saved with every result and clip. No React, no network, no clock of its own: every action is
// handed the time, so the same code is exact in the app and in tests.
import { buildRoundRows, parseRound, type RecorderTest, type RoundRow } from '@/lib/benchmarkRecorder';

export type SwMode = 'queue' | 'lane';
export type Orientation = 'portrait' | 'landscape';
export const MAX_LANES = 4;

/** What an action needs from the outside world. `now` is performance.now(), never a counted interval. */
export interface Tick { now: number; iso: string; orientation: Orientation; newId: () => string }

export interface SwLane { playerId: string; resultId: string | null }

export interface SwResult {
  id: string;
  playerId: string;
  /** Elapsed milliseconds as measured. Kept even if the coach edits the text. */
  ms: number;
  /** Seconds as shown in the editable box. This is what gets saved. */
  text: string;
  /** ISO time the stop was pressed. */
  at: string;
  laps: number[];
  lane: number | null;
  heat: number;
  clipId: string | null;
  orientation: Orientation;
}

export interface SwState {
  mode: SwMode;
  queue: string[];
  currentId: string | null;
  /** performance.now() when Start was pressed; null while idle. */
  startedAt: number | null;
  lanes: SwLane[];
  laps: number[];
  /** Oldest first. Lists on screen show them newest first. */
  results: SwResult[];
  heat: number;
}

// ---------------------------------------------------------------- display
const two = (n: number) => String(n).padStart(2, '0');

/** Hundredths, truncated like a handheld stopwatch: 0:07.43, 1:02.05. */
export function formatClock(ms: number): string {
  const cs = Math.max(0, Math.floor(ms / 10));
  return `${Math.floor(cs / 6000)}:${two(Math.floor(cs / 100) % 60)}.${two(cs % 100)}`;
}

/** Seconds to two decimals, truncated the same way as the clock so the saved time is the time shown. */
export const msToSeconds = (ms: number): number => Math.max(0, Math.floor(ms / 10)) / 100;

export const elapsedMs = (state: SwState, now: number): number => (state.startedAt === null ? 0 : Math.max(0, now - state.startedAt));
export const isRunning = (state: SwState): boolean => state.startedAt !== null;

// ---------------------------------------------------------------- queue
export function initState(playerIds: string[], mode: SwMode = 'queue'): SwState {
  return { mode, queue: [...playerIds], currentId: playerIds[0] ?? null, startedAt: null, lanes: [], laps: [], results: [], heat: 0 };
}

/** Change who is in the queue at any moment. The current player stays current when still picked. */
export function setQueue(state: SwState, playerIds: string[]): SwState {
  if (isRunning(state) && state.mode === 'lane') return state;
  const currentId = state.currentId && playerIds.includes(state.currentId) ? state.currentId : playerIds[0] ?? null;
  return { ...state, queue: [...playerIds], currentId };
}

/** Tap a player to make them the one being timed. Works mid-run in queue mode: the time goes to whoever is selected at Stop. */
export function selectPlayer(state: SwState, playerId: string): SwState {
  if (isRunning(state) && state.mode === 'lane') return state;
  return { ...state, currentId: playerId, queue: state.queue.includes(playerId) ? state.queue : [...state.queue, playerId] };
}

export function setMode(state: SwState, mode: SwMode): SwState {
  return isRunning(state) ? state : { ...state, mode, lanes: [] };
}

function nextAfter(queue: string[], playerId: string | null, step = 1): string | null {
  if (queue.length === 0) return null;
  const i = playerId ? queue.indexOf(playerId) : -1;
  return queue[(i + step + queue.length) % queue.length];
}

/** The runners of the next heat: the current player and up to three after them, in queue order. */
export function lanePlayers(state: SwState, max: number = MAX_LANES): string[] {
  const start = Math.max(0, state.currentId ? state.queue.indexOf(state.currentId) : 0);
  return state.queue.slice(start, start + Math.max(1, Math.min(max, MAX_LANES)));
}

// ---------------------------------------------------------------- start / lap / stop
export function start(state: SwState, t: Tick): SwState {
  if (isRunning(state)) return state;
  if (state.mode === 'lane') {
    const runners = lanePlayers(state);
    if (runners.length === 0) return state;
    return { ...state, startedAt: t.now, laps: [], heat: state.heat + 1, lanes: runners.map((playerId) => ({ playerId, resultId: null })) };
  }
  return { ...state, startedAt: t.now, laps: [], heat: state.heat + 1, lanes: [] };
}

export function lap(state: SwState, t: Tick): SwState {
  return isRunning(state) ? { ...state, laps: [...state.laps, elapsedMs(state, t.now)] } : state;
}

function makeResult(state: SwState, playerId: string, lane: number | null, t: Tick): SwResult {
  const ms = elapsedMs(state, t.now);
  return { id: t.newId(), playerId, ms, text: msToSeconds(ms).toFixed(2), at: t.iso, laps: [...state.laps], lane, heat: state.heat, clipId: null, orientation: t.orientation };
}

/** Queue mode: Stop gives the time to the current player and moves on to the next one. Lane mode: stops every runner still going. */
export function stop(state: SwState, t: Tick): SwState {
  if (!isRunning(state)) return state;
  if (state.mode === 'lane') {
    let next = state;
    state.lanes.forEach((l, i) => { if (!l.resultId) next = stopLane(next, i, t); });
    return next;
  }
  if (!state.currentId) return { ...state, startedAt: null, laps: [] };
  const result = makeResult(state, state.currentId, null, t);
  return { ...state, startedAt: null, laps: [], results: [...state.results, result], currentId: nextAfter(state.queue, state.currentId) };
}

/** Lane mode: one runner crosses the line. When the last one stops, the heat ends and the queue moves past the whole heat. */
export function stopLane(state: SwState, laneIndex: number, t: Tick): SwState {
  const lane = state.lanes[laneIndex];
  if (!isRunning(state) || state.mode !== 'lane' || !lane || lane.resultId) return state;
  const result = makeResult(state, lane.playerId, laneIndex + 1, t);
  const lanes = state.lanes.map((l, i) => (i === laneIndex ? { ...l, resultId: result.id } : l));
  const results = [...state.results, result];
  if (lanes.some((l) => !l.resultId)) return { ...state, lanes, results };
  const last = lanes[lanes.length - 1].playerId;
  return { ...state, lanes, results, startedAt: null, laps: [], currentId: nextAfter(state.queue, last) };
}

// ---------------------------------------------------------------- undo / edit
/** Takes back the last time. Mid-heat the runner goes back to running; otherwise that player is up again. */
export function undo(state: SwState): SwState {
  const last = state.results[state.results.length - 1];
  if (!last) return state;
  const results = state.results.slice(0, -1);
  if (isRunning(state) && state.mode === 'lane') {
    return { ...state, results, lanes: state.lanes.map((l) => (l.resultId === last.id ? { ...l, resultId: null } : l)) };
  }
  return { ...state, results, lanes: [], currentId: state.queue.includes(last.playerId) ? last.playerId : state.currentId };
}

export function editResult(state: SwState, id: string, text: string): SwState {
  return { ...state, results: state.results.map((r) => (r.id === id ? { ...r, text } : r)) };
}

export function removeResult(state: SwState, id: string): SwState {
  return { ...state, results: state.results.filter((r) => r.id !== id), lanes: state.lanes.map((l) => (l.resultId === id ? { ...l, resultId: null } : l)).filter(() => isRunning(state)) };
}

export function attachClip(state: SwState, resultIds: string[], clipId: string): SwState {
  return { ...state, results: state.results.map((r) => (resultIds.includes(r.id) ? { ...r, clipId } : r)) };
}

export const newestFirst = <T,>(list: T[]): T[] => [...list].reverse();
export const countFor = (state: SwState, playerId: string): number => state.results.filter((r) => r.playerId === playerId).length;

// ---------------------------------------------------------------- rounds (what the benchmark recorder understands)
const validResults = (results: SwResult[]): SwResult[] => results.filter((r) => parseRound(r.text) !== null);

/** Times per player, in the order run, as the text the recorder's round boxes hold. */
export function resultsToRounds(results: SwResult[]): Record<string, string[]> {
  const rounds: Record<string, string[]> = {};
  for (const r of validResults(results)) (rounds[r.playerId] ??= []).push(r.text.trim().replace(',', '.'));
  return rounds;
}

/** Adds stopwatch times to round boxes that may already hold typed rounds; empty boxes are filled first. */
export function mergeRounds(existing: Record<string, string[]>, incoming: Record<string, string[]>): Record<string, string[]> {
  const next = { ...existing };
  for (const [pid, list] of Object.entries(incoming)) {
    const kept = (existing[pid] ?? []).filter((v) => v.trim() !== '');
    next[pid] = [...kept, ...list];
  }
  return next;
}

// ---------------------------------------------------------------- location
export interface GeoTag { lat: number; lng: number; precision_m: 1000 }

/**
 * Two decimals of a degree is about 1 km: enough to say which park, not which spot in it. Two, not three,
 * on purpose: the app stores count three or more decimals as precise location, and this is meant to be coarse.
 */
export const roundCoord = (v: number): number => Math.round(v * 100) / 100;
export const toGeoTag = (lat: number, lng: number): GeoTag | null =>
  (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat: roundCoord(lat), lng: roundCoord(lng), precision_m: 1000 } : null);

const PREFS_KEY = 'coachcompass:stopwatch-prefs';
export interface SwPrefs { tagLocation: boolean; linkRecording: boolean; camera: boolean; muted: boolean }
export const DEFAULT_PREFS: SwPrefs = { tagLocation: false, linkRecording: true, camera: false, muted: false };

export function loadPrefs(): SwPrefs {
  try { return { ...DEFAULT_PREFS, ...(JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}') as Partial<SwPrefs>) }; } catch { return DEFAULT_PREFS; }
}
export function savePrefs(prefs: SwPrefs): void {
  try { localStorage.setItem(PREFS_KEY, JSON.stringify(prefs)); } catch { /* storage blocked: the choice lasts this session */ }
}

// ---------------------------------------------------------------- metadata
export interface SaveContext {
  teamId: string | null;
  recordedBy: string | null;
  geo: GeoTag | null;
  /** Clip id to what is known about the clip, for the result that owns it. */
  clips?: Record<string, { fileName: string; durationMs: number; burnedIn: boolean }>;
}

export interface ResultMeta {
  v: 1;
  src: 'stopwatch';
  rid: string;
  at: string;
  test_key: string;
  test_name: string;
  round: number;
  of: number;
  player_id: string;
  team_id: string | null;
  recorded_by: string | null;
  orientation: Orientation;
  ms: number;
  laps_s: number[];
  lane: number | null;
  heat: number;
  clip: string | null;
  clip_file: string | null;
  clip_s: number | null;
  loc: GeoTag | null;
}

export function buildResultMeta(test: RecorderTest, r: SwResult, round: number, of: number, ctx: SaveContext): ResultMeta {
  const clip = r.clipId ? ctx.clips?.[r.clipId] : undefined;
  return {
    v: 1, src: 'stopwatch', rid: r.id, at: r.at, test_key: test.key, test_name: test.name, round, of,
    player_id: r.playerId, team_id: ctx.teamId, recorded_by: ctx.recordedBy, orientation: r.orientation,
    ms: Math.round(r.ms), laps_s: r.laps.map(msToSeconds), lane: r.lane, heat: r.heat,
    clip: r.clipId, clip_file: clip?.fileName ?? null, clip_s: clip ? Math.round(clip.durationMs / 100) / 10 : null, loc: ctx.geo,
  };
}

export const META_SEPARATOR = ' | ';

/**
 * Benchmark rows for the existing save path. Same rules as the benchmark recorder (one row per round,
 * best round saved last, a coach's own test keeps its name in the note); the note then carries the
 * stopwatch metadata as JSON after a separator, because the table has no metadata column yet.
 */
export function buildStopwatchRows(test: RecorderTest, results: SwResult[], ctx: SaveContext, now: number = Date.now()): RoundRow[] {
  const valid = validResults(results);
  const byPlayer = new Map<string, SwResult[]>();
  for (const r of valid) byPlayer.set(r.playerId, [...(byPlayer.get(r.playerId) ?? []), r]);
  const rows = buildRoundRows(test, resultsToRounds(valid), [...byPlayer.keys()], now);
  return rows.map((row) => {
    const mine = byPlayer.get(row.player_id) ?? [];
    const round = Number(/round (\d+) of/.exec(row.notes)?.[1] ?? 1);
    const source = mine[round - 1];
    if (!source) return row;
    return { ...row, notes: `${row.notes}${META_SEPARATOR}${JSON.stringify(buildResultMeta(test, source, round, mine.length, ctx))}` };
  });
}

/** Reads the metadata back out of a saved note (the player profile uses it). */
export function parseResultMeta(notes: string | null | undefined): ResultMeta | null {
  const i = notes ? notes.indexOf(`${META_SEPARATOR}{`) : -1;
  if (!notes || i < 0) return null;
  try {
    const meta = JSON.parse(notes.slice(i + META_SEPARATOR.length)) as ResultMeta;
    return meta && meta.src === 'stopwatch' ? meta : null;
  } catch { return null; }
}

export const humanNote = (notes: string | null | undefined): string => {
  const i = notes ? notes.indexOf(`${META_SEPARATOR}{`) : -1;
  return !notes ? '' : i < 0 ? notes : notes.slice(0, i);
};

// ---------------------------------------------------------------- test names
const CUSTOM = 'custom:';
const UNIT_TAIL = /_(s|yd|ft|in|reps|lb)$/;

/**
 * The name a coach reads for a test key. Library tests and this device's own tests have real names; a
 * coach's own test recorded on another device is named from its saved note, and failing that from its
 * key ("custom:20_yard_dash_s" reads "20 yard dash"), never the raw key.
 */
export function testDisplayName(testKey: string, known: Array<{ key: string; name: string }>, notes?: string | null): string {
  const hit = known.find((t) => t.key === testKey);
  if (hit) return hit.name;
  if (!testKey.startsWith(CUSTOM)) return testKey.replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());
  const fromNote = /^(.+?): round \d+ of \d+/.exec(humanNote(notes))?.[1];
  if (fromNote) return fromNote;
  const words = testKey.slice(CUSTOM.length).replace(UNIT_TAIL, '').replace(/_/g, ' ').trim();
  return words ? words.replace(/^./, (c) => c.toUpperCase()) : 'My own test';
}

// ---------------------------------------------------------------- clips
export interface ClipInfo {
  id: string;
  fileName: string;
  mime: string;
  bytes: number;
  durationMs: number;
  startedIso: string;
  width: number | null;
  height: number | null;
  burnedIn: boolean;
  orientation: Orientation;
  audio: boolean;
}

export interface ClipSubject { playerIds: string[]; results: SwResult[]; playerNames: string[] }

/** Team-only, never public: clips show children. The values allowed by the media table are team, coaches_only, public. */
export const CLIP_VISIBILITY = 'team' as const;
export const CLIP_SOURCE = 'stopwatch';
export const CLIP_CATEGORY = 'practice';

export function clipFileName(test: RecorderTest, startedIso: string, mime: string, id: string): string {
  const ext = mime.includes('mp4') ? 'mp4' : 'webm';
  const stamp = startedIso.replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const slug = test.key.replace(/^custom:/, '').replace(/[^a-z0-9]+/gi, '-').slice(0, 30);
  return `stopwatch-${slug}-${stamp}-${id.slice(0, 6)}.${ext}`;
}

/** The media row for a clip, minus the uploaded file's address. Everything fits columns that already exist. */
export function buildClipRow(clip: ClipInfo, test: RecorderTest, subject: ClipSubject, ctx: SaveContext) {
  const times = subject.results.map((r) => parseRound(r.text)).filter((v): v is number => v !== null);
  const who = subject.playerNames.join(', ');
  const meta = {
    v: 1, src: CLIP_SOURCE, clip: clip.id, at: clip.startedIso, test_key: test.key, test_name: test.name,
    player_ids: subject.playerIds, result_ids: subject.results.map((r) => r.id),
    times_s: times, rounds: subject.results.map((r) => ({ rid: r.id, player_id: r.playerId, lane: r.lane, heat: r.heat, at: r.at })),
    team_id: ctx.teamId, recorded_by: ctx.recordedBy, orientation: clip.orientation,
    clip_s: Math.round(clip.durationMs / 100) / 10, clock_burned_in: clip.burnedIn, audio: clip.audio, loc: ctx.geo,
  };
  return {
    team_id: ctx.teamId,
    file_name: clip.fileName,
    file_type: 'video',
    mime_type: clip.mime,
    file_size_bytes: clip.bytes,
    width: clip.width,
    height: clip.height,
    duration_seconds: Math.round(clip.durationMs / 10) / 100,
    source: CLIP_SOURCE,
    caption: `${test.name}${who ? `: ${who}` : ''}${times.length > 0 ? ` (${times.map((v) => `${v} ${test.unit}`).join(', ')})` : ''}`,
    description: JSON.stringify(meta),
    media_category: CLIP_CATEGORY,
    player_ids: subject.playerIds,
    ai_tags: ['stopwatch', 'benchmark', test.key],
    captured_at: clip.startedIso,
    visibility: CLIP_VISIBILITY,
  };
}
export type ClipRow = ReturnType<typeof buildClipRow>;

/** Initials or jersey number for the label burned into a clip: never a child's full name on the video itself. */
export function clipLabel(p: { name: string; last_name?: string | null; jersey_number?: number | string | null } | undefined): string {
  if (!p) return '';
  if (p.jersey_number != null && p.jersey_number !== '') return `#${p.jersey_number}`;
  return `${p.name.trim().charAt(0)}${(p.last_name ?? '').trim().charAt(0)}`.toUpperCase();
}

/**
 * Media that shows or is tagged to a player: stopwatch clips and anything with a player on it. These are
 * never offered for social sharing or link copying; saving to the coach's own device stays.
 */
export function isPlayerLinkedMedia(item: { source?: string | null; player_ids?: string[] | null }): boolean {
  return item.source === CLIP_SOURCE || (item.player_ids?.length ?? 0) > 0;
}
