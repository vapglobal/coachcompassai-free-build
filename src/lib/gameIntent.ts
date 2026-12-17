// What a coach tapped on a game reminder: Start Game, Stop Game, Pause Recording, Resume Recording, Whiteboard.
// A push button can only open the app; it cannot act inside it. So the tap is written down here, the app opens
// Game Day, and Game Day carries it out once it is in front.
//
// A tap starts or stops a game with no further question, so it is only honoured when all of this holds:
//  - it came with the reminder's own data (which team, when the game starts and ends): a button with no data,
//    or data that does not parse, only opens Game Day;
//  - the reminder is for the team the coach is looking at;
//  - the game it is about is near: Start Game from 90 minutes before the start until 30 minutes after the
//    scheduled end; Stop Game and the recording buttons from 15 minutes before the start until 3 hours after
//    the end. A reminder from yesterday, tapped today, does nothing;
//  - Stop Game and the recording buttons act with no further question only on a game that is known to be the
//    one the reminder is about: a game started from that same calendar game's reminder. A game known to be
//    another calendar game is left alone. A game started by hand has no known calendar game: the coach is
//    asked first, exactly as when tapping the button on the screen. Nothing is inferred from clock times;
//  - the tap is fresh (three minutes) at the moment it is carried out, and it is used once;
//  - any later notification action cancels it, whether it is still in storage or already held by an open
//    Game Day screen (`gen`): a tap that cannot be noted also throws away the one before;
//  - all of this is checked again at the instant the action runs, not only when the screen was drawn.
export type GameAction = 'start_game' | 'stop_game' | 'pause_recording' | 'resume_recording';

export interface GameIntent {
  action: GameAction;
  /** When the button was tapped. */
  at: number;
  teamId: string;
  /** The calendar game the reminder is about. */
  eventId: string;
  /** Scheduled start and end of the game the reminder is about (ms since 1970). */
  startAt: number;
  endAt: number;
  /** Which round of taps this one belongs to. A later notification action starts a new round and cancels it. */
  gen: number;
}

const ACTIONS: readonly string[] = ['start_game', 'stop_game', 'pause_recording', 'resume_recording'];
const KEY = 'coachcompass:game-intent:v1';
/** Sent on `window` when a waiting tap is cancelled, so an open Game Day screen drops the one it holds. */
export const GAME_INTENT_CANCELLED = 'coachcompass:game-intent-cancelled';
/** Counts cancellations. A tap is only good while this still equals its `gen`. */
let generation = 0;
export const GAME_INTENT_MAX_AGE_MS = 3 * 60 * 1000;
const MIN = 60 * 1000;
export const START_WINDOW = { before: 90 * MIN, after: 30 * MIN };
export const LIVE_WINDOW = { before: 15 * MIN, after: 180 * MIN };

export function isGameAction(id: unknown): id is GameAction {
  return typeof id === 'string' && ACTIONS.includes(id.toLowerCase());
}

/** Where a reminder button opens the app, whatever link the push carried. Null = use the push's own link. */
export function pathForPushAction(id: unknown): string | null {
  const a = String(id ?? '').toLowerCase();
  if (isGameAction(a)) return '/gameday';
  if (a === 'whiteboard') return '/whiteboard';
  return null;
}

/** The reminder's data as the platform sends it under `cc.game`: {team_id, event_id, start_at, end_at}. */
function readMeta(meta: unknown): { teamId: string; eventId: string; startAt: number; endAt: number } | null {
  if (!meta || typeof meta !== 'object') return null;
  const m = meta as Record<string, unknown>;
  const teamId = typeof m.team_id === 'string' ? m.team_id.trim() : '';
  const eventId = typeof m.event_id === 'string' ? m.event_id.trim() : '';
  const startAt = typeof m.start_at === 'string' ? Date.parse(m.start_at) : NaN;
  const endAt = typeof m.end_at === 'string' ? Date.parse(m.end_at) : NaN;
  if (!teamId || !eventId || !Number.isFinite(startAt) || !Number.isFinite(endAt) || endAt <= startAt) return null;
  return { teamId, eventId, startAt, endAt };
}

/**
 * Notes a tapped game button. Returns false (and notes nothing) for other buttons and for a button with no
 * reminder data. Whatever was tapped, an earlier tap still waiting is thrown away: only the newest tap counts.
 */
export function saveGameIntent(id: unknown, meta: unknown, nowMs: number = Date.now()): boolean {
  clearGameIntent();
  if (!isGameAction(id)) return false;
  const m = readMeta(meta);
  if (!m) return false;
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ action: String(id).toLowerCase(), at: nowMs, ...m }));
    return true;
  } catch { return false; }
}

/** The tap waiting to be carried out, if it is fresh and well formed. Reading it uses it up. */
export function takeGameIntent(nowMs: number = Date.now()): GameIntent | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    sessionStorage.removeItem(KEY);
    const v = JSON.parse(raw) as Partial<GameIntent>;
    if (!isGameAction(v.action) || typeof v.at !== 'number' || typeof v.teamId !== 'string' || !v.teamId
      || typeof v.eventId !== 'string' || !v.eventId || typeof v.startAt !== 'number' || typeof v.endAt !== 'number') return null;
    const intent: GameIntent = { action: v.action, at: v.at, teamId: v.teamId, eventId: v.eventId, startAt: v.startAt, endAt: v.endAt, gen: generation };
    return gameIntentFresh(intent, nowMs) ? intent : null;
  } catch { return null; }
}

export function gameIntentFresh(i: Pick<GameIntent, 'at'>, nowMs: number): boolean {
  return nowMs - i.at <= GAME_INTENT_MAX_AGE_MS && nowMs >= i.at - 1000;
}

/** True until a later notification action cancels this tap (see clearGameIntent). */
export function gameIntentCurrent(i: Pick<GameIntent, 'gen'>): boolean {
  return i.gen === generation;
}

/** Checked at the moment the tap is carried out: not cancelled, fresh, for this team, and the game it is about is near. */
export function gameIntentAllowed(i: GameIntent, o: { teamId: string; nowMs: number }): boolean {
  if (!gameIntentCurrent(i)) return false;
  if (!gameIntentFresh(i, o.nowMs)) return false;
  if (!o.teamId || i.teamId !== o.teamId) return false;
  const w = i.action === 'start_game' ? START_WINDOW : LIVE_WINDOW;
  return o.nowMs >= i.startAt - w.before && o.nowMs <= i.endAt + w.after;
}

/**
 * Is the game on screen the one the reminder is about?
 *  - 'same': it was started from this calendar game's reminder. The button acts with no further question.
 *  - 'other': it was started from another calendar game's reminder. The button does nothing.
 *  - 'unknown': it was started by hand (or on the watch, or before this was recorded). The coach is asked first.
 *  - 'none': no game is on.
 * Identity comes only from the reminders' own data, never from comparing clock times.
 */
export type SessionMatch = 'same' | 'other' | 'unknown' | 'none';
export function sessionMatch(
  s: { eventId: string | null; startedAt: number | null; endedAt: number | null },
  i: Pick<GameIntent, 'eventId'>,
): SessionMatch {
  if (s.startedAt == null || s.endedAt != null) return 'none';
  if (!s.eventId) return 'unknown';
  return s.eventId === i.eventId ? 'same' : 'other';
}

/** What the coach is asked before a reminder button acts on a game that is not known to be the reminder's game. */
export function intentQuestion(i: Pick<GameIntent, 'action' | 'startAt' | 'endAt'>): string {
  const clock = (ms: number) => new Date(ms).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  const about = `This reminder is for the game scheduled ${clock(i.startAt)} to ${clock(i.endAt)}.`;
  if (i.action === 'stop_game') return `${about} Stop the game that is on now? The clocks stop. The score and the plays you logged stay on this phone.`;
  if (i.action === 'pause_recording') return `${about} Pause voice recording in the game that is on now?`;
  return `${about} Record your voice in the game that is on now?`;
}

/**
 * Cancels a tap that is still waiting, wherever it is: in storage, or already picked up by an open Game Day
 * screen (its `gen` no longer matches, and the screen is told). Any later notification action does this.
 */
export function clearGameIntent(): void {
  generation += 1;
  try { sessionStorage.removeItem(KEY); } catch { /* nothing was noted */ }
  try { window.dispatchEvent(new Event(GAME_INTENT_CANCELLED)); } catch { /* no window: nothing is listening */ }
}
