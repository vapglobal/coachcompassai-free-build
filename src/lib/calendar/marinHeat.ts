import { format, parseISO } from 'date-fns';
import type { SeasonCalendarEvent } from '@/hooks/useSeasonCalendar';
import { DEFAULT_PUBLIC_APP_ORIGIN } from '@/lib/publicOrigin';

export const MARIN_HEAT_NAME = 'Marin Heat Girls on Fire';
export const MARIN_HEAT_LEAGUE = 'league';

export interface MarinHeatTeam {
  id: string;
  name: string;
}

export interface MarinHeatEvent {
  id: string;
  event_date: string;
  event_time: string | null;
  home_team: string;
  away_team: string;
  home_team_id: string;
  away_team_id: string;
  location: string | null;
  field_name: string | null;
  is_cancelled: boolean;
  event_type: 'game';
  status: string;
}

export interface MarinHeatSchedule {
  teams: MarinHeatTeam[];
  events: MarinHeatEvent[];
}

export function marinHeatFeedUrl(teamId = MARIN_HEAT_LEAGUE): string {
  const team = teamId === MARIN_HEAT_LEAGUE ? '' : `-${teamId}`;
  return `${DEFAULT_PUBLIC_APP_ORIGIN}/api/calendar/marin-heat${team}.ics`;
}

export function findMarinHeatTeam(teams: MarinHeatTeam[], name?: string) {
  if (!name) return undefined;
  const normalize = (value: string) => value.toLowerCase().replace(/\bteam\b/g, '').replace(/[^a-z0-9]/g, '');
  const desired = normalize(name);
  return teams.find((team) => normalize(team.name) === desired)?.id;
}

export function marinHeatTeamEvents(events: MarinHeatEvent[], teamId: string) {
  return teamId === MARIN_HEAT_LEAGUE
    ? events
    : events.filter((event) => event.home_team_id === teamId || event.away_team_id === teamId);
}

export function calendarEventName(event: Pick<SeasonCalendarEvent, 'event_type' | 'home_team' | 'away_team'>) {
  if (event.event_type === 'game') return `${event.away_team ?? 'TBD'} @ ${event.home_team ?? 'TBD'}`;
  const type = event.event_type === 'practice' ? 'Practice' : event.event_type === 'tournament' ? 'Tournament' : 'Team event';
  return event.home_team ? `${event.home_team} ${type.toLowerCase()}` : type;
}

export function calendarEventDate(event: Pick<SeasonCalendarEvent, 'event_date' | 'event_time'>) {
  const start = event.event_time ? `${event.event_date}T${event.event_time.slice(0, 5)}` : event.event_date;
  return format(parseISO(start), event.event_time ? 'EEE, MMM d · h:mm a' : 'EEE, MMM d');
}

export function marinHeatToday() {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Los_Angeles' }).format(new Date());
}
