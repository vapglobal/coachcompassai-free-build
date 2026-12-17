import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useCurrentTeam } from '@/hooks/useTeams';
import { useTeamLeague } from '@/hooks/useLeagues';
import { DEFAULT_FIELD, divisionFor, evaluateSituation } from '@/lib/situational/engine';
import { moveBall, type PlayResult } from '@/lib/situational/liveGame';
import { REFERENCE_SLUG, chooseRuleSet, resolveRuleSet } from '@/lib/situational/ruleSets';
import {
  breakPlay, currentPlay, endGame, freshReminders, gameStage, isTracking, loadSession, logResult, markSeen, newSession,
  ourBall, playAfter, reorderRotation, rotation, saveSession, sessionMark, setPlan, setPlayClockSeconds, startGame, syncHalfClock, toggleHalfClock, undo,
  updateGame, clearSession,
  type LiveSession, type PlayRef,
} from '@/lib/situational/session';
import type { GameState, Reminder, ResolvedRuleSet } from '@/lib/situational/types';

const REFERENCE_KEY = 'coachcompass:live-reference:v1';
const MUTE_KEY = 'coachcompass:live-reminders-muted:v1';

function readFlag(key: string): boolean {
  try { return localStorage.getItem(key) === '1'; } catch { return false; }
}
function writeFlag(key: string, on: boolean): void {
  try { localStorage.setItem(key, on ? '1' : '0'); } catch { /* not persisted */ }
}

/** A new id for a game. Voice clips and reminders are filed under it. */
export function newGameId(): string {
  try {
    if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) return crypto.randomUUID();
  } catch { /* fall through */ }
  return `game-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export interface StartOptions {
  /** Rotation to start with; leave out to keep the plays already picked. */
  planIds?: string[];
  plan?: { id: string | null; name: string | null } | null;
  playClockSeconds?: number;
  /** The calendar game being started: only from that game's own reminder, never a guess. */
  eventId?: string | null;
}

/**
 * The live game for the current team: Start Game and Stop Game, the tracker state, the play rotation,
 * the countdown between plays, the half clock, the history, and the situational reminders for the league
 * the team plays in. Saved on the device after every change.
 */
export function useLiveGame(plays: readonly PlayRef[]) {
  const { currentTeam } = useCurrentTeam();
  const { league } = useTeamLeague();
  const teamId = currentTeam?.id ?? 'no-team';
  const sport = currentTeam?.sport ?? 'flag_football';

  const [useReference, setUseReferenceState] = useState(() => readFlag(REFERENCE_KEY));
  const [muted, setMutedState] = useState(() => readFlag(MUTE_KEY));

  const choice = useMemo(
    () => chooseRuleSet({ leagueSlug: league?.slug ?? null, sport, useReference }),
    [league?.slug, sport, useReference],
  );
  const ruleSet: ResolvedRuleSet | null = choice.ruleSet;
  /** Field facts for tracking even when no league rules apply (the standard 50-yard field). */
  const fieldSource = useMemo(() => ({ field: ruleSet?.field ?? DEFAULT_FIELD }), [ruleSet]);

  const [session, setSession] = useState<LiveSession>(() => loadSession(teamId) ?? newSession(sport, fieldSource));
  const loadedFor = useRef(teamId);
  // The team whose saved game `session` holds. It trails `teamId` by one render when the team loads or changes.
  const [sessionFor, setSessionFor] = useState(teamId);
  useEffect(() => {
    if (loadedFor.current === teamId) return;
    loadedFor.current = teamId;
    setSession(loadSession(teamId) ?? newSession(sport, fieldSource));
    setSessionFor(teamId);
  }, [teamId, sport, fieldSource]);
  // Saved under its own team only: on the one render where the team has changed and its game is not loaded yet,
  // nothing is written (the game of the team before would land under the new team's name).
  useEffect(() => { if (sessionFor === teamId) saveSession(teamId, session); }, [teamId, session, sessionFor]);

  // The running half clock is copied into the game state every 15 seconds, so "under 2:00" reminders fire.
  const halfRunning = session.halfEndsAt != null;
  useEffect(() => {
    if (!halfRunning) return;
    const tick = () => setSession((s) => syncHalfClock(s, Date.now()));
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, [halfRunning]);

  const derivedDivision = useMemo(() => divisionFor(currentTeam?.grade_level, ruleSet), [currentTeam?.grade_level, ruleSet]);
  /** Game state as the engine sees it: the sport is the team's, the division the coach's pick or the team's grade. */
  const game: GameState = useMemo(
    () => ({ ...session.game, sport, division: session.game.division ?? derivedDivision }),
    [session.game, sport, derivedDivision],
  );

  // Where the ball and the line to gain are at the start of a game, to tell when the coach has moved them by hand.
  const kickoff = useMemo(
    () => newSession(session.game.sport, fieldSource, session.game.division).game,
    [session.game.sport, session.game.division, fieldSource],
  );
  const ballMoved = session.game.fieldPosition !== kickoff.fieldPosition || session.game.distance !== kickoff.distance;

  const reminders: Reminder[] = useMemo(() => evaluateSituation(game, ruleSet), [game, ruleSet]);
  const fresh = useMemo(() => freshReminders(reminders, session), [reminders, session]);

  const refList = useMemo(() => rotation(session.planIds, plays), [session.planIds, plays]);
  const up = useMemo(() => currentPlay(session, plays), [session, plays]);
  const after = useMemo(() => playAfter(session, plays), [session, plays]);

  const patch = useCallback((p: Partial<GameState>) => setSession((s) => updateGame(s, p, Date.now())), []);
  const setBall = useCallback((pos: number) => setSession((s) => ({ ...s, game: moveBall(s.game, pos, fieldSource) })), [fieldSource]);
  /** A play action before Start Game starts the game (a Break from the wrist counts); after Stop Game it does nothing. */
  const whileLive = useCallback((fn: (s: LiveSession, nowMs: number) => LiveSession) => setSession((s) => {
    const stage = gameStage(s);
    if (stage === 'ended') return s;
    const nowMs = Date.now();
    return fn(stage === 'ready' ? startGame(s, fieldSource, { nowMs, gameId: newGameId() }) : s, nowMs);
  }), [fieldSource]);
  const log = useCallback((r: PlayResult) => whileLive((s, nowMs) => logResult(s, r, fieldSource, plays, nowMs)), [whileLive, fieldSource, plays]);

  return {
    teamId,
    /** True once the team is known and `session` is that team's saved game (not the one before it loaded). */
    hydrated: teamId !== 'no-team' && sessionFor === teamId,
    sport,
    league,
    choice,
    ruleSet,
    field: fieldSource.field,
    session,
    /** 'ready' before Start Game, 'live' during the game, 'ended' after Stop Game. */
    stage: gameStage(session),
    /** False until the coach logs a result or moves the down, ball or score: then the down and distance mean something. */
    tracking: isTracking(session) || ballMoved,
    game,
    reminders,
    fresh,
    rotation: refList,
    upNext: up,
    /** The play after the one up now. */
    after,
    muted,
    useReference,
    derivedDivision,
    referenceName: resolveRuleSet(REFERENCE_SLUG)?.name ?? 'NFL FLAG',
    patch,
    setBall,
    setPlan: useCallback(
      (ids: string[], plan: { id: string | null; name: string | null } | null = null) => setSession((s) => setPlan(s, ids, plan)),
      [],
    ),
    /** A new order or set of plays during the game: the play that is up stays up (`upAt`: its place in the new order, when known). */
    reorder: useCallback((ids: string[], upAt?: number) => setSession((s) => reorderRotation(s, ids, plays, upAt)), [plays]),
    /** Start Game: clean score and history, the half clock runs, the first play is up. */
    start: useCallback(
      (o: StartOptions = {}) => setSession((s) => startGame(s, fieldSource, { nowMs: Date.now(), gameId: newGameId(), ...o })),
      [fieldSource],
    ),
    /**
     * Start Game on behalf of a reminder button: only if no game is on and the game this device holds is still
     * the one named by `mark` (see sessionMark) at the instant this runs, and `stillAllowed` (the reminder
     * button's own checks) still says yes at that instant. Otherwise nothing happens.
     */
    startIfStill: useCallback(
      (mark: string, o: StartOptions = {}, stillAllowed?: () => boolean) => setSession((s) => (
        gameStage(s) !== 'live' && sessionMark(s) === mark && (!stillAllowed || stillAllowed())
          ? startGame(s, fieldSource, { nowMs: Date.now(), gameId: newGameId(), ...o })
          : s
      )),
      [fieldSource],
    ),
    /** Stop Game: clocks stop, the score and history stay on screen. */
    stop: useCallback(() => setSession((s) => endGame(s, Date.now())), []),
    /**
     * Stop Game for one named game only: does nothing when another game is on by the time it runs, or when
     * `stillAllowed` (the reminder button's own checks) says no at that instant.
     */
    stopGameById: useCallback(
      (gameId: string, stillAllowed?: () => boolean) => setSession((s) => (
        s.gameId === gameId && (!stillAllowed || stillAllowed()) ? endGame(s, Date.now()) : s
      )),
      [],
    ),
    breakPlay: useCallback(() => whileLive((s) => breakPlay(s)), [whileLive]),
    log,
    /** End play with no result: next play up, countdown running. */
    endPlay: useCallback(() => log({ kind: 'played' }), [log]),
    /** Our offense takes the field after the other team's drive. */
    ourBall: useCallback(() => whileLive((s, nowMs) => ourBall(s, fieldSource, nowMs)), [whileLive, fieldSource]),
    undo: useCallback(() => setSession((s) => undo(s)), []),
    markShown: useCallback((shown: readonly Reminder[]) => setSession((s) => markSeen(s, shown)), []),
    reset: useCallback(() => { clearSession(teamId); setSession(newSession(sport, fieldSource)); }, [teamId, sport, fieldSource]),
    jumpTo: useCallback((i: number) => setSession((s) => ({ ...s, index: i, awaiting: false })), []),
    toggleHalfClock: useCallback(() => setSession((s) => toggleHalfClock(s, Date.now())), []),
    setPlayClockSeconds: useCallback((seconds: number) => setSession((s) => setPlayClockSeconds(s, seconds)), []),
    setMuted: useCallback((on: boolean) => { writeFlag(MUTE_KEY, on); setMutedState(on); }, []),
    setUseReference: useCallback((on: boolean) => { writeFlag(REFERENCE_KEY, on); setUseReferenceState(on); }, []),
  };
}
export type LiveGame = ReturnType<typeof useLiveGame>;
