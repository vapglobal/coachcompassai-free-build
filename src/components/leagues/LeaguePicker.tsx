import { useMemo, useState } from 'react';
import { Check, ChevronsUpDown, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { facetCounts, filterLeagues, sortLeaguesForPicker } from '@/lib/leagues/search';
import { regionLabel, sportLabel } from '@/lib/leagues/tags';
import type { League } from '@/lib/leagues/types';

interface LeaguePickerProps {
  leagues: League[];
  value: string | null;
  onChange: (league: League | null) => void;
  /** start with this sport chip selected (the team's sport) */
  defaultSport?: string | null;
  label?: string;
  testId?: string;
  allowClear?: boolean;
}

function Chip({ active, onClick, children, testId }: { active: boolean; onClick: () => void; children: React.ReactNode; testId?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={active}
      data-testid={testId}
      className={cn(
        'inline-flex min-h-[44px] items-center gap-1 rounded-full border px-3 text-sm',
        active ? 'border-primary bg-primary text-primary-foreground' : 'bg-background hover:bg-muted',
      )}
    >
      {children}
    </button>
  );
}

/**
 * Searchable league combobox with counts by region and sport (owner UI rule: no giant native
 * selects). The counts follow the other active filters, so a chip's number is what it would show.
 */
export function LeaguePicker({ leagues, value, onChange, defaultSport = null, label = 'League', testId = 'league-picker', allowClear = true }: LeaguePickerProps) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [region, setRegion] = useState<string | null>(null);
  const [sport, setSport] = useState<string | null>(defaultSport && leagues.some((l) => l.sports.includes(defaultSport)) ? defaultSport : null);

  const selected = leagues.find((l) => l.slug === value) ?? null;
  const filter = { q, region, sport };
  const facets = useMemo(() => facetCounts(leagues, filter), [leagues, q, region, sport]); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = useMemo(() => sortLeaguesForPicker(filterLeagues(leagues, filter)), [leagues, q, region, sport]); // eslint-disable-line react-hooks/exhaustive-deps

  const pick = (l: League | null) => {
    onChange(l);
    setOpen(false);
  };

  return (
    <div className="min-w-0">
      <span className="mb-0.5 block text-xs font-medium text-muted-foreground">{label}</span>
      <div className="flex gap-1">
        <Popover open={open} onOpenChange={setOpen}>
          <PopoverTrigger asChild>
            <Button
              type="button"
              variant="outline"
              role="combobox"
              aria-expanded={open}
              aria-label={`${label}: ${selected ? selected.name : 'none chosen'}`}
              data-testid={testId}
              className={cn('h-[44px] min-w-0 flex-1 justify-between gap-1 px-3 text-left text-base font-normal md:text-sm', selected && 'border-primary bg-primary/5')}
            >
              <span className="truncate">{selected ? selected.name : `Choose a ${label.toLowerCase()} (${leagues.length})`}</span>
              <ChevronsUpDown className="h-4 w-4 shrink-0 opacity-50" />
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-[min(26rem,calc(100vw-1.5rem))] p-0" align="start">
            <Command shouldFilter={false}>
              <CommandInput
                value={q}
                onValueChange={setQ}
                placeholder="Search by name, city or governing body"
                className="h-[44px] text-base md:text-sm"
                data-testid={`${testId}-search`}
              />
              <div className="space-y-1 border-b px-2 py-2" data-testid={`${testId}-facets`}>
                <div className="flex flex-wrap gap-1" role="group" aria-label="Region">
                  <Chip active={region === null} onClick={() => setRegion(null)} testId={`${testId}-region-all`}>
                    All regions <span className="text-xs opacity-80">{facets.regions.reduce((n, r) => n + r.count, 0)}</span>
                  </Chip>
                  {facets.regions.map((r) => (
                    <Chip key={r.value} active={region === r.value} onClick={() => setRegion(region === r.value ? null : r.value)} testId={`${testId}-region-${r.value}`}>
                      {regionLabel(r.value)} <span className="text-xs opacity-80">{r.count}</span>
                    </Chip>
                  ))}
                </div>
                <div className="flex flex-wrap gap-1" role="group" aria-label="Sport">
                  <Chip active={sport === null} onClick={() => setSport(null)} testId={`${testId}-sport-all`}>
                    All sports
                  </Chip>
                  {facets.sports.map((s) => (
                    <Chip key={s.value} active={sport === s.value} onClick={() => setSport(sport === s.value ? null : s.value)} testId={`${testId}-sport-${s.value}`}>
                      {sportLabel(s.value)} <span className="text-xs opacity-80">{s.count}</span>
                    </Chip>
                  ))}
                </div>
              </div>
              <CommandList className="max-h-72">
                <CommandEmpty>No league matches. Clear a filter or search a city.</CommandEmpty>
                <CommandGroup heading={`${facets.total} league${facets.total === 1 ? '' : 's'}`}>
                  {shown.map((l) => (
                    <CommandItem key={l.slug} value={l.slug} onSelect={() => pick(l)} className="min-h-[44px] items-start gap-2" data-testid={`${testId}-option-${l.slug}`}>
                      <Check className={cn('mt-1 h-4 w-4 shrink-0', value === l.slug ? 'opacity-100' : 'opacity-0')} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-sm font-medium">{l.name}</span>
                        <span className="block truncate text-xs text-muted-foreground">
                          {[l.city ?? l.subregion, regionLabel(l.region), l.sports.map(sportLabel).join(', ')].filter(Boolean).join(' - ')}
                        </span>
                      </span>
                      {l.rule_count > 0 ? (
                        <Badge variant="secondary" className="shrink-0 text-xs" aria-label={`${l.rule_count} rules searchable`}>{l.rule_count}</Badge>
                      ) : (
                        <span className="shrink-0 text-[10px] text-muted-foreground">link only</span>
                      )}
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
            </Command>
          </PopoverContent>
        </Popover>
        {allowClear && selected && (
          <Button type="button" variant="outline" size="icon" className="h-[44px] w-[44px] shrink-0" onClick={() => pick(null)} aria-label="Clear league" data-testid={`${testId}-clear`}>
            <X className="h-4 w-4" />
          </Button>
        )}
      </div>
    </div>
  );
}
