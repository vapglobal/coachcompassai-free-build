import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Command, CommandInput, CommandList, CommandEmpty, CommandGroup, CommandItem } from '@/components/ui/command';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { usePlayers } from '@/hooks/usePlayers';
import { usePlays, useFormations } from '@/hooks/usePlaybook';
import { usePracticePlans } from '@/hooks/usePracticePlans';
import { useContentVisibility } from '@/hooks/useContentVisibility';
import { useAuth } from '@/contexts/AuthContext';
import { ChevronRight, ClipboardList, Dumbbell, FileText, PlayCircle, Search, Target, Timer, Trophy, User } from 'lucide-react';
import { useTeamBenchmarks } from '@/hooks/usePlayerBenchmarks';
import { BENCHMARK_TESTS } from '@/data/benchmarkLibrary';
import { testDisplayName } from '@/lib/stopwatch';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { isHiddenInDemo } from '@/lib/demoTeam';
import { buildCatalog } from '@/lib/drillCatalog';
import { loadCustomDrills } from '@/lib/drillStore';
import { drillBookKey } from '@/lib/contentVisibility/registry';
import { copyPlan, prebuiltPlans } from '@/lib/practicePlans';
import {
  KIND_LABELS, KIND_ORDER, searchAll, totalHits, type PageEntry, type SearchHit, type SearchKind,
} from '@/lib/globalSearch';

const PAGES: PageEntry[] = [
  { id: 'dashboard', title: 'Dashboard', subtitle: 'Home', href: '/' },
  { id: 'drills', title: 'Drills', subtitle: 'Drill library and drill board', href: '/drills', keywords: 'practice skills agility' },
  { id: 'plans', title: 'Practice plans', subtitle: 'Build, reorder, print and share a practice', href: '/drills?plans=1', keywords: 'practice plan builder schedule drills' },
  { id: 'practice', title: 'Practice summaries', subtitle: 'Recaps and drill suggestions', href: '/practice' },
  { id: 'gameday', title: 'Game Day', subtitle: 'Start Game, live plays, lineups', href: '/gameday', keywords: 'start game live countdown end play lineups depth chart' },
  { id: 'gameplan', title: 'Game plan', subtitle: 'Game plan builder', href: '/gameplan' },
  { id: 'whiteboard', title: 'Whiteboard', subtitle: 'Plays and playbook', href: '/whiteboard', keywords: 'playbook formations' },
  { id: 'roster', title: 'Roster', subtitle: 'Players and management', href: '/roster' },
  { id: 'skills', title: 'Player skills', subtitle: 'Ratings', href: '/skills' },
  { id: 'benchmarks', title: 'Benchmarks', subtitle: 'Timed tests and player progress', href: '/benchmarks', keywords: '40 yard dash shuttle cone combine' },
  { id: 'stats', title: 'Stat Tracker', subtitle: 'Game stats', href: '/stats' },
  { id: 'calendar', title: 'Season Calendar', subtitle: 'Schedule', href: '/calendar' },
  { id: 'games', title: 'Game History', subtitle: 'Past games', href: '/games' },
  { id: 'analytics', title: 'Analytics', subtitle: 'Trends', href: '/analytics' },
  { id: 'media', title: 'Media Hub', subtitle: 'Photos and videos', href: '/media' },
  { id: 'rules', title: 'Rules Reference', subtitle: 'Rulebook', href: '/rules' },
  { id: 'members', title: 'Members and invites', subtitle: 'Coaches and parents', href: '/team/members' },
  { id: 'data', title: 'Data Hub', subtitle: 'Tables', href: '/data' },
  { id: 'settings', title: 'Settings', subtitle: 'Team and app settings', href: '/settings' },
  { id: 'account', title: 'Account', subtitle: 'Your sign-in and profile', href: '/account' },
  { id: 'help', title: 'Help', subtitle: 'Guides and support', href: '/help' },
];

const COACH_KINDS: SearchKind[] = ['drill', 'plan', 'skill', 'play', 'record'];
const PREVIEW = 5;
const TAB_LIMIT = 150;

const KIND_ICON: Record<SearchKind, React.ReactNode> = {
  drill: <Dumbbell className="h-4 w-4" />,
  plan: <ClipboardList className="h-4 w-4" />,
  skill: <Target className="h-4 w-4" />,
  player: <User className="h-4 w-4" />,
  play: <PlayCircle className="h-4 w-4" />,
  test: <Timer className="h-4 w-4" />,
  record: <Trophy className="h-4 w-4" />,
  page: <FileText className="h-4 w-4" />,
};

/**
 * The one app search. A magnifying glass that is always in the top bar (a box with the shortcut on
 * wide screens), opened with a tap or Ctrl/Cmd+K. Results are split into tabs with counts:
 * drills, practice plans, skills, the team's players and playbook, and app pages.
 */
export function GlobalSearch() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'k' && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    document.addEventListener('keydown', down);
    return () => document.removeEventListener('keydown', down);
  }, []);

  return (
    <>
      <Button
        variant="outline"
        size="sm"
        onClick={() => setOpen(true)}
        aria-label="Search"
        data-testid="global-search-button"
        className="h-11 w-11 justify-center gap-2 border-border/50 p-0 text-muted-foreground hover:bg-muted xl:h-8 xl:w-full xl:justify-start xl:px-3"
      >
        <Search className="h-5 w-5 xl:h-3.5 xl:w-3.5" />
        <span className="hidden text-xs xl:inline">Search...</span>
        <kbd className="ml-auto hidden h-5 select-none items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium text-muted-foreground xl:inline-flex">
          Ctrl K
        </kbd>
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="top-[4vh] max-h-[92vh] w-[96vw] max-w-xl translate-y-0 gap-0 overflow-hidden p-0 sm:top-[10vh]">
          <DialogTitle className="sr-only">Search CoachCompass</DialogTitle>
          <DialogDescription className="sr-only">Search drills, practice plans, skills, players, plays and pages.</DialogDescription>
          {open && <SearchPanel onClose={() => setOpen(false)} />}
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Mounted only while the search is open, so closed search costs no data loading. */
function SearchPanel({ onClose }: { onClose: () => void }) {
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<SearchKind | 'all'>('all');
  const navigate = useNavigate();
  const { isCoach } = useAuth();
  const { players } = usePlayers();
  const { data: plays = [] } = usePlays();
  const { data: formations = [] } = useFormations();
  const { plans: savedPlans } = usePracticePlans();
  const { isVisible } = useContentVisibility();
  const { rows: benchRows } = useTeamBenchmarks();

  const sources = useMemo(() => ({
    drills: isCoach ? buildCatalog(loadCustomDrills()).filter((d) => d.custom || isVisible('drill_book', drillBookKey(d.sport))) : [],
    plans: isCoach ? [...savedPlans, ...prebuiltPlans()] : [],
    players: players ?? [],
    plays: isCoach
      ? [...plays.map((p) => ({ id: p.id, name: p.name, play_type: p.play_type, category: p.category })),
        ...formations.map((f) => ({ id: f.id, name: f.name, play_type: f.play_type, formation: true }))]
      : [],
    pages: PAGES.filter((p) => !isHiddenInDemo(p.href.split('?')[0])),
    tests: BENCHMARK_TESTS.map((t) => ({ key: t.key, name: t.name, unit: t.unit, category: t.category })),
    records: isCoach ? benchRows.map((r) => {
      const p = (players ?? []).find((x) => x.id === r.player_id);
      return {
        id: r.id, playerId: r.player_id, playerName: p ? `${p.name} ${p.last_name ?? ''}`.trim() : 'Player',
        testKey: r.test_key, testName: testDisplayName(r.test_key, BENCHMARK_TESTS), value: r.value, unit: r.unit,
        status: r.status, recordedAt: r.recorded_at,
      };
    }) : [],
  }), [isCoach, isVisible, savedPlans, players, plays, formations, benchRows]);

  const results = useMemo(() => searchAll(sources, query), [sources, query]);
  const kinds = useMemo(() => KIND_ORDER.filter((k) => isCoach || !COACH_KINDS.includes(k)), [isCoach]);
  const total = totalHits(results);

  const select = useCallback(async (hit: SearchHit) => {
    if (hit.plan) {
      // Open the planner on this plan (a ready-made plan opens as an editable copy).
      const { setPlannerDraft } = await import('@/components/drills/PlannerInner');
      setPlannerDraft(hit.plan.prebuilt ? copyPlan(hit.plan) : hit.plan);
      navigate(`/drills?plans=1&n=${Date.now()}`);
    } else {
      navigate(hit.href);
    }
    onClose();
  }, [navigate, onClose]);

  const shown = tab === 'all' ? kinds : [tab];
  const empty = shown.every((k) => results[k].length === 0);

  return (
    <Command shouldFilter={false} className="rounded-lg border-0" data-testid="global-search">
      <CommandInput
        placeholder="Search players, 10/20/40 times, drills..."
        value={query}
        onValueChange={setQuery}
        className="h-12 text-base"
        autoFocus
      />
      <div role="tablist" aria-label="Result type" className="flex shrink-0 gap-1.5 overflow-x-auto border-b px-2 py-2">
        {(['all', ...kinds] as Array<SearchKind | 'all'>).map((k) => {
          const count = k === 'all' ? total : results[k].length;
          const active = tab === k;
          return (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={active}
              data-testid={`search-tab-${k}`}
              onClick={() => setTab(k)}
              className={cn(
                'inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-sm font-medium transition-colors sm:min-h-9',
                active ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background text-muted-foreground hover:bg-muted',
                !active && count === 0 && 'opacity-50',
              )}
            >
              {k === 'all' ? 'All' : KIND_LABELS[k]}
              <span className={cn('rounded-full px-1.5 text-xs tabular-nums', active ? 'bg-primary-foreground/20' : 'bg-muted')}>{count}</span>
            </button>
          );
        })}
      </div>
      <CommandList className="max-h-[min(62vh,560px)]">
        {empty && <CommandEmpty>No results{query ? ` for "${query}"` : ''}.</CommandEmpty>}
        {shown.map((k) => {
          const hits = results[k];
          if (hits.length === 0) return null;
          const limit = tab === 'all' ? PREVIEW : TAB_LIMIT;
          return (
            <CommandGroup key={k} heading={`${KIND_LABELS[k]} (${hits.length})`}>
              {hits.slice(0, limit).map((hit) => (
                <CommandItem
                  key={hit.key}
                  value={hit.key}
                  onSelect={() => { void select(hit); }}
                  data-testid={`search-hit-${hit.kind}`}
                  className="flex min-h-11 cursor-pointer items-center gap-3 px-3 py-2"
                >
                  <div className={cn(
                    'flex h-8 w-8 shrink-0 items-center justify-center bg-muted text-xs font-bold',
                    hit.kind === 'player' ? 'rounded-full bg-primary/20 text-primary' : 'rounded-lg',
                  )}>
                    {hit.kind === 'player' && hit.badge ? hit.badge : KIND_ICON[hit.kind]}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{hit.title}</div>
                    {hit.subtitle && <div className="truncate text-xs text-muted-foreground">{hit.subtitle}</div>}
                  </div>
                </CommandItem>
              ))}
              {tab === 'all' && hits.length > PREVIEW && (
                <CommandItem
                  value={`more-${k}`}
                  onSelect={() => setTab(k)}
                  data-testid={`search-more-${k}`}
                  className="flex min-h-11 cursor-pointer items-center gap-1 px-3 py-2 text-sm font-medium text-primary"
                >
                  Show all {hits.length} {KIND_LABELS[k].toLowerCase()} <ChevronRight className="h-4 w-4" />
                </CommandItem>
              )}
            </CommandGroup>
          );
        })}
      </CommandList>
    </Command>
  );
}
