// Game-time reminders for a team's coaches. The EngineWare platform sends them (iPhone pushes, mirrored to the
// watch): about an hour before a scheduled game, about fifteen minutes before, at the start (Start Game) and at
// the scheduled end (Stop game). This file decides which calendar games get them and asks the platform to queue
// them. Asking twice is harmless: the same game at the same time is the same set of reminders, and a game that
// moved has its old reminders cancelled by the platform. Demo mode never asks.
import { isDemoMode } from '@/lib/demoTeam';
import { cancelGameReminders, setGameReminders, type GameReminderRequest } from '@/lib/commsApi';
import type { SeasonCalendarEvent } from '@/hooks/useSeasonCalendar';

export const DEFAULT_GAME_MINUTES = 60;
/** Reminders are queued for games this many days ahead. */
export const REMINDER_DAYS_AHEAD = 14;
/** At most this many games per visit, nearest first. */
export const MAX_GAMES_PER_SYNC = 6;
/** At most this many leftover reminder sets are dropped per visit. */
export const MAX_DROPS_PER_SYNC = 6;

export interface ReminderTeam { id: string; name: string }

const same = (a: string | null | undefined, b: string | null | undefined): boolean =>
  !!a && !!b && a.trim().toLowerCase() === b.trim().toLowerCase();

const localDay = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** A calendar event that is this team's game: tagged with the team, or naming it as home or away. */
export function isTeamGame(e: SeasonCalendarEvent, team: ReminderTeam): boolean {
  if (String(e.event_type).toLowerCase() !== 'game') return false;
  if (e.is_cancelled || e.status === 'completed' || e.status === 'cancelled') return false;
  if (e.team_id) return e.team_id === team.id;
  return same(e.home_team, team.name) || same(e.away_team, team.name);
}

/** The team whose reminders a calendar game belongs to on this device: its own tag, else this team when it is named as home or away. */
export function reminderTeamId(e: SeasonCalendarEvent, team: ReminderTeam | null | undefined): string | null {
  if (e.team_id) return e.team_id;
  if (team && String(e.event_type).toLowerCase() === 'game' && (same(e.home_team, team.name) || same(e.away_team, team.name))) return team.id;
  return null;
}

/** This team's games from today through the next two weeks, nearest first. */
export function upcomingGames(events: readonly SeasonCalendarEvent[], team: ReminderTeam, now: Date = new Date()): SeasonCalendarEvent[] {
  const from = localDay(now);
  const until = localDay(new Date(now.getTime() + REMINDER_DAYS_AHEAD * 24 * 60 * 60 * 1000));
  return events
    .filter((e) => isTeamGame(e, team) && e.event_date >= from && e.event_date <= until)
    .sort((a, b) => a.event_date.localeCompare(b.event_date) || String(a.event_time ?? '99').localeCompare(String(b.event_time ?? '99')));
}

export function opponentOf(e: SeasonCalendarEvent, teamName: string): string {
  if (same(e.home_team, teamName)) return (e.away_team ?? '').trim();
  if (same(e.away_team, teamName)) return (e.home_team ?? '').trim();
  return (e.away_team || e.home_team || '').trim();
}

const hhmm = (t: string | null | undefined): string | null => {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(t ?? '').trim());
  return m ? `${m[1].padStart(2, '0')}:${m[2]}` : null;
};

/** What the platform needs to queue one game's reminders; null when the game has no start time yet. */
export function reminderRequest(e: SeasonCalendarEvent, team: ReminderTeam, tz: string): GameReminderRequest | null {
  const time = hhmm(e.event_time);
  if (!time) return null;
  return {
    team_id: team.id,
    tz,
    event: {
      id: e.id, date: e.event_date, time, minutes: DEFAULT_GAME_MINUTES,
      opponent: opponentOf(e, team.name).slice(0, 40),
      location: (e.location ?? '').trim().slice(0, 60),
      field: (e.field_name && e.field_name !== e.location ? e.field_name : '').trim().slice(0, 30),
    },
  };
}

export function deviceTimeZone(): string {
  try { return Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Los_Angeles'; } catch { return 'America/Los_Angeles'; }
}

// ------------------------------------------------------------------ what was already asked for (this device)
const KEY = 'coachcompass:game-reminders:v1';
type Marks = Record<string, string>;

function readMarks(): Marks {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return v && typeof v === 'object' ? (v as Marks) : {};
  } catch { return {}; }
}
function writeMarks(m: Marks): void {
  try { localStorage.setItem(KEY, JSON.stringify(m)); } catch { /* asked again next visit: harmless */ }
}
const stamp = (r: GameReminderRequest): string => `${r.team_id}|${r.event.date}T${r.event.time}|${r.event.minutes}|${r.tz}`;

export type ReminderState =
  | 'on'          // queued on the platform
  | 'no-time'     // the game has no start time
  | 'unavailable' // the platform could not be reached or refused
  | 'demo';       // demo mode: nothing is asked

export interface SyncResult { states: Record<string, ReminderState>; asked: number; dropped: number }

/**
 * Makes sure the platform has the reminders for this team's upcoming games. Only games that are new or have a
 * new date or time since the last visit are sent. Never throws: reminders are a convenience, not a gate.
 */
export async function syncGameReminders(
  events: readonly SeasonCalendarEvent[],
  team: ReminderTeam,
  opts: { now?: Date; tz?: string; send?: (r: GameReminderRequest) => Promise<unknown>; cancel?: (teamId: string, eventId: string) => Promise<unknown> } = {},
): Promise<SyncResult> {
  const now = opts.now ?? new Date();
  const upcoming = upcomingGames(events, team, now);
  const games = upcoming.slice(0, MAX_GAMES_PER_SYNC);
  const states: Record<string, ReminderState> = {};
  if (isDemoMode()) {
    for (const g of games) states[g.id] = 'demo';
    return { states, asked: 0, dropped: 0 };
  }
  const send = opts.send ?? setGameReminders;
  const marks = readMarks();
  const tz = opts.tz ?? deviceTimeZone();
  // First: reminders this device asked for earlier, for a game of this team that is no longer an upcoming game
  // with a start time (its time was removed, it was cancelled, deleted or moved out of the two weeks) are dropped.
  // Before anything new is asked, because the platform holds reminders for a bounded number of games per team:
  // the places these free are used in this same visit.
  const still = new Set(upcoming.filter((g) => reminderRequest(g, team, tz)).map((g) => g.id));
  const cancel = opts.cancel ?? cancelGameReminders;
  let dropped = 0;
  for (const [id, mark] of Object.entries(marks)) {
    if (dropped >= MAX_DROPS_PER_SYNC) break;
    if (still.has(id) || !String(mark).startsWith(team.id + '|')) continue;
    try { await cancel(team.id, id); delete marks[id]; dropped += 1; } catch { /* tried again at the next visit */ }
  }
  let asked = 0;
  for (const g of games) {
    const req = reminderRequest(g, team, tz);
    if (!req) { states[g.id] = 'no-time'; continue; }
    if (marks[g.id] === stamp(req)) { states[g.id] = 'on'; continue; }
    try {
      asked += 1;
      await send(req);
      marks[g.id] = stamp(req);
      states[g.id] = 'on';
    } catch {
      states[g.id] = 'unavailable';
    }
  }
  writeMarks(marks);
  return { states, asked, dropped };
}

/** A game was removed or cancelled: drop its reminders that have not gone out. Never throws. */
export async function dropGameReminders(teamId: string, eventId: string, cancel: typeof cancelGameReminders = cancelGameReminders): Promise<boolean> {
  if (isDemoMode() || !teamId || !eventId) return false;
  const marks = readMarks();
  delete marks[eventId];
  writeMarks(marks);
  try { await cancel(teamId, eventId); return true; } catch { return false; }
}

/** "Sat, Nov 21, 10:00 AM vs Falcons, Demo Park" for the Start Game card. */
export function gameLine(e: SeasonCalendarEvent, teamName: string, now: Date = new Date()): string {
  const day = new Date(`${e.event_date}T12:00:00`);
  const today = localDay(now) === e.event_date;
  const tomorrow = localDay(new Date(now.getTime() + 24 * 60 * 60 * 1000)) === e.event_date;
  const when = today ? 'Today' : tomorrow ? 'Tomorrow' : day.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
  const time = hhmm(e.event_time);
  let clock = '';
  if (time) {
    const [h, m] = time.split(':').map(Number);
    clock = `, ${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h >= 12 ? 'PM' : 'AM'}`;
  }
  const opp = opponentOf(e, teamName);
  return `${when}${clock}${opp ? ` vs ${opp}` : ''}${e.location ? `, ${e.location}` : ''}`;
}

export const REMINDER_NOTE: Record<ReminderState, string> = {
  on: "Reminders are set for your team's coaches on iPhone: about an hour before, 15 minutes before, at the start and at the scheduled end.",
  'no-time': 'Add a start time to this game on the calendar to get game-time reminders.',
  unavailable: 'Game-time reminders could not be set up just now. They are tried again the next time you open Game Day.',
  demo: 'Game-time reminders reach coaches on iPhone when you are signed in. Nothing is sent in demo mode.',
};
