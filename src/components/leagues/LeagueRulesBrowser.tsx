import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { BookOpen, ChevronDown, Copy, ExternalLink, FileText, Search, X } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useIsMobile } from '@/hooks/use-mobile';
import { useVisibleLeagueIndex, useLeagueRules, useTeamLeague } from '@/hooks/useLeagues';
import { currentDocument, inlinePdfFor, type InlinePdf } from '@/lib/leagues/api';
import { changesFor, groupBySection, highlightParts, searchRuleUnits, seasonsFor, tagCounts } from '@/lib/leagues/search';
import { regionLabel, sportLabel, tagLabel } from '@/lib/leagues/tags';
import type { League, RuleUnit } from '@/lib/leagues/types';
import { publicOrigin } from '@/lib/publicOrigin';
import { cn } from '@/lib/utils';
import { LeaguePicker } from './LeaguePicker';
import { PdfInlineViewer } from './PdfInlineViewer';

const PAGE_SIZE = 40;

function Highlighted({ text, q }: { text: string; q: string }) {
  return (
    <>
      {highlightParts(text, q).map((p, i) =>
        p.hit ? <mark key={i} className="rounded bg-amber-200/70 px-0.5 text-foreground dark:bg-amber-500/40">{p.text}</mark> : <span key={i}>{p.text}</span>,
      )}
    </>
  );
}

interface RuleCardProps {
  league: League;
  unit: RuleUnit;
  q: string;
  focused: boolean;
  onOpenPdf: (pdf: InlinePdf, page: number | null, pageCount: number | null) => void;
}

function RuleCard({ league, unit, q, focused, onOpenPdf }: RuleCardProps) {
  const doc = league.documents.find((d) => d.document_id === unit.d) ?? null;
  const pdf = inlinePdfFor(league, doc, doc?.doc_type === 'pdf' ? unit.page : null);
  const sourceUrl = doc?.source_url ?? league.website;
  const link = `${publicOrigin()}/rules?league=${league.slug}&rule=${unit.id}`;

  return (
    <div
      id={`rule-${unit.id}`}
      data-testid="rule-card"
      className={cn('rounded-lg border bg-card p-3', focused && 'ring-2 ring-primary')}
    >
      {unit.heading && <p className="mb-1 text-sm font-semibold">{unit.heading}</p>}
      <p className="whitespace-pre-line text-sm leading-relaxed text-foreground/90">
        <Highlighted text={unit.text} q={q} />
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        {unit.tags.slice(0, 5).map((t) => (
          <Badge key={t} variant="outline" className="text-[11px]">{tagLabel(t)}</Badge>
        ))}
        {unit.age && <Badge variant="secondary" className="text-[11px]">{unit.age}</Badge>}
        {unit.season && <Badge variant="secondary" className="text-[11px]">{unit.season}</Badge>}
        {unit.page != null && <span className="text-xs text-muted-foreground">page {unit.page}</span>}
      </div>
      <div className="mt-2 flex flex-wrap gap-1">
        {pdf && (
          <Button type="button" variant="outline" size="sm" className="h-[44px] gap-1" onClick={() => onOpenPdf(pdf, doc?.doc_type === 'pdf' ? unit.page : null, doc?.page_count ?? null)} data-testid="rule-open-pdf">
            <FileText className="h-4 w-4" /> {doc?.doc_type === 'pdf' && unit.page ? `PDF page ${unit.page}` : 'Open PDF inline'}
          </Button>
        )}
        <Button asChild variant="outline" size="sm" className="h-[44px] gap-1">
          <a href={sourceUrl} target="_blank" rel="noopener noreferrer" data-testid="rule-source-link">Source <ExternalLink className="h-3.5 w-3.5" /></a>
        </Button>
        <Button
          type="button" variant="ghost" size="sm" className="h-[44px] gap-1"
          onClick={() => { void navigator.clipboard?.writeText(link); toast.success('Link to this rule copied'); }}
          aria-label="Copy link to this rule"
        >
          <Copy className="h-4 w-4" /> Copy link
        </Button>
      </div>
    </div>
  );
}

/** Rules page "League library" tab: pick a league, search its rules, open the real PDF, follow the source. */
export function LeagueRulesBrowser() {
  const [params, setParams] = useSearchParams();
  const isMobile = useIsMobile();
  const { data: index, isLoading, isError } = useVisibleLeagueIndex();
  const { league: teamLeague, season: teamSeason, team } = useTeamLeague();

  const slug = params.get('league') ?? teamLeague?.slug ?? null;
  const focusRule = Number(params.get('rule')) || null;
  const league = index?.leagues.find((l) => l.slug === slug) ?? null;
  const { data: loaded, isLoading: rulesLoading } = useLeagueRules(league?.rule_count ? league.slug : null);
  const units = loaded?.units ?? [];

  const [q, setQ] = useState(params.get('q') ?? '');
  const [tags, setTags] = useState<string[]>(params.get('tag') ? [params.get('tag') as string] : []);
  const [season, setSeason] = useState<string | null>(null);
  const [filtersOpen, setFiltersOpen] = useState<boolean | null>(null);
  const [shown, setShown] = useState(PAGE_SIZE);
  const [viewer, setViewer] = useState<{ pdf: InlinePdf; page: number | null; pageCount: number | null } | null>(null);

  const seasons = league ? seasonsFor(league) : [];
  useEffect(() => {
    if (!league) return;
    const seasonList = seasonsFor(league);
    setSeason(teamSeason && seasonList.includes(teamSeason) && teamLeague?.slug === league.slug ? teamSeason : null);
    setShown(PAGE_SIZE);
  }, [league?.slug]); // eslint-disable-line react-hooks/exhaustive-deps

  const open = filtersOpen ?? !isMobile;
  const hits = useMemo(() => searchRuleUnits(units, { q, tags, season }), [units, q, tags, season]);
  const counts = useMemo(() => tagCounts(units, { q, season }), [units, q, season]);
  const visible = hits.slice(0, Math.max(shown, focusRule ? hits.findIndex((h) => h.unit.id === focusRule) + 1 : 0));
  const groups = useMemo(() => groupBySection(visible), [visible]);
  const changes = league && index ? changesFor(index.changes, league.slug) : [];

  useEffect(() => {
    if (!focusRule || rulesLoading) return;
    const el = document.getElementById(`rule-${focusRule}`);
    el?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [focusRule, rulesLoading, units.length]);

  const pickLeague = (next: League | null) => {
    const p = new URLSearchParams(params);
    if (next) p.set('league', next.slug); else p.delete('league');
    p.delete('rule');
    setParams(p, { replace: true });
    setTags([]);
    setQ('');
  };

  const toggleTag = (t: string) => setTags((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t]));

  if (isLoading) return <p className="p-4 text-sm text-muted-foreground">Loading the league library...</p>;
  if (isError || !index) return <p className="p-4 text-sm text-destructive">The league library could not be loaded. Check your connection and reopen this tab.</p>;

  const doc = league ? currentDocument(league, season) : null;
  const headPdf = league ? inlinePdfFor(league, doc, null) : null;
  const searchable = index.leagues.filter((l) => l.rule_count > 0);

  return (
    <div className="space-y-4" data-testid="league-rules-browser">
      <Card>
        <CardContent className="space-y-3 pt-6">
          <LeaguePicker
            leagues={index.leagues}
            value={slug}
            onChange={pickLeague}
            defaultSport={team?.sport ?? 'flag_football'}
            label="League"
            testId="rules-league-picker"
          />
          <p className="text-xs text-muted-foreground" data-testid="library-totals">
            {index.totals.leagues} leagues, {index.totals.rule_units.toLocaleString()} searchable rules, every rule links to its source.
            {teamLeague && slug !== teamLeague.slug && (
              <button type="button" className="ml-2 min-h-[44px] text-primary underline" onClick={() => pickLeague(teamLeague)}>
                Use my team's league ({teamLeague.name})
              </button>
            )}
          </p>
        </CardContent>
      </Card>

      {!league && (
        <Card>
          <CardContent className="space-y-3 pt-6">
            <p className="text-sm font-medium">Pick a league to search its rules.</p>
            <p className="text-sm text-muted-foreground">{searchable.length} leagues have rulebooks parsed so far; the rest link to their official sites.</p>
            <div className="flex flex-wrap gap-2">
              {searchable.map((l) => (
                <Button key={l.slug} type="button" variant="outline" className="h-auto min-h-[44px] max-w-full whitespace-normal text-left" onClick={() => pickLeague(l)}>
                  {l.name} <Badge variant="secondary" className="ml-2">{l.rule_count}</Badge>
                </Button>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      {league && (
        <>
          <Card>
            <CardContent className="space-y-3 pt-6">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                  <h2 className="text-xl font-bold leading-tight" data-testid="league-name">{league.name}</h2>
                  <p className="text-sm text-muted-foreground">
                    {[league.city ?? league.subregion, regionLabel(league.region), league.sports.map(sportLabel).join(', '), league.ages].filter(Boolean).join(' - ')}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1">
                  {league.tier === 'reference' && <Badge variant="secondary">Reference set</Badge>}
                  {league.governing_body && <Badge variant="outline">{league.governing_body}</Badge>}
                  {changes.length > 0 && (
                    <Badge className="bg-amber-500 text-white" data-testid="changelog-badge">
                      Rules changed {changes[0].detected_at?.slice(0, 10)}: +{changes[0].units_added ?? 0} ~{changes[0].units_changed ?? 0} -{changes[0].units_removed ?? 0}
                    </Badge>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {headPdf && (
                  <Button type="button" className="h-[44px] gap-1" onClick={() => setViewer({ pdf: headPdf, page: null, pageCount: doc?.doc_type === 'pdf' ? doc.page_count : null })} data-testid="open-pdf-inline">
                    <FileText className="h-4 w-4" /> Open PDF inline
                  </Button>
                )}
                <Button asChild variant="outline" className="h-[44px] gap-1">
                  <a href={doc?.source_url ?? league.website} target="_blank" rel="noopener noreferrer" data-testid="league-source-link">
                    Source <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </Button>
                {seasons.length > 0 && (
                  <div className="w-40">
                    <Select value={season ?? 'all'} onValueChange={(v) => { setSeason(v === 'all' ? null : v); setShown(PAGE_SIZE); }}>
                      <SelectTrigger className="h-[44px] text-base md:text-sm" aria-label="Season" data-testid="rules-season">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="all">All seasons ({seasons.length})</SelectItem>
                        {seasons.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                )}
              </div>

              {league.documents.length > 0 && (
                <Collapsible>
                  <CollapsibleTrigger className="flex min-h-[44px] items-center gap-1 text-sm text-primary">
                    Rulebook versions ({league.documents.length}) <ChevronDown className="h-4 w-4" />
                  </CollapsibleTrigger>
                  <CollapsibleContent className="space-y-1 pt-1">
                    {[...league.documents]
                      .sort((a, b) => String(b.season ?? '').localeCompare(String(a.season ?? '')) || b.version_no - a.version_no)
                      .map((d) => {
                        const pdf = inlinePdfFor({ ...league, bundled_pdf: null }, d, null);
                        return (
                          <div key={d.document_id} className="flex flex-wrap items-center gap-2 rounded border p-2 text-sm">
                            <span className="min-w-0 flex-1 truncate">{d.season ?? 'Season n/a'} - {d.title ?? 'Rulebook'}</span>
                            <span className="text-xs text-muted-foreground">{d.rule_units} rules{d.page_count ? `, ${d.page_count} pages` : ''}</span>
                            {pdf && (
                              <Button type="button" variant="outline" size="sm" className="h-[44px]" onClick={() => setViewer({ pdf, page: null, pageCount: d.page_count })}>
                                PDF inline
                              </Button>
                            )}
                            <Button asChild variant="ghost" size="sm" className="h-[44px]">
                              <a href={d.source_url} target="_blank" rel="noopener noreferrer">Source</a>
                            </Button>
                          </div>
                        );
                      })}
                  </CollapsibleContent>
                </Collapsible>
              )}
              <p className="text-xs text-muted-foreground">{index.attribution}</p>
            </CardContent>
          </Card>

          {league.rule_count === 0 ? (
            <Card>
              <CardContent className="space-y-2 pt-6 text-sm">
                <p className="font-medium">No rulebook is parsed for this league yet.</p>
                <p className="text-muted-foreground">Use the source links; new rulebooks are picked up by the weekly scan and appear here automatically.</p>
                <div className="flex flex-wrap gap-2">
                  {league.sources.slice(0, 6).map((s) => (
                    <Button key={s.url} asChild variant="outline" className="h-[44px] gap-1">
                      <a href={s.url} target="_blank" rel="noopener noreferrer">{s.title || s.kind} <ExternalLink className="h-3.5 w-3.5" /></a>
                    </Button>
                  ))}
                </div>
              </CardContent>
            </Card>
          ) : (
            <>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={q}
                  onChange={(e) => { setQ(e.target.value); setShown(PAGE_SIZE); }}
                  placeholder={`Search ${league.rule_count.toLocaleString()} rules, for example no run zone or mercy`}
                  className="h-12 pl-10 pr-10 text-base"
                  aria-label="Search rules"
                  data-testid="rules-search"
                />
                {q && (
                  <button type="button" onClick={() => setQ('')} className="absolute right-1 top-1/2 flex h-[44px] w-[44px] -translate-y-1/2 items-center justify-center" aria-label="Clear search">
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              <Collapsible open={open} onOpenChange={setFiltersOpen}>
                <CollapsibleTrigger className="flex min-h-[44px] w-full items-center justify-between rounded-md border px-3 text-sm font-medium" data-testid="tag-filter-toggle">
                  <span>Filter by topic {tags.length > 0 && <Badge className="ml-2">{tags.length}</Badge>}</span>
                  <ChevronDown className={cn('h-4 w-4 transition-transform', open && 'rotate-180')} />
                </CollapsibleTrigger>
                <CollapsibleContent className="pt-2">
                  <div className="flex flex-wrap gap-1" role="group" aria-label="Rule topics" data-testid="tag-chips">
                    {counts.map((c) => (
                      <button
                        key={c.value}
                        type="button"
                        onClick={() => { toggleTag(c.value); setShown(PAGE_SIZE); }}
                        aria-pressed={tags.includes(c.value)}
                        data-testid={`tag-chip-${c.value}`}
                        className={cn('inline-flex min-h-[44px] items-center gap-1 rounded-full border px-3 text-sm', tags.includes(c.value) ? 'border-primary bg-primary text-primary-foreground' : 'bg-background hover:bg-muted')}
                      >
                        {tagLabel(c.value)} <span className="text-xs opacity-80">{c.count}</span>
                      </button>
                    ))}
                    {tags.length > 0 && (
                      <button type="button" onClick={() => setTags([])} className="inline-flex min-h-[44px] items-center px-2 text-sm text-primary underline">Clear topics</button>
                    )}
                    {counts.length === 0 && <span className="text-sm text-muted-foreground">No topics for this search.</span>}
                  </div>
                </CollapsibleContent>
              </Collapsible>

              <p className="text-sm text-muted-foreground" aria-live="polite" data-testid="rules-count">
                {rulesLoading ? 'Loading rules...' : `${hits.length.toLocaleString()} of ${units.length.toLocaleString()} rules`}
                {loaded?.source === 'snapshot' && ' (bundled snapshot)'}
              </p>

              {hits.length === 0 && !rulesLoading && (
                <Card><CardContent className="flex items-center gap-2 pt-6 text-sm text-muted-foreground"><BookOpen className="h-4 w-4" /> No rules match. Clear a topic or try fewer words.</CardContent></Card>
              )}

              <Accordion
                type="multiple"
                key={`${league.slug}|${q}|${tags.join(',')}|${season}`}
                defaultValue={groups.slice(0, 4).map((g) => g.section)}
                className="space-y-2"
              >
                {groups.map((g) => (
                  <AccordionItem key={g.section} value={g.section} className="rounded-lg border px-3" data-testid="rule-section">
                    <AccordionTrigger className="min-h-[44px] py-2 text-left text-sm hover:no-underline">
                      <span className="min-w-0 flex-1 truncate font-semibold">{g.section}</span>
                      <Badge variant="secondary" className="mr-2">{g.hits.length}</Badge>
                    </AccordionTrigger>
                    <AccordionContent className="space-y-2">
                      {g.hits.map((h) => (
                        <RuleCard
                          key={h.unit.id}
                          league={league}
                          unit={h.unit}
                          q={q}
                          focused={focusRule === h.unit.id}
                          onOpenPdf={(pdf, page, pageCount) => setViewer({ pdf, page, pageCount })}
                        />
                      ))}
                    </AccordionContent>
                  </AccordionItem>
                ))}
              </Accordion>

              {hits.length > visible.length && (
                <Button type="button" variant="outline" className="h-[44px] w-full" onClick={() => setShown((n) => n + PAGE_SIZE)} data-testid="rules-show-more">
                  Show more ({hits.length - visible.length} left)
                </Button>
              )}
            </>
          )}
        </>
      )}

      <PdfInlineViewer
        open={!!viewer}
        onOpenChange={(o) => { if (!o) setViewer(null); }}
        pdf={viewer?.pdf ?? null}
        page={viewer?.page ?? null}
        pageCount={viewer?.pageCount ?? null}
      />
    </div>
  );
}
