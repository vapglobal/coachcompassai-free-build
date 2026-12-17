import { applyResult, initialGameState, newLogEntry, takePossession, type PlayLogEntry, type PlayResult } from './liveGame';
import type { GameState, Reminder, ResolvedRuleSet } from './types';

/**
 * One live game on one device: the game state, the plays the coach rotates through, and the history.
 * All changes are pure functions; src/hooks/useLiveGame.ts saves the result in localStorage.
 *
 * A game has three stages. 'ready': nothing started, the coach sees Start Game. 'live': Start Game was
 * tapped; End play moves down the rotation and starts the countdown to the next play. 'ended': Stop Game
 * was tapped; the score and the history stay on screen until a new game is started.
 */
export interface SessionCore {
  game: GameState;
  /** Play ids in rotation order. */
  planIds: string[];
  /** Position in planIds of the play up next. */
  index: number;
  /** "Break" was tapped and the coach owes a result. */
  awaiting: boolean;
  /** Newest first. */
  history: PlayLogEntry[];
  /** Counts possessions, so "once per drive" reminders reset when the ball changes hands. */
  driveNo: number;
  /** Once-only reminders already shown (`<reminder id>|<scope>`). */
  seen: string[];
  /** Id of this game, set by Start Game. Voice clips and reminders are filed under it. */
  gameId: string | null;
  /** When Start Game was tapped (ms since 1970), null before. */
  startedAt: number | null;
  /** When Stop Game was tapped, null while the game is on. */
  endedAt: number | null;
  /** The calendar game this game was started for: set only when it was started from that game's own reminder. */
  eventId: string | null;
  /** The game plan the rotation came from, when the coach started from one. */
  planId: string | null;
  planName: string | null;
  /** Length of the countdown between plays, in seconds. */
  playClockSeconds: number;
  /** When the countdown to the next play runs out (ms since 1970); null when none is running. */
  playClockEndsAt: number | null;
  /** When the half runs out while its clock is running; null while paused (the time left is game.timeRemaining). */
  halfEndsAt: number | null;
}

export interface LiveSession extends SessionCore {
  /** One step back for the Undo button. */
  prev: SessionCore | null;
}

export interface PlayRef { id: string; name: string }

export type GameStage = 'ready' | 'live' | 'ended';

export const DEFAULT_PLAY_CLOCK_SECONDS = 25;
export const PLAY_CLOCK_CHOICES = [15, 20, 25, 30, 40] as const;

export function newSession(sport: string, ruleSet: Pick<ResolvedRuleSet, 'field'> | null, division: string | null = null): LiveSession {
  return {
    game: { ...initialGameState(sport, ruleSet), division },
    planIds: [],
    index: 0,
    awaiting: false,
    history: [],
    driveNo: 1,
    seen: [],
    gameId: null,
    startedAt: null,
    endedAt: null,
    eventId: null,
    planId: null,
    planName: null,
    playClockSeconds: DEFAULT_PLAY_CLOCK_SECONDS,
    playClockEndsAt: null,
    halfEndsAt: null,
    prev: null,
  };
}

const MAX_HISTORY = 200;

function core(s: LiveSession): SessionCore {
  const { prev: _prev, ...rest } = s;
  void _prev;
  return rest;
}

export function gameStage(s: Pick<SessionCore, 'startedAt' | 'endedAt'>): GameStage {
  if (s.startedAt == null) return 'ready';
  return s.endedAt == null ? 'live' : 'ended';
}

/** Plays the coach can see in rotation, in order, skipping ids that no longer exist. */
export function rotation(planIds: readonly string[], plays: readonly PlayRef[]): PlayRef[] {
  const byId = new Map(plays.map((p) => [p.id, p]));
  return planIds.map((id) => byId.get(id)).filter((p): p is PlayRef => !!p);
}

export function setPlan(s: LiveSession, planIds: string[], plan: { id: string | null; name: string | null } | null = null): LiveSession {
  return { ...s, planIds, index: 0, planId: plan?.id ?? null, planName: plan?.name ?? null };
}

/**
 * A new order, or a new set, of plays for the game under way. The play that is up stays up when it is still in
 * the list; when it was taken out, the play that now stands in its place is up. The game plan's name is kept.
 *
 * A play can be in a rotation more than once, so "the play that is up" is a place, not a name. `upAt` is the
 * place it has in the new order, when the caller knows (the plays-in-order sheet does). Without it: the same
 * place if the same play still stands there, else the first place that play has, else the place it had.
 */
export function reorderRotation(s: LiveSession, planIds: readonly string[], plays: readonly PlayRef[], upAt?: number): LiveSession {
  const list = rotation(planIds, plays);
  if (list.length === 0) return { ...s, planIds: [...planIds], index: 0 };
  const before = rotation(s.planIds, plays);
  const place = before.length > 0 ? s.index % before.length : 0;
  const up = before[place] ?? null;
  let index: number;
  if (up && upAt != null && Number.isInteger(upAt) && upAt >= 0 && upAt < list.length && list[upAt].id === up.id) index = upAt;
  else if (up && list[place]?.id === up.id) index = place;
  else {
    const first = up ? list.findIndex((p) => p.id === up.id) : -1;
    index = first >= 0 ? first : Math.min(place, list.length - 1);
  }
  return { ...s, planIds: list.map((p) => p.id), index };
}

export interface StartGameOptions {
  nowMs: number;
  gameId: string;
  /** Rotation to start with; leave out to keep the plays already picked. */
  planIds?: string[];
  plan?: { id: string | null; name: string | null } | null;
  playClockSeconds?: number;
  /** The calendar game being started: only from that game's own reminder, never a guess. */
  eventId?: string | null;
}

/**
 * Start Game: the game is live from now, the half clock runs, and the first play of the rotation is up.
 * The score, the down and the history start clean; the rotation is the chosen plan or the plays already picked.
 */
export function startGame(s: LiveSession, ruleSet: Pick<ResolvedRuleSet, 'field'> | null, o: StartGameOptions): LiveSession {
  const fresh = newSession(s.game.sport, ruleSet, s.game.division);
  const seconds = clampPlayClock(o.playClockSeconds ?? s.playClockSeconds);
  return {
    ...fresh,
    planIds: o.planIds ?? s.planIds,
    planId: o.plan !== undefined ? o.plan?.id ?? null : s.planId,
    planName: o.plan !== undefined ? o.plan?.name ?? null : s.planName,
    gameId: o.gameId,
    startedAt: o.nowMs,
    eventId: o.eventId ?? null,
    playClockSeconds: seconds,
    halfEndsAt: fresh.game.timeRemaining > 0 ? o.nowMs + fresh.game.timeRemaining * 1000 : null,
  };
}

/** Names the game a device holds right now: changes on every Start Game, Stop Game and New game. */
export function sessionMark(s: Pick<SessionCore, 'gameId' | 'endedAt'>): string {
  return `${s.gameId ?? ''}|${s.endedAt ?? ''}`;
}

/** Stop Game: clocks stop, the score and history stay. */
export function endGame(s: LiveSession, nowMs: number): LiveSession {
  if (gameStage(s) !== 'live') return s;
  return {
    ...s,
    endedAt: nowMs,
    awaiting: false,
    playClockEndsAt: null,
    halfEndsAt: null,
    game: { ...s.game, timeRemaining: halfSecondsLeft(s, nowMs) },
  };
}

/** "Break": the huddle breaks and the play is run; the coach now owes a result. The countdown stops. */
export function breakPlay(s: LiveSession): LiveSession {
  return s.awaiting ? s : { ...s, awaiting: true, playClockEndsAt: null };
}

export function currentPlay(s: LiveSession, plays: readonly PlayRef[]): PlayRef | null {
  const list = rotation(s.planIds, plays);
  if (list.length === 0) return null;
  return list[s.index % list.length];
}

/** The play after the one up now (the same play when the rotation has one). */
export function playAfter(s: LiveSession, plays: readonly PlayRef[]): PlayRef | null {
  const list = rotation(s.planIds, plays);
  if (list.length === 0) return null;
  return list[(s.index + 1) % list.length];
}

/**
 * Logs the result of the play on the field, moves the game state and advances the rotation.
 * In a live game this is "End play": the countdown to the next play starts.
 */
export function logResult(
  s: LiveSession,
  result: PlayResult,
  ruleSet: Pick<ResolvedRuleSet, 'field'>,
  plays: readonly PlayRef[],
  nowMs: number,
): LiveSession {
  const ours = s.game.possession === 'offense' && s.game.phase === 'scrimmage';
  const list = rotation(s.planIds, plays);
  const play = ours && list.length > 0 ? list[s.index % list.length] : null;
  const logged = newLogEntry(s.game, ruleSet, play, result, nowMs);
  // Two plays ended in the same millisecond (a double tap) still get their own id.
  const entry = s.history.some((h) => h.id === logged.id) ? { ...logged, id: `${logged.id}-${s.history.length}` } : logged;
  const game = applyResult(s.game, result, ruleSet);
  const flipped = game.possession !== s.game.possession;
  return {
    ...s,
    prev: core(s),
    game,
    awaiting: false,
    index: ours && list.length > 0 ? (s.index + 1) % list.length : s.index,
    history: [entry, ...s.history].slice(0, MAX_HISTORY),
    driveNo: flipped ? s.driveNo + 1 : s.driveNo,
    playClockEndsAt: gameStage(s) === 'live' ? nowMs + s.playClockSeconds * 1000 : null,
  };
}

/**
 * "Our ball": the other team's drive is over and our offense is up. A new drive starts, the play that was
 * up next is on the board and the countdown to it runs. Undo takes it back.
 */
export function ourBall(s: LiveSession, ruleSet: Pick<ResolvedRuleSet, 'field'>, nowMs: number): LiveSession {
  const game = takePossession(s.game, ruleSet);
  if (game === s.game) return s;
  return {
    ...s,
    prev: core(s),
    game,
    awaiting: false,
    driveNo: s.driveNo + 1,
    playClockEndsAt: gameStage(s) === 'live' ? nowMs + s.playClockSeconds * 1000 : null,
  };
}

/** One step back. The clocks and the game's identity are never rewound. */
export function undo(s: LiveSession): LiveSession {
  if (!s.prev) return s;
  return {
    ...s.prev,
    prev: null,
    planId: s.planId,
    planName: s.planName,
    gameId: s.gameId,
    startedAt: s.startedAt,
    endedAt: s.endedAt,
    eventId: s.eventId,
    playClockSeconds: s.playClockSeconds,
    playClockEndsAt: null,
    halfEndsAt: s.halfEndsAt,
    game: { ...s.prev.game, timeRemaining: s.game.timeRemaining },
  };
}

/**
 * A change the coach made by hand. A new time left in the half restarts a running half clock from that time
 * (pass `nowMs`); without `nowMs` the clock is left alone.
 */
export function updateGame(s: LiveSession, patch: Partial<GameState>, nowMs?: number): LiveSession {
  const next = { ...s, game: { ...s.game, ...patch } };
  if (patch.timeRemaining !== undefined && nowMs !== undefined && s.halfEndsAt != null) {
    next.halfEndsAt = patch.timeRemaining > 0 ? nowMs + patch.timeRemaining * 1000 : null;
  }
  return next;
}

// ------------------------------------------------------------------ clocks
export function clampPlayClock(seconds: number): number {
  return Number.isFinite(seconds) ? Math.min(120, Math.max(5, Math.round(seconds))) : DEFAULT_PLAY_CLOCK_SECONDS;
}

export function setPlayClockSeconds(s: LiveSession, seconds: number): LiveSession {
  return { ...s, playClockSeconds: clampPlayClock(seconds) };
}

/** Whole seconds left on a deadline, never below zero. */
export function secondsUntil(endsAt: number | null, nowMs: number): number {
  return endsAt == null ? 0 : Math.max(0, Math.ceil((endsAt - nowMs) / 1000));
}

/** Seconds left in the half: from the running clock, or the stored time while it is paused. */
export function halfSecondsLeft(s: Pick<SessionCore, 'halfEndsAt' | 'game'>, nowMs: number): number {
  return s.halfEndsAt == null ? Math.max(0, s.game.timeRemaining) : secondsUntil(s.halfEndsAt, nowMs);
}

/** Start or pause the half clock. */
export function toggleHalfClock(s: LiveSession, nowMs: number): LiveSession {
  if (s.halfEndsAt != null) {
    return { ...s, halfEndsAt: null, game: { ...s.game, timeRemaining: halfSecondsLeft(s, nowMs) } };
  }
  if (s.game.timeRemaining <= 0) return s;
  return { ...s, halfEndsAt: nowMs + s.game.timeRemaining * 1000 };
}

/** How often the running half clock is written into the game state (rule reminders read it from there). */
export const HALF_CLOCK_SYNC_SECONDS = 15;

/**
 * Copies the running half clock into game.timeRemaining every 15 seconds and when it runs out, so the
 * league reminders ("under 2:00") fire without a screen redraw every second. Returns `s` itself when
 * nothing changes.
 */
export function syncHalfClock(s: LiveSession, nowMs: number): LiveSession {
  if (s.halfEndsAt == null) return s;
  const left = secondsUntil(s.halfEndsAt, nowMs);
  if (left <= 0) return { ...s, halfEndsAt: null, game: { ...s.game, timeRemaining: 0 } };
  const bucket = (n: number) => Math.ceil(n / HALF_CLOCK_SYNC_SECONDS);
  if (bucket(left) === bucket(s.game.timeRemaining)) return s;
  return { ...s, game: { ...s.game, timeRemaining: left } };
}

/** True once the coach has logged how a play went or moved the down, ball or score by hand. */
export function isTracking(s: Pick<SessionCore, 'history' | 'game'>): boolean {
  if (s.history.some((h) => h.result !== 'played')) return true;
  const g = s.game;
  return g.down !== 1 || g.ourScore !== 0 || g.opponentScore !== 0 || g.possession !== 'offense' || g.phase !== 'scrimmage';
}

/** Key a once-only reminder is remembered under. */
export function onceKey(r: Pick<Reminder, 'id' | 'once'>, s: Pick<SessionCore, 'driveNo' | 'game'>): string | null {
  if (!r.once) return null;
  const scope = r.once === 'drive' ? `d${s.driveNo}` : r.once === 'half' ? `h${s.game.half}` : 'g';
  return `${r.id}|${scope}`;
}

/** The reminders worth showing now: the ones not already shown under their once-only scope. */
export function freshReminders(all: readonly Reminder[], s: Pick<SessionCore, 'driveNo' | 'game' | 'seen'>): Reminder[] {
  return all.filter((r) => {
    const k = onceKey(r, s);
    return !k || !s.seen.includes(k);
  });
}

export function markSeen(s: LiveSession, shown: readonly Reminder[]): LiveSession {
  const keys = shown.map((r) => onceKey(r, s)).filter((k): k is string => !!k && !s.seen.includes(k));
  return keys.length === 0 ? s : { ...s, seen: [...s.seen, ...keys].slice(-200) };
}

// ------------------------------------------------------------------ device storage
const KEY = 'coachcompass:live-game:v1:';

const numOrNull = (v: unknown): number | null => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const strOrNull = (v: unknown): string | null => (typeof v === 'string' && v ? v : null);

export function loadSession(teamId: string): LiveSession | null {
  try {
    const raw = localStorage.getItem(KEY + teamId);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LiveSession>;
    if (!parsed || typeof parsed !== 'object' || !parsed.game || !Array.isArray(parsed.planIds) || !Array.isArray(parsed.history)) return null;
    const history = parsed.history;
    let startedAt = numOrNull(parsed.startedAt);
    let gameId = strOrNull(parsed.gameId);
    // A game saved before Start Game existed and already under way stays under way after the update.
    // "Under way" = a play was logged, a play was on, or the coach had set the score, the down or who has the ball.
    if (startedAt == null && parsed.startedAt === undefined
      && (history.length > 0 || parsed.awaiting === true || isTracking({ history, game: parsed.game }))) {
      const oldest = Date.parse(history[history.length - 1]?.at ?? '');
      startedAt = Number.isFinite(oldest) ? oldest : Date.now();
      gameId = gameId ?? `legacy-${startedAt}`;
    }
    return {
      game: parsed.game,
      planIds: parsed.planIds.filter((x): x is string => typeof x === 'string'),
      index: Number.isFinite(parsed.index) ? Number(parsed.index) : 0,
      awaiting: parsed.awaiting === true,
      history,
      driveNo: Number.isFinite(parsed.driveNo) ? Number(parsed.driveNo) : 1,
      seen: Array.isArray(parsed.seen) ? parsed.seen.filter((x): x is string => typeof x === 'string') : [],
      gameId,
      startedAt,
      endedAt: numOrNull(parsed.endedAt),
      eventId: strOrNull(parsed.eventId),
      planId: strOrNull(parsed.planId),
      planName: strOrNull(parsed.planName),
      playClockSeconds: clampPlayClock(numOrNull(parsed.playClockSeconds) ?? DEFAULT_PLAY_CLOCK_SECONDS),
      playClockEndsAt: numOrNull(parsed.playClockEndsAt),
      halfEndsAt: numOrNull(parsed.halfEndsAt),
      prev: parsed.prev ?? null,
    };
  } catch {
    return null;
  }
}

export function saveSession(teamId: string, s: LiveSession): void {
  try { localStorage.setItem(KEY + teamId, JSON.stringify(s)); } catch { /* storage full or blocked: the game continues in memory */ }
}

export function clearSession(teamId: string): void {
  try { localStorage.removeItem(KEY + teamId); } catch { /* ignore */ }
}
