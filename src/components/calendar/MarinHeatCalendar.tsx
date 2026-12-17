import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, Copy, ExternalLink } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useMarinHeatSchedule } from '@/hooks/useMarinHeatSchedule';
import { googleSubscribeUrl, outlookSubscribeUrl, webcalUrl } from '@/lib/calendar/ics';
import {
  MARIN_HEAT_LEAGUE, MARIN_HEAT_NAME, calendarEventDate, calendarEventName, findMarinHeatTeam,
  marinHeatFeedUrl, marinHeatTeamEvents, marinHeatToday,
} from '@/lib/calendar/marinHeat';

export function MarinHeatCalendar({ teamName, selectedTeamId, onTeamChange, controlsOnly = false }: { teamName?: string; selectedTeamId?: string; onTeamChange?: (id: string) => void; controlsOnly?: boolean }) {
  const { data, isPending, isError, refetch } = useMarinHeatSchedule();
  const [selection, setSelection] = useState<string>();
  const [period, setPeriod] = useState('upcoming');
  const teams = data?.teams ?? [];
  const teamId = selectedTeamId ?? selection ?? findMarinHeatTeam(teams, teamName) ?? MARIN_HEAT_LEAGUE;
  const sourceName = teams.find((team) => team.id === teamId)?.name ?? 'Entire league';
  const feedUrl = marinHeatFeedUrl(teamId);
  const today = marinHeatToday();
  const events = marinHeatTeamEvents(data?.events ?? [], teamId).filter((event) => (
    period === 'all' || (period === 'past' ? event.event_date < today : event.event_date >= today)
  ));

  const copyFeed = async () => {
    try {
      await navigator.clipboard.writeText(feedUrl);
      toast.success('Calendar subscription link copied');
    } catch {
      toast.error('Could not copy the link. Open the calendar feed to copy its address.');
    }
  };

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-lg">
          <Calendar className="h-5 w-5 text-primary" /> {MARIN_HEAT_NAME}
        </CardTitle>
        <p className="text-sm text-muted-foreground">Games from Zorts Sports. TeamSnap carries team practices and weather updates.</p>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <Select value={teamId} onValueChange={(id) => { setSelection(id); onTeamChange?.(id); }}>
            <SelectTrigger className="min-h-[44px] w-full sm:w-56" aria-label="Marin Heat calendar"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value={MARIN_HEAT_LEAGUE}>Entire league</SelectItem>
              {teams.map((team) => <SelectItem key={team.id} value={team.id}>{team.name}</SelectItem>)}
            </SelectContent>
          </Select>
          {!controlsOnly && <Select value={period} onValueChange={setPeriod}>
            <SelectTrigger className="min-h-[44px] w-36" aria-label="Game dates"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="upcoming">Upcoming</SelectItem>
              <SelectItem value="past">Past games</SelectItem>
              <SelectItem value="all">Full season</SelectItem>
            </SelectContent>
          </Select>}
          <Button type="button" variant="outline" className="min-h-[44px] gap-2" onClick={() => void copyFeed()}>
            <Copy className="h-4 w-4" /> Copy subscription link
          </Button>
        </div>
        <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
          <a className="text-primary underline" href={webcalUrl(feedUrl)}>Apple Calendar</a>
          <a className="text-primary underline" href={googleSubscribeUrl(feedUrl)} target="_blank" rel="noreferrer">Google Calendar</a>
          <a className="text-primary underline" href={outlookSubscribeUrl(feedUrl, `${MARIN_HEAT_NAME} · ${sourceName}`)} target="_blank" rel="noreferrer">Outlook</a>
          <a className="inline-flex items-center gap-1 text-primary underline" href={feedUrl} target="_blank" rel="noreferrer">Open ICS feed <ExternalLink className="h-3 w-3" /></a>
        </div>
        {isPending && <p role="status" className="text-sm text-muted-foreground">Loading games from Zorts…</p>}
        {isError && (
          <p role="status" className="text-sm text-muted-foreground">
            Could not refresh games from Zorts.{' '}
            <button type="button" className="text-primary underline" onClick={() => void refetch()}>Try again</button>{' · '}
            <a className="text-primary underline" href="https://www.zortssports.com/join/league/28398" target="_blank" rel="noreferrer">Open Zorts</a>
          </p>
        )}
        {!controlsOnly && data && !events.length && <p className="text-sm text-muted-foreground">No games for these dates.</p>}
        {!controlsOnly && !!events.length && (
          <ul className="max-h-96 divide-y overflow-y-auto rounded-md border px-3" aria-label={`${sourceName} games`}>
            {events.map((event) => (
              <li key={event.id} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-2">
                <div>
                  <p className="text-sm font-medium">{calendarEventName(event)}</p>
                  <p className="text-xs text-muted-foreground">
                    {[calendarEventDate(event), event.field_name ?? event.location, event.is_cancelled && 'Cancelled'].filter(Boolean).join(' · ')}
                  </p>
                </div>
                <Button asChild variant="ghost" size="sm" className="min-h-[44px]">
                  <Link to={`/media?calendarEvent=${encodeURIComponent(event.id)}&calendarTeam=${teamId}`}>Add photos or videos</Link>
                </Button>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
