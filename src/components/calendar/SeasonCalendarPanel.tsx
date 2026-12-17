import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  useLeagueSeasons, useSeasonCalendar, useLeagueResources, useCalendarMutations, useAddLeagueResource, SeasonCalendarEvent,
} from '@/hooks/useSeasonCalendar';
import { dropGameReminders, reminderTeamId } from '@/lib/gameReminders';
import { useCurrentTeam } from '@/hooks/useTeams';
import { useTeamLeague } from '@/hooks/useLeagues';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CalendarSyncShare } from './CalendarSyncShare';
import { AddEventDialog } from './AddEventDialog';
import { SnackSchedulePanel } from './SnackSchedulePanel';
import { useMarinHeatSchedule } from '@/hooks/useMarinHeatSchedule';
import { MARIN_HEAT_LEAGUE, findMarinHeatTeam, marinHeatTeamEvents, marinHeatToday, calendarEventDate, calendarEventName, marinHeatFeedUrl, type MarinHeatEvent } from '@/lib/calendar/marinHeat';
import { MarinHeatCalendar } from './MarinHeatCalendar';
import { webcalUrl } from '@/lib/calendar/ics';
import { registryLinks, type RegistryLink } from '@/lib/calendar/registry';
import {
  Calendar, Trophy, ExternalLink, MapPin, Clock,
  Star, Link as LinkIcon, BookOpen, HelpCircle, Plus, Ban, Trash2, Dumbbell
} from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { cn } from '@/lib/utils';

const RESOURCE_ICONS: Record<string, React.ReactNode> = {
  home: <LinkIcon className="w-4 h-4" />,
  schedule: <Calendar className="w-4 h-4" />,
  standings: <Trophy className="w-4 h-4" />,
  rules: <BookOpen className="w-4 h-4" />,
  faq: <HelpCircle className="w-4 h-4" />,
  link: <ExternalLink className="w-4 h-4" />,
};

type Kind = 'all' | 'game' | 'practice';

export function SeasonCalendarPanel() {
  const { activeSeasons, isLoading: seasonsLoading } = useLeagueSeasons();
  const [selectedSeasonId, setSelectedSeasonId] = useState<string | undefined>();
  const [calendarTeam, setCalendarTeam] = useState<string>();
  const { data: zorts } = useMarinHeatSchedule();
  const [kind, setKind] = useState<Kind>('all');
  const { currentTeam } = useCurrentTeam();
  const { league } = useTeamLeague();
  const { setCancelled, removeEvent } = useCalendarMutations();
  const addResource = useAddLeagueResource();

  const activeSeason = selectedSeasonId
    ? activeSeasons.find(s => s.id === selectedSeasonId)
    : activeSeasons[0];

  const { events, eventsByWeek, upcomingGames, completedGames, isLoading: eventsLoading } = useSeasonCalendar(activeSeason?.id);
  const { resources, isLoading: resourcesLoading } = useLeagueResources(activeSeason?.id);

  const teamName = currentTeam?.name ?? activeSeason?.name ?? 'My team';
  const links = useMemo(() => (league ? registryLinks(league) : []), [league]);
  const savedUrls = useMemo(() => new Set(resources.map(r => r.url)), [resources]);

  const selectedCalendarTeam = calendarTeam ?? findMarinHeatTeam(zorts?.teams ?? [], currentTeam?.name) ?? MARIN_HEAT_LEAGUE;
  const providerGames = marinHeatTeamEvents(zorts?.events ?? [], selectedCalendarTeam);
  const today = marinHeatToday();
  const providerUpcoming = providerGames.filter(e => e.event_date >= today && e.status !== 'completed');
  const providerPast = providerGames.filter(e => e.event_date < today || e.status === 'completed').slice().reverse();
  const gameCount = providerGames.length + events.filter(e => (e.event_type || 'game') === 'game').length;
  const practiceCount = events.filter(e => e.event_type === 'practice').length;
  const upcoming = useMemo(
    () => upcomingGames.filter(e => kind === 'all' || (kind === 'game' ? (e.event_type || 'game') === 'game' : e.event_type === 'practice')),
    [upcomingGames, kind],
  );
  const upcomingGameCount = providerUpcoming.length + upcomingGames.filter(e => (e.event_type || 'game') === 'game').length;
  const upcomingPracticeCount = upcomingGames.filter(e => e.event_type === 'practice').length;

  const isLoading = seasonsLoading || eventsLoading || resourcesLoading;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center p-8">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const onCancel = (e: SeasonCalendarEvent) => {
    setCancelled.mutate({ id: e.id, cancelled: !e.is_cancelled });
    // A cancelled game must not buzz the coaches; an un-cancelled one is picked up again by the reminder sync.
    const remindedTeam = reminderTeamId(e, currentTeam ? { id: currentTeam.id, name: currentTeam.name } : null);
    if (!e.is_cancelled && remindedTeam) void dropGameReminders(remindedTeam, e.id);
  };
  const onRemove = (e: SeasonCalendarEvent) => {
    if (!confirm('Remove this event from the calendar?')) return;
    removeEvent.mutate(e.id);
    const remindedTeam = reminderTeamId(e, currentTeam ? { id: currentTeam.id, name: currentTeam.name } : null);
    if (remindedTeam) void dropGameReminders(remindedTeam, e.id);
  };

  return (
    <div className="space-y-4">
      <MarinHeatCalendar teamName={currentTeam?.name} selectedTeamId={selectedCalendarTeam} onTeamChange={setCalendarTeam} controlsOnly />
      {/* Season Selector */}
      {activeSeasons.length > 1 && (
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">Season:</span>
          <Select
            value={activeSeason?.id || ''}
            onValueChange={setSelectedSeasonId}
          >
            <SelectTrigger className="h-[44px] w-[240px] text-base md:text-sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {activeSeasons.map(season => (
                <SelectItem key={season.id} value={season.id}>
                  {season.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {/* Season Header */}
      <Card className="bg-gradient-to-r from-primary/10 to-primary/5 border-primary/20">
        <CardContent className="py-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold">{activeSeason?.name ?? `${teamName} calendar`}</h2>
              {activeSeason ? (
                <p className="text-sm text-muted-foreground">
                  {activeSeason.league_name} • {activeSeason.grade_level}
                </p>
              ) : (
                <p className="text-sm text-muted-foreground">
                  No league season yet. You can still schedule practices and games, or{' '}
                  <Link to="/settings?tab=teams" className="text-primary underline">choose your league</Link>.
                </p>
              )}
              {activeSeason?.season_start && activeSeason?.season_end && (
                <p className="text-xs text-muted-foreground mt-1">
                  {format(parseISO(activeSeason.season_start), 'MMM d')} - {format(parseISO(activeSeason.season_end), 'MMM d, yyyy')}
                </p>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge variant="outline" className="gap-1" data-testid="count-games">
                <Calendar className="w-3 h-3" />
                {gameCount} Games
              </Badge>
              <Badge variant="outline" className="gap-1" data-testid="count-practices">
                <Dumbbell className="w-3 h-3" />
                {practiceCount} Practices
              </Badge>
              <Badge variant="secondary" className="gap-1">
                <Trophy className="w-3 h-3" />
                {completedGames.length} Completed
              </Badge>
            </div>
          </div>

          {/* Schedule, sync and share actions */}
          <div className="flex flex-wrap gap-2 mt-3 pt-3 border-t border-primary/10">
            <AddEventDialog events={events} leagueSeasonId={activeSeason?.id} teamName={teamName} />
            <CalendarSyncShare
              events={events}
              teamName={teamName}
              seasonName={activeSeason?.league_name ?? 'Season'}
              teamId={currentTeam?.id}
              leagueSeasonId={activeSeason?.id}
            />
          </div>
        </CardContent>
      </Card>

      <SnackSchedulePanel teamId={currentTeam && !currentTeam.id.startsWith('demo-') ? currentTeam.id : null} events={events} />

      <Tabs defaultValue="upcoming" className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="upcoming" className="min-h-[44px] gap-1">
            <Calendar className="w-3.5 h-3.5" />
            Upcoming
          </TabsTrigger>
          <TabsTrigger value="results" className="min-h-[44px] gap-1">
            <Trophy className="w-3.5 h-3.5" />
            Results
          </TabsTrigger>
          <TabsTrigger value="resources" className="min-h-[44px] gap-1">
            <LinkIcon className="w-3.5 h-3.5" />
            Resources
          </TabsTrigger>
        </TabsList>

        <TabsContent value="upcoming" className="mt-4 space-y-3">
          <div className="flex flex-wrap gap-1" role="group" aria-label="Show">
            {([
              ['all', 'All', upcomingGames.length + providerUpcoming.length],
              ['game', 'Games', upcomingGameCount],
              ['practice', 'Practices', upcomingPracticeCount],
            ] as Array<[Kind, string, number]>).map(([id, label, n]) => (
              <button
                key={id}
                type="button"
                onClick={() => setKind(id)}
                aria-pressed={kind === id}
                data-testid={`upcoming-filter-${id}`}
                className={cn('inline-flex min-h-[44px] items-center gap-1 rounded-full border px-3 text-sm', kind === id ? 'border-primary bg-primary text-primary-foreground' : 'bg-background hover:bg-muted')}
              >
                {label} <span className="text-xs opacity-80">{n}</span>
              </button>
            ))}
          </div>
          {upcoming.length === 0 && (kind === 'practice' || providerUpcoming.length === 0) ? (
            <Card>
              <CardContent className="py-8 text-center">
                <Calendar className="w-8 h-8 mx-auto text-muted-foreground mb-2" />
                <p className="text-muted-foreground">Nothing scheduled yet</p>
                <p className="text-xs text-muted-foreground mt-1">Use "Add practice or game" above.</p>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3" data-testid="upcoming-list">
              {kind !== 'practice' && providerUpcoming.map(game => <ProviderGame key={game.id} game={game} teamId={selectedCalendarTeam} />)}
              {upcoming.map(game => (
                <GameCard key={game.id} game={game} variant="upcoming" onCancel={onCancel} onRemove={onRemove} />
              ))}
            </div>
          )}
        </TabsContent>

        <TabsContent value="results" className="mt-4 space-y-3">
          {providerPast.length > 0 && <><h3 className="text-sm font-semibold">Past Zorts games</h3><p className="text-xs text-muted-foreground">Past fixtures are shown here. Scores are not supplied by this calendar feed.</p></>}
          {providerPast.map(game => <ProviderGame key={game.id} game={game} teamId={selectedCalendarTeam} />)}
          {providerPast.length === 0 && completedGames.length === 0 && <p className="text-sm text-muted-foreground">No past games or results for this calendar yet.</p>}
          {Object.entries(eventsByWeek)
            .sort(([a], [b]) => Number(b) - Number(a))
            .map(([week, weekEvents]) => {
              const completed = weekEvents.filter(e => e.status === 'completed');
              if (completed.length === 0) return null;

              return (
                <div key={week} className="mb-6">
                  <h3 className="text-sm font-semibold text-muted-foreground mb-2">
                    Week {week}
                  </h3>
                  <div className="space-y-2">
                    {completed.map(game => (
                      <GameCard key={game.id} game={game} variant="result" />
                    ))}
                  </div>
                </div>
              );
            })}
        </TabsContent>

        <TabsContent value="resources" className="mt-4 space-y-4">
          <Card><CardHeader><CardTitle className="text-base">Selected Zorts calendar</CardTitle></CardHeader><CardContent className="flex flex-wrap gap-4 text-sm">
            <a className="text-primary underline" href={marinHeatFeedUrl(selectedCalendarTeam)}>Calendar feed</a>
            <a className="text-primary underline" href="https://www.zortssports.com/join/league/28398" target="_blank" rel="noopener noreferrer">League schedule and standings</a>
          </CardContent></Card>
          {league && (
            <Card data-testid="registry-links">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">From the league library: {league.name}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2">
                {links.length === 0 && (
                  <p className="text-sm text-muted-foreground">
                    The library has no schedule, standings or calendar link for this league yet. Open the{' '}
                    <a className="text-primary underline" href={league.website} target="_blank" rel="noopener noreferrer">league site</a> to find it.
                  </p>
                )}
                {links.map((l: RegistryLink) => (
                  <div key={l.url} className="flex flex-wrap items-center gap-2 rounded-lg border p-2">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium">{l.title}</p>
                      <p className="text-xs text-muted-foreground">{l.kindLabel}</p>
                    </div>
                    <Button asChild variant="outline" size="sm" className="h-[44px] gap-1">
                      <a href={l.url} target="_blank" rel="noopener noreferrer">Open <ExternalLink className="h-3.5 w-3.5" /></a>
                    </Button>
                    {l.isIcs && (
                      <Button asChild size="sm" className="h-[44px]" data-testid="registry-subscribe">
                        <a href={webcalUrl(l.url)}>Subscribe (webcal)</a>
                      </Button>
                    )}
                    {activeSeason && !savedUrls.has(l.url) && (
                      <Button
                        type="button" variant="ghost" size="sm" className="h-[44px] gap-1"
                        disabled={addResource.isPending}
                        onClick={() => addResource.mutate({ leagueSeasonId: activeSeason.id, name: l.title, url: l.url, resource_type: l.resourceType, description: l.kindLabel })}
                      >
                        <Plus className="h-4 w-4" /> Save to season
                      </Button>
                    )}
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
          <div className="grid gap-2 sm:grid-cols-2">
            {resources.map(resource => (
              <a
                key={resource.id}
                href={resource.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[44px] items-center gap-3 p-3 rounded-lg border bg-card hover:bg-muted/50 transition-colors group"
              >
                <div className="p-2 rounded-lg bg-muted text-muted-foreground group-hover:text-primary transition-colors">
                  {RESOURCE_ICONS[resource.resource_type] || RESOURCE_ICONS.link}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-medium truncate">{resource.name}</p>
                  {resource.description && (
                    <p className="text-xs text-muted-foreground truncate">{resource.description}</p>
                  )}
                </div>
                <ExternalLink className="w-4 h-4 text-muted-foreground group-hover:text-primary" />
              </a>
            ))}
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

interface GameCardProps {
  game: SeasonCalendarEvent;
  variant: 'upcoming' | 'result';
  onCancel?: (e: SeasonCalendarEvent) => void;
  onRemove?: (e: SeasonCalendarEvent) => void;
}

function EventActions({ game, onCancel, onRemove }: Pick<GameCardProps, 'game' | 'onCancel' | 'onRemove'>) {
  if (!onCancel && !onRemove) return null;
  return (
    <div className="mt-2 flex flex-wrap gap-1 border-t pt-2">
      {onCancel && (
        <Button type="button" variant="ghost" size="sm" className="h-[44px] gap-1 text-xs" onClick={() => onCancel(game)}>
          <Ban className="h-3.5 w-3.5" /> {game.is_cancelled ? 'Restore' : 'Cancel'}
        </Button>
      )}
      {onRemove && (
        <Button type="button" variant="ghost" size="sm" className="h-[44px] gap-1 text-xs text-destructive" onClick={() => onRemove(game)} aria-label="Remove event">
          <Trash2 className="h-3.5 w-3.5" /> Remove
        </Button>
      )}
    </div>
  );
}

function GameCard({ game, variant, onCancel, onRemove }: GameCardProps) {
  const isUpcoming = variant === 'upcoming';
  const isGame = (game.event_type || 'game') === 'game';
  const hasScore = game.home_score !== null && game.away_score !== null;

  // Determine winner
  let winner: 'home' | 'away' | 'tie' | null = null;
  if (hasScore) {
    if (game.home_score! > game.away_score!) winner = 'home';
    else if (game.away_score! > game.home_score!) winner = 'away';
    else winner = 'tie';
  }

  const meta = (
    <div className="text-right shrink-0">
      <p className="text-sm font-medium">
        {format(parseISO(game.event_date), 'EEE MMM d')}
      </p>
      {game.event_time && (
        <p className="text-xs text-muted-foreground flex items-center justify-end gap-1">
          <Clock className="w-3 h-3" />
          {game.event_time.slice(0, 5)}
        </p>
      )}
      {game.location && (
        <p className="text-xs text-muted-foreground flex items-center justify-end gap-1 mt-0.5">
          <MapPin className="w-3 h-3" />
          {game.field_name || game.location}
        </p>
      )}
    </div>
  );

  if (!isGame) {
    const label = game.event_type === 'practice' ? 'Practice' : game.event_type === 'tournament' ? 'Tournament' : 'Team event';
    return (
      <Card className={cn('overflow-hidden', game.is_cancelled && 'opacity-60')} data-testid="event-card" data-event-type={game.event_type}>
        <CardContent className="p-3">
          <div className="flex items-center gap-3">
            <div className="flex-1 min-w-0">
              <Badge variant="outline" className="mb-1 gap-1"><Dumbbell className="h-3 w-3" /> {label}</Badge>
              <p className="font-semibold truncate">{game.home_team}</p>
              {game.location && game.field_name && <p className="text-xs text-muted-foreground truncate">{game.location}</p>}
            </div>
            {meta}
          </div>
          {game.is_cancelled && <Badge variant="destructive" className="mt-2 text-xs">CANCELLED</Badge>}
          {game.notes && !game.is_cancelled && <p className="text-xs text-muted-foreground mt-2 pt-2 border-t">{game.notes}</p>}
          {isUpcoming && <EventActions game={game} onCancel={onCancel} onRemove={onRemove} />}
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className={cn(
      "overflow-hidden",
      game.is_cancelled && "opacity-60"
    )} data-testid="event-card" data-event-type="game">
      <CardContent className="p-3">
        <div className="flex items-center gap-3">
          {/* Teams & Score */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className={cn(
                  "font-semibold truncate",
                  winner === 'away' && "text-primary"
                )}>
                  {game.away_team}
                </span>
                {game.mvp_away && (
                  <span className="text-xs text-muted-foreground flex items-center gap-0.5">
                    <Star className="w-3 h-3 text-yellow-500" />
                    {game.mvp_away}
                  </span>
                )}
              </div>
              {hasScore ? (
                <span className={cn(
                  "font-mono font-bold",
                  winner === 'away' ? "text-primary" : "text-muted-foreground"
                )}>
                  {game.away_score}
                </span>
              ) : isUpcoming && (
                <span className="text-xs text-muted-foreground">—</span>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 mt-1">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-xs text-muted-foreground">@</span>
                <span className={cn(
                  "font-semibold truncate",
                  winner === 'home' && "text-primary"
                )}>
                  {game.home_team}
                </span>
                {game.mvp_home && (
                  <span className="text-xs text-muted-foreground flex items-center gap-0.5">
                    <Star className="w-3 h-3 text-yellow-500" />
                    {game.mvp_home}
                  </span>
                )}
              </div>
              {hasScore ? (
                <span className={cn(
                  "font-mono font-bold",
                  winner === 'home' ? "text-primary" : "text-muted-foreground"
                )}>
                  {game.home_score}
                </span>
              ) : isUpcoming && (
                <span className="text-xs text-muted-foreground">—</span>
              )}
            </div>
          </div>

          {meta}
        </div>

        {game.is_cancelled && (
          <Badge variant="destructive" className="mt-2 text-xs">CANCELLED</Badge>
        )}

        {game.notes && !game.is_cancelled && (
          <p className="text-xs text-muted-foreground mt-2 pt-2 border-t">{game.notes}</p>
        )}
        {isUpcoming && <EventActions game={game} onCancel={onCancel} onRemove={onRemove} />}
      </CardContent>
    </Card>
  );
}

function ProviderGame({ game, teamId }: { game: MarinHeatEvent; teamId: string }) {
  return <Card data-testid="zorts-event-card"><CardContent className="p-3 space-y-1">
    <p className="font-semibold">{calendarEventName(game)}</p>
    <p className="text-sm text-muted-foreground">{calendarEventDate(game)}{' \u00b7 '}{game.field_name || game.location}</p>
    {game.is_cancelled && <Badge variant="destructive">Cancelled</Badge>}
    <Button asChild variant="ghost" size="sm" className="min-h-[44px]"><Link to={`/media?calendarEvent=${encodeURIComponent(game.id)}&calendarTeam=${encodeURIComponent(teamId)}`}>Add photos or videos</Link></Button>
  </CardContent></Card>;
}
