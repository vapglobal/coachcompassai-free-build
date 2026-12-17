import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { BookOpen, ExternalLink } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { LeaguePicker } from './LeaguePicker';
import { useVisibleLeagueIndex } from '@/hooks/useLeagues';
import { currentDocument } from '@/lib/leagues/api';
import { seasonsFor } from '@/lib/leagues/search';
import type { League } from '@/lib/leagues/types';

interface TeamLeagueFieldProps {
  slug: string | null;
  season: string | null;
  sport?: string | null;
  onChange: (league: League | null, season: string | null) => void;
}

/** Fallback season labels when a league has no parsed rulebook yet. */
function fallbackSeasons(): string[] {
  const y = new Date().getFullYear();
  return [`${y}-${String(y + 1).slice(2)}`, `${y - 1}-${String(y).slice(2)}`];
}

/** League + season for a team: used on team setup and in Settings > Multi-Team. */
export function TeamLeagueField({ slug, season, sport, onChange }: TeamLeagueFieldProps) {
  const { data: index, isLoading, isError } = useVisibleLeagueIndex();
  const leagues = index?.leagues ?? [];
  const league = leagues.find((l) => l.slug === slug) ?? null;
  const seasons = useMemo(() => {
    const own = league ? seasonsFor(league) : [];
    const all = own.length > 0 ? own : fallbackSeasons();
    return season && !all.includes(season) ? [season, ...all] : all;
  }, [league, season]);

  if (isLoading) return <p className="text-sm text-muted-foreground">Loading league library...</p>;
  if (isError || !index) return <p className="text-sm text-destructive">The league library could not be loaded. Try again in a moment.</p>;

  const choose = (next: League | null) => {
    const seasonList = next ? seasonsFor(next) : [];
    const doc = next ? currentDocument(next) : null;
    onChange(next, next ? (doc?.season ?? seasonList[0] ?? fallbackSeasons()[0]) : null);
  };

  return (
    <div className="space-y-3" data-testid="team-league-field">
      <LeaguePicker leagues={leagues} value={slug} onChange={choose} defaultSport={sport} testId="team-league-picker" />
      {league && (
        <div className="grid gap-2 sm:grid-cols-[10rem_1fr] sm:items-end">
          <div>
            <span className="mb-0.5 block text-xs font-medium text-muted-foreground">Season</span>
            <Select value={season ?? seasons[0]} onValueChange={(v) => onChange(league, v)}>
              <SelectTrigger className="h-[44px] text-base md:text-sm" aria-label="League season" data-testid="team-league-season">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {seasons.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-sm">
            {league.rule_count > 0 ? (
              <Link to={`/rules?league=${league.slug}`} className="inline-flex min-h-[44px] items-center gap-1 text-primary underline-offset-2 hover:underline">
                <BookOpen className="h-4 w-4" /> {league.rule_count} searchable rules
              </Link>
            ) : (
              <span className="text-muted-foreground">Rules not parsed yet: source link only.</span>
            )}
            <a href={league.website} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-[44px] items-center gap-1 text-primary underline-offset-2 hover:underline">
              League site <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
