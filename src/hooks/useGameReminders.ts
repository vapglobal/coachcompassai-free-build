import { useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useSeasonCalendar } from '@/hooks/useSeasonCalendar';
import { isDemoMode } from '@/lib/demoTeam';
import {
  REMINDER_NOTE, gameLine, syncGameReminders, upcomingGames, type ReminderState, type ReminderTeam, type SyncResult,
} from '@/lib/gameReminders';

// One sync per team and set of games at a time, however many screens ask (the app shell and Game Day both do).
const inFlight = new Map<string, Promise<SyncResult>>();

/**
 * Keeps the game-time reminders of this team's upcoming games queued on the platform, and says what is true
 * about the next game's reminders. Coaches only; nothing is asked in demo mode or when signed out.
 */
export function useGameReminders(team: ReminderTeam | null) {
  const { user, isCoach } = useAuth();
  const { events } = useSeasonCalendar();
  const demo = isDemoMode();
  const teamId = team?.id ?? '';
  const teamName = team?.name ?? '';
  const games = useMemo(
    () => (teamId ? upcomingGames(events, { id: teamId, name: teamName }) : []),
    [events, teamId, teamName],
  );
  const [states, setStates] = useState<Record<string, ReminderState>>({});

  // What would change the reminders: which games, and when they start.
  const key = games.map((g) => `${g.id}@${g.event_date}T${g.event_time ?? ''}`).join('|');
  const canAsk = !!user?.id && isCoach && !!teamId && (demo || games.length > 0);
  useEffect(() => {
    if (!canAsk) return;
    let alive = true;
    // Keyed by the games and their times too: a game edited while a sync is running gets a sync of its own.
    const slot = teamId + '|' + key;
    const running = inFlight.get(slot) ?? syncGameReminders(games, { id: teamId, name: teamName });
    inFlight.set(slot, running);
    void running.then((r) => { if (alive) setStates((s) => ({ ...s, ...r.states })); }).finally(() => {
      if (inFlight.get(slot) === running) inFlight.delete(slot);
    });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canAsk, teamId, key]);

  const first = games[0] ?? null;
  const next = useMemo(() => {
    if (!first) return null;
    const state: ReminderState | undefined = demo ? 'demo' : states[first.id] ?? (first.event_time ? undefined : 'no-time');
    const note = state
      ? REMINDER_NOTE[state]
      : user?.id ? "Setting up game-time reminders for your team's coaches." : 'Sign in to get game-time reminders on your iPhone.';
    return { id: first.id, line: gameLine(first, teamName), note, state: state ?? null };
  }, [first, states, demo, teamName, user?.id]);

  return { games, states, next };
}
