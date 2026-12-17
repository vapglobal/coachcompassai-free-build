import { useEffect, useMemo, useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { ArrowUpDown, Check, ChevronsUpDown, ExternalLink, HelpCircle, Plus, Timer, Trash2 } from 'lucide-react';
import { StopwatchScreen } from '@/components/stopwatch/StopwatchScreen';
import { mergeRounds } from '@/lib/stopwatch';
import { toast } from 'sonner';
import type { BenchmarkTest } from '@/data/benchmarkLibrary';
import { useTeamBenchmarks } from '@/hooks/usePlayerBenchmarks';
import { useCurrentTeam } from '@/hooks/useTeams';
import { MultiPick } from '@/components/calendar/MultiPick';
import { cn } from '@/lib/utils';
import {
  TEST_SORT_LABELS, UNIT_CHOICES, bestOf, buildRoundRows, countPlayersWithRounds, customTestFrom, filterAndSortTests,
  loadCustomTests, parseRound, saveCustomTest, toRecorderTest, type RecorderTest, type TestSort,
} from '@/lib/benchmarkRecorder';

interface PlayerLite { id: string; name: string; last_name?: string | null; jersey_number?: number | string | null }

interface Props {
  open: boolean;
  onDone: () => void;
  /** Every player the coach may record for. */
  players: PlayerLite[];
  /** Players picked when the recorder opens (e.g. the ones still missing results). Default: everyone. */
  preselect?: string[];
  tests: BenchmarkTest[];
}

const SORTS: TestSort[] = ['core', 'name', 'type'];
const fullName = (p: PlayerLite) => `${p.name} ${p.last_name ?? ''}`.trim();

/**
 * Benchmark recorder. Pick any players (searchable, multi-select), pick one test (searchable, sortable, or
 * the coach's own), type as many rounds per player as were run (the + adds a round), and save. Nothing is
 * mandatory: a player with no round typed is skipped, and the recorder can be reopened at any time.
 */
export function BenchmarkWizard({ open, onDone, players, preselect, tests }: Props) {
  const { save } = useTeamBenchmarks();
  const { currentTeam } = useCurrentTeam();
  const teamId = currentTeam?.id;

  const [picked, setPicked] = useState<string[]>([]);
  const [custom, setCustom] = useState<RecorderTest[]>([]);
  const [testKey, setTestKey] = useState<string>('');
  const [testOpen, setTestOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<TestSort>('core');
  const [rounds, setRounds] = useState<Record<string, string[]>>({});
  const [adding, setAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [newUnit, setNewUnit] = useState<string>('s');
  // "Time it": the full-screen stopwatch takes over, then hands its times back into the round boxes below.
  const [timing, setTiming] = useState(false);

  const allTests = useMemo(() => [...custom, ...tests.map(toRecorderTest)], [custom, tests]);
  const shownTests = useMemo(() => filterAndSortTests(allTests, query, sort), [allTests, query, sort]);
  const test = allTests.find((t) => t.key === testKey) ?? null;

  useEffect(() => {
    if (!open) return;
    setPicked(preselect && preselect.length > 0 ? preselect : players.map((p) => p.id));
    setCustom(loadCustomTests(teamId));
    setRounds({});
    setQuery('');
    setAdding(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, teamId]);

  // Start on the first test so the coach can type straight away.
  useEffect(() => {
    if (open && !testKey && allTests.length > 0) setTestKey(filterAndSortTests(allTests, '', 'core')[0].key);
  }, [open, testKey, allTests]);

  const pickedPlayers = players.filter((p) => picked.includes(p.id));
  const ready = countPlayersWithRounds(rounds, picked);

  const setRound = (pid: string, i: number, text: string) =>
    setRounds((prev) => {
      const list = [...(prev[pid] ?? [''])];
      list[i] = text;
      return { ...prev, [pid]: list };
    });
  const addRound = (pid: string) => setRounds((prev) => ({ ...prev, [pid]: [...(prev[pid] ?? ['']), ''] }));
  const addRoundForAll = () =>
    setRounds((prev) => {
      const next = { ...prev };
      for (const pid of picked) next[pid] = [...(prev[pid] ?? ['']), ''];
      return next;
    });
  const removeRound = (pid: string, i: number) =>
    setRounds((prev) => {
      const list = (prev[pid] ?? ['']).filter((_, j) => j !== i);
      return { ...prev, [pid]: list.length > 0 ? list : [''] };
    });

  const chooseTest = (key: string) => { setTestKey(key); setRounds({}); setTestOpen(false); setQuery(''); };

  const addCustom = () => {
    const t = customTestFrom(newName, newUnit);
    if (!t) { toast.error('Give the test a name'); return; }
    setCustom(saveCustomTest(teamId, t));
    setNewName('');
    setAdding(false);
    chooseTest(t.key);
    toast.success(`Added "${t.name}"`);
  };

  const submit = async () => {
    if (!test) return;
    const rows = buildRoundRows(test, rounds, picked);
    if (rows.length === 0) { toast.error('Type at least one result first'); return; }
    try {
      await save.mutateAsync(rows);
      toast.success(`Saved ${test.name} for ${ready} player${ready === 1 ? '' : 's'}`);
      setRounds({});
    } catch (err) {
      toast.error('Could not save: ' + (err as Error).message);
    }
  };

  return (
    <>
    {open && timing && test && (
      <StopwatchScreen
        players={players} tests={tests} initialPlayerIds={picked} initialTestKey={test.key}
        onClose={() => setTiming(false)}
        onHandBack={(timed, timedTest) => {
          // The coach may have switched test (or added their own) on the stopwatch: follow them.
          if (timedTest.key !== test.key) { setCustom(loadCustomTests(teamId)); setTestKey(timedTest.key); setRounds(timed); }
          else setRounds((prev) => mergeRounds(prev, timed));
          setPicked((prev) => [...prev, ...Object.keys(timed).filter((id) => !prev.includes(id))]);
          setTiming(false);
        }}
      />
    )}
    <Dialog open={open && !timing} onOpenChange={(o) => { if (!o) onDone(); }}>
      <DialogContent className="flex max-h-[92dvh] w-[96vw] max-w-2xl flex-col gap-3 overflow-hidden p-4" data-testid="benchmark-recorder">
        <DialogHeader className="space-y-1 text-left">
          <DialogTitle className="text-xl font-black leading-tight">Record benchmarks</DialogTitle>
          <DialogDescription className="leading-tight">
            Pick players and a test, type the results. Skip anyone or anything; you can come back any time.
          </DialogDescription>
        </DialogHeader>

        <div className="grid shrink-0 gap-3 sm:grid-cols-2">
          <MultiPick
            label="Players"
            placeholder="Pick players"
            options={players.map((p) => ({ value: p.id, label: fullName(p), hint: p.jersey_number != null && p.jersey_number !== '' ? `#${p.jersey_number}` : undefined }))}
            value={picked}
            onChange={setPicked}
            testId="recorder-players"
            emptyText="No player matches."
          />

          <div className="min-w-0">
            <span className="mb-1 block text-sm font-medium">Test</span>
            <Popover open={testOpen} onOpenChange={setTestOpen}>
              <PopoverTrigger asChild>
                <Button type="button" variant="outline" role="combobox" aria-expanded={testOpen} aria-label="Test"
                  className="h-[44px] w-full justify-between text-base font-normal md:text-sm" data-testid="recorder-test">
                  <span className="truncate">{test ? test.name : 'Pick a test'}</span>
                  <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-[--radix-popover-trigger-width] min-w-[17rem] p-0" align="start">
                <Command shouldFilter={false}>
                  <CommandInput placeholder="Search tests" className="text-base md:text-sm" value={query} onValueChange={setQuery} />
                  <button
                    type="button"
                    className="flex min-h-11 w-full items-center gap-2 border-b px-3 text-left text-sm text-muted-foreground"
                    data-testid="recorder-sort"
                    onClick={() => setSort(SORTS[(SORTS.indexOf(sort) + 1) % SORTS.length])}
                  >
                    <ArrowUpDown className="h-4 w-4" /> Sorted: {TEST_SORT_LABELS[sort]}
                  </button>
                  <CommandList className="max-h-64">
                    <CommandEmpty>No test matches.</CommandEmpty>
                    <CommandGroup>
                      {shownTests.map((t) => (
                        <CommandItem key={t.key} value={t.key} onSelect={() => chooseTest(t.key)} className="min-h-[44px]" data-testid={`recorder-test-${t.key}`}>
                          <Check className={cn('mr-2 h-4 w-4', t.key === testKey ? 'opacity-100' : 'opacity-0')} />
                          <span className="flex-1 truncate">{t.name}</span>
                          <span className="ml-2 text-xs text-muted-foreground">{t.custom ? 'mine' : t.category} · {t.unit}</span>
                        </CommandItem>
                      ))}
                    </CommandGroup>
                  </CommandList>
                  <button
                    type="button"
                    className="flex min-h-11 w-full items-center gap-2 border-t px-3 text-left text-sm font-semibold text-primary"
                    data-testid="recorder-add-custom"
                    onClick={() => { setAdding(true); setTestOpen(false); setNewName(query); }}
                  >
                    <Plus className="h-4 w-4" /> Add my own test{query ? `: "${query}"` : ''}
                  </button>
                </Command>
              </PopoverContent>
            </Popover>
          </div>
        </div>

        {adding && (
          <div className="shrink-0 space-y-2 rounded-lg border border-primary/40 bg-primary/5 p-3" data-testid="recorder-custom-form">
            <p className="text-sm font-semibold">My own test</p>
            <Input aria-label="Test name" placeholder="For example: 20-yard dash" className="h-11 text-base" value={newName} onChange={(e) => setNewName(e.target.value)} autoFocus />
            <div className="flex flex-wrap gap-1.5">
              {UNIT_CHOICES.map((u) => (
                <Button key={u.unit} type="button" size="sm" variant={newUnit === u.unit ? 'default' : 'outline'} className="h-10" onClick={() => setNewUnit(u.unit)} title={u.label}>
                  {u.unit}
                </Button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">{UNIT_CHOICES.find((u) => u.unit === newUnit)?.label}</p>
            <div className="flex gap-2">
              <Button type="button" className="h-11" onClick={addCustom} data-testid="recorder-custom-save">Add test</Button>
              <Button type="button" variant="ghost" className="h-11" onClick={() => setAdding(false)}>Cancel</Button>
            </div>
          </div>
        )}

        {test && (
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-muted-foreground">
              <span className="font-semibold text-foreground">{test.name}</span> · {test.lowerIsBetter ? 'lower is better' : 'higher is better'} · {test.unit}
            </p>
            {test.unit === 's' && (
              <Button type="button" size="sm" className="h-12 gap-1" onClick={() => setTiming(true)} disabled={picked.length === 0} data-testid="recorder-time-it">
                <Timer className="h-4 w-4" /> Time it
              </Button>
            )}
            <Button type="button" variant="outline" size="sm" className="h-10 gap-1" onClick={addRoundForAll} disabled={picked.length === 0} data-testid="recorder-round-all">
              <Plus className="h-4 w-4" /> Round for everyone
            </Button>
          </div>
        )}
        {test?.help && (
          <Collapsible className="shrink-0">
            <CollapsibleTrigger className="inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-primary">
              <HelpCircle className="h-4 w-4" /> How to run this test
            </CollapsibleTrigger>
            <CollapsibleContent className="space-y-1 text-sm leading-tight text-muted-foreground">
              <p><span className="font-semibold text-foreground">Equipment:</span> {test.help.equipment}</p>
              <p><span className="font-semibold text-foreground">Setup:</span> {test.help.setup}</p>
              <p><span className="font-semibold text-foreground">Scoring:</span> {test.help.howToScore}</p>
              <a href={test.help.source.url} target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center gap-1 text-primary underline">
                {test.help.source.label} <ExternalLink className="h-3 w-3" />
              </a>
            </CollapsibleContent>
          </Collapsible>
        )}

        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto pr-0.5" data-testid="recorder-rows">
          {pickedPlayers.length === 0 && <p className="py-6 text-center text-sm text-muted-foreground">Pick one or more players above.</p>}
          {test && pickedPlayers.map((p) => {
            const list = rounds[p.id] ?? [''];
            const values = list.map(parseRound).filter((v): v is number => v !== null);
            const best = bestOf(values, test.lowerIsBetter);
            return (
              <div key={p.id} className="rounded-lg border border-border bg-card p-2" data-testid={`recorder-row-${p.id}`}>
                <div className="flex items-center justify-between gap-2">
                  <p className="min-w-0 truncate text-sm font-bold">{fullName(p)}</p>
                  {best !== null && values.length > 1 && <span className="shrink-0 text-xs text-muted-foreground">best {best} {test.unit}</span>}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  {list.map((text, i) => (
                    <div key={i} className="relative">
                      <Input
                        inputMode="decimal"
                        aria-label={`${fullName(p)} round ${i + 1}`}
                        placeholder={list.length > 1 ? `#${i + 1}` : test.unit}
                        className="h-11 w-[5.25rem] text-base"
                        value={text}
                        onChange={(e) => setRound(p.id, i, e.target.value)}
                      />
                      {list.length > 1 && (
                        <button type="button" aria-label={`Remove round ${i + 1} for ${fullName(p)}`} className="absolute -right-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full border bg-background text-muted-foreground" onClick={() => removeRound(p.id, i)}>
                          <Trash2 className="h-3 w-3" />
                        </button>
                      )}
                    </div>
                  ))}
                  <Button type="button" variant="outline" size="icon" className="h-11 w-11" aria-label={`Add a round for ${fullName(p)}`} data-testid={`recorder-add-round-${p.id}`} onClick={() => addRound(p.id)}>
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex shrink-0 items-center justify-between gap-2 border-t pt-3">
          <Button variant="outline" className="h-11" onClick={onDone}>Done</Button>
          <Button className="h-11" onClick={submit} disabled={!test || ready === 0 || save.isPending} data-testid="recorder-save">
            {ready === 0 ? 'Save' : `Save ${ready} player${ready === 1 ? '' : 's'}`}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
    </>
  );
}
