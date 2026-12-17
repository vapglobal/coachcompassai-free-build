import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronRight, ListPlus, Printer, Search, SlidersHorizontal, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Collapsible, CollapsibleContent } from '@/components/ui/collapsible';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { FacetCombobox } from './FacetCombobox';
import { DrillInfo } from './DrillInfo';
import {
  ALL, EMPTY_FILTERS, SORT_LABELS, activeFilterCount, ageLabel, facetOptions, filterDrills, levelLabel,
  skillLabel, sortDrills, sportLabel, type DrillFilters, type FacetKey, type SortKey,
} from '@/lib/drillCatalog';
import type { CatalogDrill } from '@/lib/drillCatalogTypes';
import { cn } from '@/lib/utils';

const OPEN_KEY = 'coachcompass:drill-filters-open';

function readOpen(compact: boolean): boolean {
  try {
    const stored = localStorage.getItem(OPEN_KEY);
    if (stored === '1') return true;
    if (stored === '0') return false;
  } catch { /* ignore */ }
  // Collapsed by default on phones and in the narrow board sidebar, open elsewhere.
  if (compact) return false;
  return typeof window === 'undefined' ? true : window.innerWidth >= 768;
}

const FACETS: Array<{ key: FacetKey; label: string; all: string }> = [
  { key: 'sport', label: 'Sport', all: 'All sports' },
  { key: 'skill', label: 'Skill', all: 'All skills' },
  { key: 'age', label: 'Age', all: 'All ages' },
  { key: 'level', label: 'Level', all: 'All levels' },
  { key: 'equipment', label: 'Equipment', all: 'Any equipment' },
  { key: 'duration', label: 'Duration', all: 'Any length' },
];

export interface DrillBrowserProps {
  drills: CatalogDrill[];
  /** Starting value of the sport dropdown (usually the team's sport). */
  defaultSport?: string;
  selectedIds: Set<string>;
  onSelectedChange: (next: Set<string>) => void;
  onPrintTearsheets: (drills: CatalogDrill[]) => void;
  onAddToPlan?: (drills: CatalogDrill[]) => void;
  /** Shows a delete button on drills flagged `deletable` (a team's own drills). */
  onDeleteDrill?: (drill: CatalogDrill) => void;
  /** Row tap. Without it, tapping a row opens its details in place. */
  onOpen?: (drill: CatalogDrill) => void;
  activeId?: string;
  /** Show a details toggle on every row. */
  showDetails?: boolean;
  className?: string;
  listClassName?: string;
  compact?: boolean;
  /** Starting search text and facet values (e.g. from a global search result). */
  initialFilters?: Partial<DrillFilters>;
}

/**
 * The one drill list: search box, six searchable dropdowns with counts (collapsible), newest-first
 * sort, per-row checkboxes with "select all filtered" and a selected count, and the print / add actions.
 */
export function DrillBrowser({
  drills, defaultSport, selectedIds, onSelectedChange, onPrintTearsheets, onAddToPlan, onDeleteDrill, onOpen, activeId,
  showDetails = false, className, listClassName, compact = false, initialFilters,
}: DrillBrowserProps) {
  const [filters, setFilters] = useState<DrillFilters>({ ...EMPTY_FILTERS, sport: defaultSport ?? ALL, ...initialFilters });
  // A search result that names a sport (or 'all') wins over the team's sport.
  const sportTouched = useRef(initialFilters?.sport !== undefined);
  const initialKey = JSON.stringify(initialFilters ?? null);
  const firstInitial = useRef(initialKey);
  useEffect(() => {
    if (firstInitial.current === initialKey) return;
    firstInitial.current = initialKey;
    if (!initialFilters) return;
    if (initialFilters.sport !== undefined) sportTouched.current = true;
    setFilters((f) => ({ ...EMPTY_FILTERS, sport: f.sport, ...initialFilters }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialKey]);
  const [filtersOpen, setFiltersOpen] = useState<boolean>(() => readOpen(compact));
  const [sort, setSort] = useState<SortKey>('newest');
  const [expanded, setExpanded] = useState<string | null>(null);

  // The team loads after the first paint: follow it until the coach picks a sport.
  useEffect(() => {
    if (defaultSport && !sportTouched.current) setFilters((f) => ({ ...f, sport: defaultSport }));
  }, [defaultSport]);

  const toggleFilters = () => {
    setFiltersOpen((v) => {
      try { localStorage.setItem(OPEN_KEY, v ? '0' : '1'); } catch { /* ignore */ }
      return !v;
    });
  };

  const setFacet = useCallback((key: FacetKey, value: string) => {
    if (key === 'sport') sportTouched.current = true;
    setFilters((f) => ({ ...f, [key]: value }));
  }, []);

  const visible = useMemo(() => sortDrills(filterDrills(drills, filters), sort), [drills, filters, sort]);
  const options = useMemo(
    () => Object.fromEntries(FACETS.map((f) => [f.key, facetOptions(drills, filters, f.key)])) as Record<FacetKey, ReturnType<typeof facetOptions>>,
    [drills, filters],
  );
  const allCounts = useMemo(
    () => Object.fromEntries(FACETS.map((f) => [f.key, filterDrills(drills, filters, f.key).length])) as Record<FacetKey, number>,
    [drills, filters],
  );

  const visibleIds = visible.map((d) => d.id);
  const allVisibleSelected = visibleIds.length > 0 && visibleIds.every((id) => selectedIds.has(id));
  const someVisibleSelected = visibleIds.some((id) => selectedIds.has(id));
  const selectedDrills = drills.filter((d) => selectedIds.has(d.id));
  const nActive = activeFilterCount(filters);

  const toggleOne = (id: string, on: boolean) => {
    const next = new Set(selectedIds);
    if (on) next.add(id); else next.delete(id);
    onSelectedChange(next);
  };
  const toggleAllVisible = (on: boolean) => {
    const next = new Set(selectedIds);
    for (const id of visibleIds) { if (on) next.add(id); else next.delete(id); }
    onSelectedChange(next);
  };

  return (
    <div className={cn('flex min-w-0 flex-col', className)} data-testid="drill-browser">
      {/* search + filters toggle */}
      <div className="space-y-2 border-b p-2">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            type="search"
            inputMode="search"
            value={filters.query}
            onChange={(e) => setFilters((f) => ({ ...f, query: e.target.value }))}
            placeholder="Search drills, skills, equipment"
            aria-label="Search drills"
            data-testid="drill-search"
            className="h-11 pl-9 text-base"
          />
        </div>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            className="h-11 flex-1 justify-between gap-2 px-3"
            aria-expanded={filtersOpen}
            aria-controls="drill-filter-block"
            onClick={toggleFilters}
            data-testid="drill-filters-toggle"
          >
            <span className="flex items-center gap-2"><SlidersHorizontal className="h-4 w-4" /> Filters{nActive > 0 ? ` (${nActive})` : ''}</span>
            {filtersOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
          </Button>
          {nActive > 0 && (
            <Button type="button" variant="ghost" className="h-11 gap-1 px-2" onClick={() => { sportTouched.current = true; setFilters({ ...EMPTY_FILTERS }); }} data-testid="drill-clear-filters">
              <X className="h-4 w-4" /> Clear
            </Button>
          )}
        </div>
        <Collapsible open={filtersOpen}>
          <CollapsibleContent id="drill-filter-block">
            <div className={cn('grid gap-2 pt-1', compact ? 'grid-cols-2' : 'grid-cols-2 md:grid-cols-3 xl:grid-cols-6')} data-testid="drill-filter-block">
              {FACETS.map((f) => (
                <FacetCombobox
                  key={f.key}
                  label={f.label}
                  allLabel={f.all}
                  allCount={allCounts[f.key]}
                  testId={f.key}
                  value={filters[f.key]}
                  options={options[f.key]}
                  onChange={(v) => setFacet(f.key, v)}
                />
              ))}
            </div>
          </CollapsibleContent>
        </Collapsible>
      </div>

      {/* selection bar */}
      <div className="space-y-1 border-b bg-muted/40 p-2" data-testid="drill-selection-bar">
        <div className="flex flex-wrap items-center gap-x-3">
          <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm">
            <Checkbox
              checked={allVisibleSelected ? true : someVisibleSelected ? 'indeterminate' : false}
              onCheckedChange={(v) => toggleAllVisible(v === true)}
              disabled={visibleIds.length === 0}
              aria-label={`Select all ${visibleIds.length} filtered drills`}
              data-testid="drill-select-all"
            />
            <span>Select all {visibleIds.length} filtered</span>
          </label>
          <span className="text-sm font-medium" data-testid="drill-selected-count" aria-live="polite">{selectedIds.size} selected</span>
          {selectedIds.size > 0 && (
            <Button type="button" variant="link" className="h-11 px-1" onClick={() => onSelectedChange(new Set())} data-testid="drill-clear-selection">Clear selection</Button>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Button type="button" className="h-11 flex-1 gap-1.5 px-2 text-sm" disabled={selectedIds.size === 0} onClick={() => onPrintTearsheets(selectedDrills)} data-testid="print-tearsheets">
            <Printer className="h-4 w-4 shrink-0" /> Print tearsheets
          </Button>
          {onAddToPlan && (
            <Button type="button" variant="outline" className="h-11 flex-1 gap-1.5 px-2 text-sm" disabled={selectedIds.size === 0} onClick={() => onAddToPlan(selectedDrills)} data-testid="add-to-plan">
              <ListPlus className="h-4 w-4 shrink-0" /> Add to plan
            </Button>
          )}
        </div>
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground" data-testid="drill-result-count">Showing {visible.length} of {drills.length} drills</p>
          <div className="w-32 shrink-0">
            <Select value={sort} onValueChange={(v) => setSort(v as SortKey)}>
              <SelectTrigger className="h-11 text-base md:text-sm" aria-label="Sort drills" data-testid="drill-sort"><SelectValue /></SelectTrigger>
              <SelectContent>
                {(Object.keys(SORT_LABELS) as SortKey[]).map((k) => <SelectItem key={k} value={k}>{SORT_LABELS[k]}</SelectItem>)}
              </SelectContent>
            </Select>
          </div>
        </div>
      </div>

      {/* list */}
      <ul className={cn('min-h-0 space-y-1 p-2', listClassName)} data-testid="drill-list">
        {visible.map((d) => {
          const isOpen = expanded === d.id;
          const hasExpand = showDetails || !onOpen;
          return (
            <li key={d.id} className={cn('rounded-lg border', d.id === activeId && 'border-primary bg-primary/10')} data-testid={`drill-row-${d.id}`}>
              <div className="flex items-stretch">
                <label className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center self-center">
                  <Checkbox
                    checked={selectedIds.has(d.id)}
                    onCheckedChange={(v) => toggleOne(d.id, v === true)}
                    aria-label={`Select ${d.name}`}
                    data-testid={`drill-check-${d.id}`}
                  />
                </label>
                <button
                  type="button"
                  className="min-h-11 min-w-0 flex-1 py-1.5 pr-2 text-left"
                  aria-label={onOpen ? `Open drill ${d.name}` : `Show details for ${d.name}`}
                  aria-current={d.id === activeId}
                  data-testid={`drill-item-${d.id}`}
                  onClick={() => (onOpen ? onOpen(d) : setExpanded(isOpen ? null : d.id))}
                >
                  <div className="text-sm font-semibold leading-tight">{d.name}</div>
                  <div className="mt-0.5 text-xs text-muted-foreground">
                    {sportLabel(d.sport)} - {skillLabel(d.skill)} - {ageLabel(d.ageBand)} - {levelLabel(d.level)} - {d.minutes} min
                    {d.custom ? ' - Mine' : ''}
                  </div>
                </button>
                {onDeleteDrill && d.deletable && (
                  <button
                    type="button"
                    className="flex h-11 w-11 shrink-0 items-center justify-center self-center text-destructive"
                    aria-label={`Delete ${d.name}`}
                    data-testid={`drill-delete-${d.id}`}
                    onClick={() => onDeleteDrill(d)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
                {onOpen && hasExpand && (
                  <button
                    type="button"
                    className="flex h-11 w-11 shrink-0 items-center justify-center self-center text-muted-foreground"
                    aria-label={isOpen ? `Hide details for ${d.name}` : `Show details for ${d.name}`}
                    aria-expanded={isOpen}
                    onClick={() => setExpanded(isOpen ? null : d.id)}
                  >
                    {isOpen ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
                  </button>
                )}
              </div>
              {isOpen && <div className="border-t p-3"><DrillInfo drill={d} /></div>}
            </li>
          );
        })}
        {visible.length === 0 && (
          <li className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground" data-testid="drill-empty">
            No drills match. Try fewer filters or a different search.
            {nActive > 0 && (
              <Button type="button" variant="link" className="h-11 px-1" onClick={() => { sportTouched.current = true; setFilters({ ...EMPTY_FILTERS }); }}>Clear filters</Button>
            )}
          </li>
        )}
      </ul>
    </div>
  );
}
