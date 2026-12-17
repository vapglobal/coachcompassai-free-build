import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { toast } from 'sonner';
import {
  BookOpen, ClipboardList, ListChecks, Play as PlayIcon, Pause, RotateCcw, Repeat, Plus, Route as RouteIcon,
  Trash2, Save, RotateCw, Eraser, Undo2, Pencil, MoreHorizontal, SlidersHorizontal, FilePlus2, Check, Spline,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { FootballField } from './FootballField';
import { ZoomableField } from './ZoomableField';
import { AnimationSpeedControl } from './AnimationSpeedControl';
import { SEED_DRILLS } from '@/lib/drillLibrary';
import {
  EQUIPMENT_LABELS, EQUIPMENT_TYPES, categoryLabel, cloneDrill, drillEquipmentList,
  drillFocus, drillToPositions, drillToRoutes, focusToViewBox, validateDrill,
  type Drill, type DrillObject, type DrillPath, type DrillPlayer, type EquipmentType,
} from '@/lib/drills';
import { deleteCustomDrill, loadCustomDrills, newDrillId, saveCustomDrill } from '@/lib/drillStore';
import { useBoardMaximize } from '@/hooks/useBoardMaximize';
import { SPEED_STEPS } from '@/lib/routeAnimation';
import type { DrawingPath } from '@/types/playbook';
import { useRouteAnimation } from '@/hooks/useRouteAnimation';
import { useDeviceType } from '@/hooks/useDeviceType';
import { RuleReminders } from '@/components/leagues/RuleReminders';
import { DrillLibraryPanel, DrillToolsOverlays, useDrillTools } from '@/components/drills/DrillTools';
import { DrillCaptions } from '@/components/drills/DrillCaptions';
import { boardDrillToCatalog, type DrillFilters } from '@/lib/drillCatalog';
import { cn } from '@/lib/utils';

const PLAYER_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
// Things that look the same at any angle are not offered a rotate button.
const NOT_ROTATABLE: EquipmentType[] = ['dot', 'coach', 'marker'];

/** How the board is drawn. Remembered per device so a coach sets it once. */
type GridChoice = 'off' | '5' | '10';
type SizeChoice = 's' | 'm' | 'l';
interface BoardView { grid: GridChoice; wholeField: boolean; size: SizeChoice }
const VIEW_KEY = 'coachcompass:drill-board-view';
const DEFAULT_VIEW: BoardView = { grid: 'off', wholeField: false, size: 'm' };
const SIZE_FACTOR: Record<SizeChoice, number> = { s: 0.72, m: 1, l: 1.3 };
const SIZE_LABEL: Record<SizeChoice, string> = { s: 'Small', m: 'Medium', l: 'Large' };
function readView(): BoardView {
  try {
    const raw = JSON.parse(localStorage.getItem(VIEW_KEY) ?? 'null') as Partial<BoardView> | null;
    return { ...DEFAULT_VIEW, ...(raw ?? {}) };
  } catch { return DEFAULT_VIEW; }
}

/* ---------------------------------------------------------------- details */
function DrillDetails({ drill, onDelete }: { drill: Drill; onDelete?: () => void }) {
  const info = useMemo(() => boardDrillToCatalog(drill), [drill]);
  return (
    <div className="space-y-4 p-3 text-sm" data-testid="drill-details">
      <div>
        <h3 className="text-base font-bold leading-tight">{drill.name}</h3>
        <div className="mt-1 flex flex-wrap gap-1">
          <Badge variant="secondary">{categoryLabel(drill.category)}</Badge>
          <Badge variant="outline">Ages {drill.ageBand}</Badge>
          <Badge variant="outline">{drill.minutes} min</Badge>
          {drill.custom && <Badge>My drill</Badge>}
        </div>
      </div>
      <section data-testid="drill-explanation">
        {info.explanation && <p>{info.explanation}</p>}
        <p className="mt-1"><span className="font-semibold">Goal:</span> {info.goal}</p>
        <p><span className="font-semibold">Reps:</span> {info.reps}</p>
      </section>
      <section>
        <h4 className="mb-1 font-semibold">Equipment</h4>
        <ul className="list-disc space-y-0.5 pl-5" data-testid="drill-equipment">
          {drillEquipmentList(drill).map((e) => <li key={e}>{e}</li>)}
        </ul>
      </section>
      <section>
        <h4 className="mb-1 font-semibold">Setup</h4>
        <ol className="list-decimal space-y-1 pl-5" data-testid="drill-setup">
          {drill.setup.map((s) => <li key={s}>{s}</li>)}
        </ol>
      </section>
      <section>
        <h4 className="mb-1 font-semibold">Coaching points</h4>
        <ul className="list-disc space-y-1 pl-5" data-testid="drill-coaching-points">
          {drill.coachingPoints.map((s) => <li key={s}>{s}</li>)}
        </ul>
      </section>
      {onDelete && (
        <Button variant="outline" size="sm" className="gap-1.5" onClick={onDelete} aria-label="Delete my drill">
          <Trash2 className="h-4 w-4" /> Delete my drill
        </Button>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ board */
export interface DrillsBoardInitial {
  /** Open this drill's layout on the board. */
  drillId?: string;
  /** Start the drill list with this search text / these filters. */
  filters?: Partial<DrillFilters>;
  /** Open the practice plan builder. */
  planner?: boolean;
  /** Changes whenever a new request arrives (so the same drill can be re-opened). */
  nonce?: string;
}

export function DrillsBoard({ sport, initial }: { sport?: string | null; initial?: DrillsBoardInitial } = {}) {
  const deviceType = useDeviceType();
  const isPhone = deviceType === 'phone';
  const isDesktop = deviceType === 'desktop';
  const [custom, setCustom] = useState<Drill[]>(() => loadCustomDrills());
  const tools = useDrillTools(custom);
  const boardSport = sport ?? 'flag_football';

  const [base, setBase] = useState<Drill>(SEED_DRILLS[0]);
  const [objects, setObjects] = useState<DrillObject[]>(() => cloneDrill(SEED_DRILLS[0]).objects);
  const [players, setPlayers] = useState<DrillPlayer[]>(() => cloneDrill(SEED_DRILLS[0]).players);
  const [paths, setPaths] = useState<DrillPath[]>(() => cloneDrill(SEED_DRILLS[0]).paths);

  const [drawings, setDrawings] = useState<DrawingPath[]>([]);
  const [drawMode, setDrawMode] = useState(false);
  const [view, setViewState] = useState<BoardView>(() => readView());
  const setView = useCallback((patch: Partial<BoardView>) => {
    setViewState((v) => {
      const next = { ...v, ...patch };
      try { localStorage.setItem(VIEW_KEY, JSON.stringify(next)); } catch { /* storage blocked */ }
      return next;
    });
  }, []);
  const { maximized, toggle: toggleMaximize } = useBoardMaximize();

  const [pathMode, setPathMode] = useState(false);
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(null);
  const [selectedObjectId, setSelectedObjectId] = useState<string | null>(null);
  const [showLibrary, setShowLibrary] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [showSave, setShowSave] = useState(false);
  const [saveName, setSaveName] = useState('');

  const captions = useMemo(() => boardDrillToCatalog(base).captions, [base]);

  const positions = useMemo(() => drillToPositions({ players }), [players]);
  const routes = useMemo(() => drillToRoutes({ paths }), [paths]);
  const anim = useRouteAnimation(routes);
  const animIdle = anim.idle;
  // Frame the field around the opened drill (not the live layout, so dragging never re-zooms).
  const focus = useMemo(() => drillFocus(base), [base]);

  const working: Drill = useMemo(
    () => ({ ...base, objects, players, paths, drawings: drawings.length > 0 ? drawings : undefined }),
    [base, objects, players, paths, drawings],
  );

  const openDrill = useCallback((d: Drill) => {
    const copy = cloneDrill(d);
    setBase(d);
    setObjects(copy.objects);
    setPlayers(copy.players);
    setPaths(copy.paths);
    setDrawings(copy.drawings ?? []);
    setDrawMode(false);
    setSelectedPlayerId(null);
    setSelectedObjectId(null);
    setPathMode(false);
    animIdle();
    setShowLibrary(false);
  }, [animIdle]);

  // ---- deep links (global search, the Drills page): open a drill, a filtered list or the planner
  const handledInitial = useRef<string | null>(null);
  const openPlannerTool = tools.openPlanner;
  useEffect(() => {
    if (!initial) return;
    const key = JSON.stringify(initial);
    if (handledInitial.current === key) return;
    handledInitial.current = key;
    if (initial.drillId) {
      const hit = [...SEED_DRILLS, ...custom].find((d) => d.id === initial.drillId);
      if (hit) openDrill(hit);
    }
    if (initial.filters) setShowLibrary(true);
    if (initial.planner) openPlannerTool();
  }, [initial, custom, openDrill, openPlannerTool]);

  // ---- editing
  const handlePlayerDrag = useCallback((index: number, x: number, y: number) => {
    const target = players[index];
    if (!target) return;
    const dx = x - target.x;
    const dy = y - target.y;
    setPlayers((prev) => prev.map((p, i) => (i === index ? { ...p, x, y } : p)));
    // The path travels with its player so the layout stays consistent.
    setPaths((prev) =>
      prev.map((p) =>
        p.player === target.id
          ? { ...p, points: p.points.map((pt) => ({ x: Math.min(100, Math.max(0, pt.x + dx)), y: Math.min(140, Math.max(0, pt.y + dy)) })) }
          : p,
      ),
    );
  }, [players]);

  const handleObjectDrag = useCallback((id: string, x: number, y: number) => {
    setObjects((prev) => prev.map((o) => (o.id === id ? { ...o, x, y } : o)));
  }, []);

  const handlePlayerClick = useCallback((index: number) => {
    setSelectedPlayerId(players[index]?.id ?? null);
    setSelectedObjectId(null);
  }, [players]);

  /** Adds one waypoint to the selected player's path. Returns false when there is nobody to draw for. */
  const addWaypoint = useCallback((pt: { x: number; y: number }): boolean => {
    const owner = players.find((p) => p.id === selectedPlayerId);
    if (!owner) return false;
    setPaths((prev) => {
      const existing = prev.find((p) => p.player === owner.id);
      if (!existing) return [...prev, { player: owner.id, points: [{ x: owner.x, y: owner.y }, pt] }];
      return prev.map((p) => (p.player === owner.id ? { ...p, points: [...p.points, pt] } : p));
    });
    return true;
  }, [players, selectedPlayerId]);

  const handleObjectClick = useCallback((id: string) => {
    // While drawing a path, tapping a cone (or any gear) runs the path to it.
    if (pathMode && selectedPlayerId) {
      const obj = objects.find((o) => o.id === id);
      if (obj && addWaypoint({ x: obj.x, y: obj.y })) return;
    }
    setSelectedObjectId(id);
    setSelectedPlayerId(null);
  }, [pathMode, selectedPlayerId, objects, addWaypoint]);

  const handleFieldTap = useCallback((pt: { x: number; y: number }) => {
    if (pathMode && selectedPlayerId && addWaypoint(pt)) return;
    setSelectedPlayerId(null);
    setSelectedObjectId(null);
  }, [pathMode, selectedPlayerId, addWaypoint]);

  const togglePathMode = useCallback(() => {
    setDrawMode(false);
    setPathMode((on) => {
      // Turning it on with nobody selected picks the first player, so the next tap already draws.
      if (!on && !selectedPlayerId && players.length > 0) {
        setSelectedPlayerId(players[0].id);
        setSelectedObjectId(null);
      }
      return !on;
    });
    animIdle();
  }, [selectedPlayerId, players, animIdle]);

  const toggleDrawMode = useCallback(() => {
    setPathMode(false);
    setDrawMode((v) => !v);
    animIdle();
  }, [animIdle]);

  const selectedPath = paths.find((p) => p.player === selectedPlayerId);
  const toggleDashed = useCallback(() => {
    if (!selectedPlayerId) return;
    setPaths((prev) => prev.map((p) => (p.player === selectedPlayerId ? { ...p, dashed: !p.dashed } : p)));
  }, [selectedPlayerId]);

  const startBlankDrill = useCallback(() => {
    openDrill({
      id: newDrillId(), name: 'New drill', category: 'agility', ageBand: 'all', minutes: 8,
      setup: ['Describe how to set this drill up.'], coachingPoints: ['Add your coaching points.'],
      objects: [], players: [{ id: 'A', x: 50, y: 96, role: 'Player' }], paths: [], custom: true,
    });
    setViewState((v) => ({ ...v, wholeField: true }));
    toast.success('Blank drill: add gear, draw paths, then Save as');
  }, [openDrill]);

  const addEquipment = useCallback((type: EquipmentType) => {
    let n = objects.filter((o) => o.type === type).length + 1;
    while (objects.some((o) => o.id === `${type}-${n}`)) n += 1;
    const id = `${type}-${n}`;
    const jitter = ((objects.length % 5) - 2) * 4;
    const cx = view.wholeField ? 50 : focus.x + focus.w / 2;
    const cy = view.wholeField ? 70 : focus.y + focus.h / 2;
    const label = type === 'marker' ? String(5 * n) : undefined;
    setObjects([...objects, { id, type, x: Math.min(98, Math.max(2, cx + jitter)), y: Math.min(138, Math.max(2, cy + jitter)), label }]);
    setSelectedObjectId(id);
    setSelectedPlayerId(null);
    animIdle();
  }, [objects, focus, view.wholeField, animIdle]);

  const addPlayer = useCallback(() => {
    const letter = PLAYER_LETTERS.find((l) => !players.some((p) => p.id === l));
    if (!letter) {
      toast.error('That is the most player markers a drill can hold');
      return;
    }
    setPlayers([...players, { id: letter, x: focus.x + focus.w / 2, y: focus.y + focus.h * 0.7, role: 'Added player' }]);
    setSelectedPlayerId(letter);
    setSelectedObjectId(null);
    animIdle();
  }, [players, focus, animIdle]);

  const deleteSelected = useCallback(() => {
    if (selectedObjectId) {
      setObjects((prev) => prev.filter((o) => o.id !== selectedObjectId));
      setSelectedObjectId(null);
    } else if (selectedPlayerId) {
      setPlayers((prev) => prev.filter((p) => p.id !== selectedPlayerId));
      setPaths((prev) => prev.filter((p) => p.player !== selectedPlayerId));
      setSelectedPlayerId(null);
    }
    animIdle();
  }, [selectedObjectId, selectedPlayerId, animIdle]);

  const clearSelectedPath = useCallback(() => {
    if (!selectedPlayerId) return;
    setPaths((prev) => prev.filter((p) => p.player !== selectedPlayerId));
    animIdle();
  }, [selectedPlayerId, animIdle]);

  const undoLastWaypoint = useCallback(() => {
    if (!selectedPlayerId) return;
    setPaths((prev) =>
      prev
        .map((p) => (p.player === selectedPlayerId ? { ...p, points: p.points.slice(0, -1) } : p))
        .filter((p) => p.points.length >= 2),
    );
  }, [selectedPlayerId]);

  const rotateSelected = useCallback(() => {
    if (!selectedObjectId) return;
    setObjects((prev) => prev.map((o) => (o.id === selectedObjectId ? { ...o, rotation: ((o.rotation ?? 0) + 45) % 360 } : o)));
  }, [selectedObjectId]);

  const selectedObject = objects.find((o) => o.id === selectedObjectId);
  const canDelete = !!(selectedObjectId || selectedPlayerId);

  const handleSave = useCallback(() => {
    const name = saveName.trim();
    if (!name) {
      toast.error('Please name your drill');
      return;
    }
    const candidate: Drill = { ...working, name, custom: true, basedOn: base.custom ? base.basedOn : base.id };
    const problems = validateDrill(candidate);
    if (problems.length > 0) {
      toast.error(`Cannot save yet: ${problems[0]}`);
      return;
    }
    const saved = saveCustomDrill(candidate);
    if (!saved) {
      toast.error('Could not save on this device (storage is blocked)');
      return;
    }
    setCustom(loadCustomDrills());
    setBase(saved);
    setShowSave(false);
    setSaveName('');
    toast.success(`Saved "${name}" to My drills`);
  }, [saveName, working, base]);

  const handleDeleteCustom = useCallback(() => {
    if (!base.custom) return;
    deleteCustomDrill(base.id);
    setCustom(loadCustomDrills());
    openDrill(SEED_DRILLS[0]);
    toast.success('Drill deleted');
  }, [base, openDrill]);

  const iconBtn = 'h-9 w-9 shrink-0 p-0';
  const tb = 'h-9 shrink-0 text-xs';
  const sizeK = SIZE_FACTOR[view.size];
  const fitK = view.wholeField ? 1 : Math.min(1.5, 100 / focus.w) / (100 / focus.w);

  return (
    <div className="flex min-h-0 flex-1" data-testid="drills-board">
      {/* Library: sidebar from tablet width up, sheet on phones */}
      {!isPhone && (
        <aside data-hide-when-maximized className="w-64 shrink-0 border-r bg-card xl:w-72">
          <DrillLibraryPanel tools={tools} sport={boardSport} activeId={base.id} onOpenBoardDrill={openDrill} compact className="h-full" initialFilters={initial?.filters} />
        </aside>
      )}

      <section className="flex min-h-0 min-w-0 flex-1 flex-col">
        {/* League rules this drill teaches (flag pulling, contact, substitutions) */}
        {boardSport === 'flag_football' && (
          <RuleReminders
            className="mx-1 mt-1 shrink-0"
            context={{ surface: 'drill', drillText: `${base.name} ${base.category ?? ''}`, limit: 2 }}
            prompt={false}
          />
        )}
        {/* Title row */}
        <div data-hide-when-maximized className="flex shrink-0 items-center gap-1 border-b bg-card px-1.5 py-1">
          {isPhone && (
            <Button variant="outline" size="sm" className={cn(tb, 'gap-1 px-2')} aria-label="Drill library" onClick={() => setShowLibrary(true)}>
              <BookOpen className="h-4 w-4" /> Library
            </Button>
          )}
          <div className="min-w-0 flex-1 truncate px-1 text-sm font-bold" data-testid="drill-title">{base.name}</div>
          <Button variant="outline" size="sm" className={cn(tb, 'gap-1 px-2')} aria-label="Open practice plans" data-testid="board-plans-button" onClick={() => tools.openPlanner()}>
            <ListChecks className="h-4 w-4" /> Plans
          </Button>
          {!isDesktop && (
            <Button variant="outline" size="sm" className={cn(tb, 'gap-1 px-2')} aria-label="Drill details" onClick={() => setShowDetails(true)}>
              <ClipboardList className="h-4 w-4" /> Details
            </Button>
          )}
        </div>

        {/* Edit row: one line that never wraps; scrolls sideways if a narrow phone runs out of room */}
        <div data-hide-when-maximized className="flex shrink-0 items-center gap-1 overflow-x-auto border-b bg-muted/40 px-1.5 py-1" data-testid="drill-edit-row">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className={cn(tb, 'gap-1 px-2')} aria-label="Add equipment" disabled={anim.isAnimating}>
                <Plus className="h-4 w-4" /> Add
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="max-h-[70vh] w-52 overflow-y-auto">
              <DropdownMenuLabel className="text-xs">Equipment</DropdownMenuLabel>
              {EQUIPMENT_TYPES.map((t) => (
                <DropdownMenuItem key={t} data-testid={`add-${t}`} onClick={() => addEquipment(t)} className="min-h-10 capitalize">
                  {EQUIPMENT_LABELS[t].singular}
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
              <DropdownMenuItem data-testid="add-player" className="min-h-10" onClick={addPlayer}>Player marker</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>

          <Button variant={pathMode ? 'default' : 'outline'} size="sm" className={cn(tb, 'gap-1 px-2')} aria-label="Draw path" aria-pressed={pathMode} disabled={anim.isAnimating} data-testid="path-toggle" onClick={togglePathMode}>
            <RouteIcon className="h-4 w-4" /> Path
          </Button>
          <Button variant={drawMode ? 'default' : 'outline'} size="sm" className={iconBtn} aria-label="Freehand pen" aria-pressed={drawMode} disabled={anim.isAnimating} data-testid="pen-toggle" onClick={toggleDrawMode}>
            <Pencil className="h-4 w-4" />
          </Button>
          <Button variant={selectedPath?.dashed ? 'default' : 'ghost'} size="sm" className={iconBtn} aria-label="Dotted line for this path" aria-pressed={!!selectedPath?.dashed} disabled={!selectedPath || anim.isAnimating} data-testid="dashed-toggle" onClick={toggleDashed}>
            <Spline className="h-4 w-4" />
          </Button>
          <Button variant="ghost" size="sm" className={iconBtn} aria-label={drawMode ? 'Undo last pen line' : 'Undo last waypoint'} disabled={(drawMode ? drawings.length === 0 : !selectedPlayerId) || anim.isAnimating} onClick={() => (drawMode ? setDrawings((d) => d.slice(0, -1)) : undoLastWaypoint())}>
            <Undo2 className="h-4 w-4" />
          </Button>
          {selectedObject && !NOT_ROTATABLE.includes(selectedObject.type) && (
            <Button variant="ghost" size="sm" className={iconBtn} aria-label="Rotate equipment" data-testid="rotate-selected" onClick={rotateSelected}>
              <RotateCw className="h-4 w-4" />
            </Button>
          )}
          {canDelete && (
            <Button variant="ghost" size="sm" className={iconBtn} aria-label="Delete selected" disabled={anim.isAnimating} onClick={deleteSelected}>
              <Trash2 className="h-4 w-4" />
            </Button>
          )}
          <div className="min-w-1 flex-1" />

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className={iconBtn} aria-label="View options" data-testid="view-menu">
                <SlidersHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel className="text-xs">Field</DropdownMenuLabel>
              <DropdownMenuItem className="min-h-10" data-testid="view-fit" onClick={() => setView({ wholeField: false })}>
                <Check className={cn('mr-2 h-4 w-4', view.wholeField && 'opacity-0')} /> Fit the drill
              </DropdownMenuItem>
              <DropdownMenuItem className="min-h-10" data-testid="view-whole" onClick={() => setView({ wholeField: true })}>
                <Check className={cn('mr-2 h-4 w-4', !view.wholeField && 'opacity-0')} /> Whole field
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuLabel className="text-xs">Grid (yards)</DropdownMenuLabel>
              {(['off', '5', '10'] as GridChoice[]).map((g) => (
                <DropdownMenuItem key={g} className="min-h-10" data-testid={`view-grid-${g}`} onClick={() => setView({ grid: g })}>
                  <Check className={cn('mr-2 h-4 w-4', view.grid !== g && 'opacity-0')} /> {g === 'off' ? 'No grid' : `Every ${g} yards, numbered`}
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator />
              <DropdownMenuLabel className="text-xs">Marker and line size</DropdownMenuLabel>
              {(['s', 'm', 'l'] as SizeChoice[]).map((z) => (
                <DropdownMenuItem key={z} className="min-h-10" data-testid={`view-size-${z}`} onClick={() => setView({ size: z })}>
                  <Check className={cn('mr-2 h-4 w-4', view.size !== z && 'opacity-0')} /> {SIZE_LABEL[z]}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm" className={iconBtn} aria-label="More drill actions" data-testid="more-menu">
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuItem className="min-h-10" data-testid="save-as" onClick={() => { setSaveName(base.custom ? base.name : `${base.name} (mine)`); setShowSave(true); }}>
                <Save className="mr-2 h-4 w-4" /> Save as...
              </DropdownMenuItem>
              <DropdownMenuItem className="min-h-10" data-testid="new-blank" onClick={startBlankDrill}>
                <FilePlus2 className="mr-2 h-4 w-4" /> New blank drill
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="min-h-10" disabled={!selectedPath} onClick={clearSelectedPath}>
                <Eraser className="mr-2 h-4 w-4" /> Clear this player's path
              </DropdownMenuItem>
              <DropdownMenuItem className="min-h-10" disabled={drawings.length === 0} onClick={() => setDrawings([])}>
                <Eraser className="mr-2 h-4 w-4" /> Clear pen lines
              </DropdownMenuItem>
              <DropdownMenuItem className="min-h-10" onClick={() => openDrill(base)}>
                <RotateCcw className="mr-2 h-4 w-4" /> Reset to saved
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        {(pathMode || drawMode) && (
          <div data-hide-when-maximized className="shrink-0 bg-primary/10 px-3 py-1 text-xs" data-testid="path-hint">
            {drawMode
              ? 'Pen: drag a finger on the turf to draw. Tap the pen again when done.'
              : selectedPlayerId
                ? `Path for ${selectedPlayerId}: tap cones or turf in order and the line connects them. Tap Path when done.`
                : 'Tap a player marker, then tap cones or turf to connect them.'}
          </div>
        )}

        {/* Field */}
        <div className="relative min-h-0 flex-1 p-1" data-testid="drill-field">
          <ZoomableField className="h-full w-full" onToggleMaximize={() => { void toggleMaximize(); }} maximized={maximized} compact={isPhone}>
            <FootballField
              surface="practice"
              viewBox={view.wholeField ? '0 0 100 140' : focusToViewBox(focus)}
              markerScale={fitK * sizeK * (view.wholeField ? 0.8 : 1)}
              lineScale={0.6 * fitK * sizeK}
              gridOverlay={view.grid === 'off' ? null : { stepYards: Number(view.grid), labels: true }}
              drawings={drawings}
              isDrawingMode={drawMode}
              drawingColor="#FFFFFF"
              onDrawingAdd={(d) => setDrawings((prev) => [...prev, d])}
              positions={positions}
              routes={routes}
              objects={objects}
              selectedObjectId={selectedObjectId}
              selectedPosition={selectedPlayerId ? players.findIndex((p) => p.id === selectedPlayerId) : undefined}
              onPositionDrag={handlePlayerDrag}
              onPositionClick={handlePlayerClick}
              onObjectDrag={handleObjectDrag}
              onObjectClick={handleObjectClick}
              onFieldTap={handleFieldTap}
              animationProgress={anim.progress}
              routeVisualization="full"
              showRushLine={false}
              readonly={anim.isAnimating}
            />
          </ZoomableField>
          <DrillCaptions captions={captions} progress={anim.progress} />
        </div>

        {/* Animate bar */}
        <div className="shrink-0 border-t bg-card p-1.5 pb-[max(0.375rem,env(safe-area-inset-bottom))]" data-testid="drill-animate-bar">
          <div className="flex items-center gap-1.5">
            <Button
              size="sm"
              className={cn('h-11 min-w-[92px] gap-2 text-sm font-bold', anim.isAnimating ? 'bg-destructive text-destructive-foreground hover:bg-destructive/90' : 'bg-green-600 text-white hover:bg-green-700')}
              aria-label={anim.isAnimating ? 'Pause drill' : 'Play drill'}
              disabled={routes.length === 0}
              onClick={() => (anim.isAnimating ? anim.pause() : anim.play())}
            >
              {anim.isAnimating ? <Pause className="h-5 w-5" /> : <PlayIcon className="h-5 w-5" />}
              {anim.isAnimating ? 'Pause' : 'Play'}
            </Button>
            <Button variant="outline" size="sm" className="h-11 w-11 p-0" aria-label="Reset drill animation" onClick={anim.reset}>
              <RotateCcw className="h-5 w-5" />
            </Button>
            <Button
              variant={anim.loop ? 'default' : 'outline'}
              size="sm"
              className="h-11 w-11 p-0"
              aria-label="Repeat the animation"
              aria-pressed={anim.loop}
              title="Repeat"
              onClick={() => { anim.setLoop(!anim.loop); toast.message(anim.loop ? 'Repeat off' : 'Repeat on: the drill replays until you pause'); }}
            >
              <Repeat className="h-5 w-5" />
            </Button>
            {isPhone ? (
              <Button
                variant="outline"
                size="sm"
                className="h-11 min-w-[64px] px-2 text-sm font-semibold"
                aria-label={`Animation speed ${anim.speed}x. Tap to change`}
                data-testid="speed-cycle"
                onClick={() => {
                  const i = SPEED_STEPS.findIndex((st) => Math.abs(st - anim.speed) < 0.01);
                  anim.setSpeed(SPEED_STEPS[(i + 1) % SPEED_STEPS.length]);
                }}
              >
                {anim.speed}x speed
              </Button>
            ) : (
              <AnimationSpeedControl speed={anim.speed} onChange={anim.setSpeed} className="min-w-[200px] flex-1" />
            )}
          </div>
        </div>
      </section>

      {/* Details column on desktop */}
      {isDesktop && (
        <aside data-hide-when-maximized className="w-80 shrink-0 overflow-y-auto border-l bg-card">
          <DrillDetails drill={working} onDelete={base.custom ? handleDeleteCustom : undefined} />
        </aside>
      )}

      {/* Library sheet on phones */}
      <Sheet open={showLibrary && isPhone} onOpenChange={setShowLibrary}>
        <SheetContent side="left" className="w-[88vw] max-w-sm p-0">
          <SheetHeader className="p-3"><SheetTitle>Drill library</SheetTitle></SheetHeader>
          <div className="h-[calc(100%-56px)]">
            <DrillLibraryPanel tools={tools} sport={boardSport} activeId={base.id} onOpenBoardDrill={openDrill} onBeforeOverlay={() => setShowLibrary(false)} compact className="h-full" initialFilters={initial?.filters} />
          </div>
        </SheetContent>
      </Sheet>

      {/* Details sheet below desktop */}
      <Sheet open={showDetails && !isDesktop} onOpenChange={setShowDetails}>
        <SheetContent side="bottom" className="h-[70vh] overflow-y-auto p-0">
          <SheetHeader className="p-3 pb-0"><SheetTitle>Drill details</SheetTitle></SheetHeader>
          <DrillDetails drill={working} onDelete={base.custom ? handleDeleteCustom : undefined} />
        </SheetContent>
      </Sheet>

      <DrillToolsOverlays tools={tools} sport={boardSport} />

      {/* Save dialog */}
      <Dialog open={showSave} onOpenChange={setShowSave}>
        <DialogContent className="max-w-[90vw] sm:max-w-md">
          <DialogHeader><DialogTitle>Save as a new drill in My drills</DialogTitle></DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="drill-name">Drill name</Label>
            <Input id="drill-name" value={saveName} onChange={(e) => setSaveName(e.target.value)} autoFocus />
            <DialogDescription className="text-xs">
              Saved on this device. Age band {base.ageBand}, setup steps and coaching points carry over from the drill you started with.
            </DialogDescription>
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setShowSave(false)}>Cancel</Button>
            <Button onClick={handleSave} disabled={!saveName.trim()}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
