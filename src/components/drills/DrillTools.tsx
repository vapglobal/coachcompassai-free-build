import { useCallback, useMemo, useState } from 'react';
import { ClipboardList } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DrillBrowser } from './DrillBrowser';
import { DrillInfo } from './DrillInfo';
import { PracticePlanner } from './PracticePlanner';
import { PrintPreview, usePrintJob } from './PrintSheets';
import { buildCatalog, type DrillFilters } from '@/lib/drillCatalog';
import { useContentVisibility } from '@/hooks/useContentVisibility';
import { drillBookKey } from '@/lib/contentVisibility/registry';
import type { CatalogDrill } from '@/lib/drillCatalogTypes';
import type { Drill } from '@/lib/drills';

/** Shared state for the print preview and the planner overlay, owned by the screen that hosts a drill list. */
export function useDrillTools(customBoardDrills: Drill[] = [], extraCustom: CatalogDrill[] = []) {
  const print = usePrintJob();
  const [plannerOpen, setPlannerOpen] = useState(false);
  const [incoming, setIncoming] = useState<CatalogDrill[]>([]);
  // A drill book (one per sport) an admin hid is left out; the team's own drills always stay.
  const { isVisible } = useContentVisibility();
  const catalog = useMemo(
    () => buildCatalog(customBoardDrills, extraCustom).filter((d) => d.custom || isVisible('drill_book', drillBookKey(d.sport))),
    [customBoardDrills, extraCustom, isVisible],
  );
  /** Opens the planner, optionally handing it drills to add to the plan. */
  const openPlanner = useCallback((drills?: CatalogDrill[]) => {
    setIncoming(drills ?? []);
    setPlannerOpen(true);
  }, []);
  const closePlanner = useCallback(() => setPlannerOpen(false), []);
  const clearIncoming = useCallback(() => setIncoming([]), []);
  return { catalog, print, plannerOpen, openPlanner, closePlanner, incoming, clearIncoming };
}
export type DrillTools = ReturnType<typeof useDrillTools>;

/** Render once per screen, outside any sheet or dialog. */
export function DrillToolsOverlays({ tools, sport }: { tools: DrillTools; sport?: string | null }) {
  return (
    <>
      <PracticePlanner
        open={tools.plannerOpen}
        onClose={tools.closePlanner}
        catalog={tools.catalog}
        defaultSport={sport}
        incoming={tools.incoming}
        onIncomingHandled={tools.clearIncoming}
        onPrintPlan={tools.print.printPlan}
        onPrintTearsheets={tools.print.printTearsheets}
      />
      <PrintPreview job={tools.print.job} onClose={tools.print.close} />
    </>
  );
}

/**
 * The drill list used on the drills board and the benchmarks page: the browser plus a
 * "Practice plans" button and an info dialog for drills that have no board layout.
 */
export function DrillLibraryPanel({
  tools, sport, activeId, onOpenBoardDrill, onBeforeOverlay, onDeleteDrill, showDetails, compact, className, listClassName, initialFilters,
}: {
  initialFilters?: Partial<DrillFilters>;
  tools: DrillTools;
  sport?: string | null;
  activeId?: string;
  /** Called with the layout when a drill that has one is tapped. Without it, rows expand in place. */
  onOpenBoardDrill?: (drill: Drill) => void;
  /** Called just before a print preview or the planner opens (e.g. to close a sheet). */
  onBeforeOverlay?: () => void;
  showDetails?: boolean;
  onDeleteDrill?: (drill: CatalogDrill) => void;
  compact?: boolean;
  className?: string;
  listClassName?: string;
}) {
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [info, setInfo] = useState<CatalogDrill | null>(null);

  const open = onOpenBoardDrill
    ? (d: CatalogDrill) => (d.layout ? onOpenBoardDrill(d.layout) : setInfo(d))
    : undefined;

  return (
    <div className={`flex min-h-0 flex-col ${className ?? ''}`} data-testid="drill-library">
      <div className="border-b p-2">
        <Button
          type="button"
          variant="outline"
          className="h-11 w-full gap-2"
          onClick={() => { onBeforeOverlay?.(); tools.openPlanner(); }}
          data-testid="open-planner"
        >
          <ClipboardList className="h-4 w-4" /> Practice plans
        </Button>
      </div>
      <DrillBrowser
        drills={tools.catalog}
        defaultSport={sport ?? undefined}
        selectedIds={selected}
        onSelectedChange={setSelected}
        onPrintTearsheets={(ds) => { onBeforeOverlay?.(); tools.print.printTearsheets(ds); }}
        onAddToPlan={(ds) => { onBeforeOverlay?.(); tools.openPlanner(ds); setSelected(new Set()); }}
        onOpen={open}
        onDeleteDrill={onDeleteDrill}
        activeId={activeId}
        showDetails={showDetails}
        compact={compact}
        initialFilters={initialFilters}
        className="min-h-0 flex-1"
        listClassName={listClassName ?? 'flex-1 overflow-y-auto'}
      />
      <Dialog open={!!info} onOpenChange={(o) => { if (!o) setInfo(null); }}>
        <DialogContent className="max-h-[85vh] max-w-[92vw] overflow-y-auto sm:max-w-lg">
          <DialogHeader><DialogTitle>{info?.name}</DialogTitle></DialogHeader>
          {info && <DrillInfo drill={info} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}
